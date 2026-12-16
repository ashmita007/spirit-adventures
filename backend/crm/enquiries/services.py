"""
Website -> CRM bridge (same database, called in-process by adventures.crm).

  create_lead_from_website(data)  one website enquiry becomes a CRM lead
  upsert_packages(items)          website trips are mirrored as CRM TourPackages

Both are idempotent: re-running for the same enquiry or trip updates instead of
duplicating, so `manage.py sync_crm` can be repeated safely.
"""
import re
from datetime import date, datetime
from decimal import Decimal
from typing import Iterable, Optional

from django.db import transaction
from django.db.models import Count, F, Max, Q

from crm.accounts.models import CustomUser
from .models import Enquiry, EnquiryComment, TourPackage


class _Obj:
    """Attribute access over a dict, missing keys read as None."""

    def __init__(self, data: dict):
        self.__dict__.update(data)

    def __getattr__(self, name):
        return None


_DATE_FORMATS = ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%d %B %Y", "%d %b %Y", "%B %d, %Y")
_MONTH_FORMATS = ("%B %Y", "%b %Y", "%Y-%m")


def parse_travel_date(raw: Optional[str]) -> Optional[date]:
    """Best-effort parse of the free-text date typed on the website."""
    if not raw:
        return None
    text = re.sub(r"\s+", " ", raw.strip())
    for fmt in _DATE_FORMATS:
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            pass
    for fmt in _MONTH_FORMATS:  # "December 2026" -> 1 Dec 2026
        try:
            return datetime.strptime(text, fmt).date().replace(day=1)
        except ValueError:
            pass
    return None


COUNSELLOR_ROLES = ("sales_person", "counselor")


def eligible_counsellors_qs():
    """Active, approved counsellors/sales reps eligible for automated lead routing."""
    return CustomUser.objects.filter(
        is_active=True,
        is_approved=True,
        role__in=COUNSELLOR_ROLES,
    )


def pick_next_counsellor() -> Optional[CustomUser]:
    """
    Fair least-load + round-robin counsellor allocation:
    1. Fewest currently open leads (status in new/contacted)
    2. Fewest total leads overall
    3. Oldest / never-assigned last lead timestamp (round-robin tie-breaker)
    4. Lowest user id
    """
    return (
        eligible_counsellors_qs()
        .annotate(
            open_leads=Count(
                "assigned_enquiries",
                filter=Q(assigned_enquiries__status__in=["new", "contacted"]),
                distinct=True,
            ),
            total_leads=Count("assigned_enquiries", distinct=True),
            last_assigned=Max("assigned_enquiries__created_at"),
        )
        .order_by("open_leads", "total_leads", F("last_assigned").asc(nulls_first=True), "id")
        .first()
    )


_pick_sales_person = pick_next_counsellor


def allocate_unassigned_enquiries(reason: str = "Algorithmic counsellor allocation") -> dict:
    """
    Assign all unassigned open enquiries across eligible active/approved counsellors
    using least-open-leads + round-robin balancing. Safe to run repeatedly.
    """
    with transaction.atomic():
        unassigned = list(
            Enquiry.objects.select_for_update()
            .filter(sales_person__isnull=True, status__in=["new", "contacted"])
            .order_by("created_at", "id")
        )
        if not unassigned:
            return {"allocated": 0, "remaining_unassigned": 0, "assignments": []}

        counsellors = list(
            eligible_counsellors_qs()
            .annotate(
                open_leads=Count(
                    "assigned_enquiries",
                    filter=Q(assigned_enquiries__status__in=["new", "contacted"]),
                    distinct=True,
                ),
                total_leads=Count("assigned_enquiries", distinct=True),
                last_assigned=Max("assigned_enquiries__created_at"),
            )
            .order_by("open_leads", "total_leads", F("last_assigned").asc(nulls_first=True), "id")
        )
        if not counsellors:
            return {"allocated": 0, "remaining_unassigned": len(unassigned), "assignments": []}

        # Track in-memory buckets so multi-lead allocation stays balanced without re-querying per row
        buckets = [
            [
                c.open_leads,
                c.total_leads,
                c.last_assigned.timestamp() if c.last_assigned else 0.0,
                c.id,
                c,
            ]
            for c in counsellors
        ]

        assignments = []
        comments_to_create = []
        seq = 0
        for enquiry in unassigned:
            buckets.sort(key=lambda b: (b[0], b[1], b[2], b[3]))
            chosen_bucket = buckets[0]
            counsellor = chosen_bucket[4]

            enquiry.sales_person = counsellor
            enquiry.save(update_fields=["sales_person", "updated_at"])

            chosen_bucket[0] += 1
            chosen_bucket[1] += 1
            seq += 1
            chosen_bucket[2] = max(chosen_bucket[2], datetime.now().timestamp()) + (seq * 1e-6)

            assignments.append({
                "enquiry_id": enquiry.id,
                "enquiry_name": enquiry.name,
                "counsellor_id": counsellor.id,
                "counsellor_name": counsellor.display_name,
            })
            comments_to_create.append(
                EnquiryComment(
                    enquiry=enquiry,
                    author=None,
                    call_status="general_note",
                    comment_text=f"Auto-allocated to {counsellor.display_name} ({reason}).",
                )
            )

        if comments_to_create:
            EnquiryComment.objects.bulk_create(comments_to_create)

        return {
            "allocated": len(assignments),
            "remaining_unassigned": 0,
            "assignments": assignments,
        }


def create_lead_from_website(data: dict) -> dict:
    """data keys: external_id, name, phone, email, departure_city, trip_title,
    trip_slug, travel_date, travelers_count, message."""
    payload = _Obj(data)
    ref = f"web-{payload.external_id}"

    existing = Enquiry.objects.filter(external_ref=ref).first()
    if existing:
        return {"id": existing.id, "created": False}

    package = None
    if payload.trip_slug:
        package = TourPackage.objects.filter(website_slug=payload.trip_slug).first()
    if not package and payload.trip_title:
        package = TourPackage.objects.filter(name__iexact=payload.trip_title).first()

    travel = parse_travel_date(payload.travel_date)
    people = max(1, payload.travelers_count or 1)

    note_lines = ["Source: Website enquiry"]
    if payload.travel_date and not travel:
        note_lines.append(f"Preferred travel date (as typed): {payload.travel_date}")
    elif not payload.travel_date:
        note_lines.append("No travel date given - confirm on call")
    if payload.message:
        note_lines.append(f"Message: {payload.message.strip()}")
    notes = "\n".join(note_lines)

    with transaction.atomic():
        assigned = pick_next_counsellor()
        enquiry = Enquiry(
            name=payload.name.strip()[:120],
            contact=payload.phone.strip()[:20],
            email=(payload.email or "").strip() or None,
            departure_city=(payload.departure_city or "").strip()[:80] or "Bangalore",
            tour_package=package,
            custom_tour_name=None if package else (payload.trip_title or "Website Enquiry")[:150],
            # CRM needs a date; when the visitor gave none we use today and flag it in notes
            date_of_travel=travel or date.today(),
            followup_date=date.today(),
            total_people=people,
            total_amount=(package.base_price * people) if package else Decimal("0.00"),
            status="new",
            source="website",
            external_ref=ref,
            sales_person=assigned,
            notes=notes,
        )
        enquiry.save()
        alloc_note = f" Assigned to {assigned.display_name}." if assigned else " Pending counsellor assignment (no active counsellor accounts yet)."
        EnquiryComment.objects.create(
            enquiry=enquiry,
            author=None,
            call_status="general_note",
            comment_text=f"New lead from the website.{alloc_note} {notes}",
        )
    return {"id": enquiry.id, "created": True, "sales_person_id": assigned.id if assigned else None}


def upsert_packages(items: Iterable[dict]) -> dict:
    """items keys: slug, title, destination, duration_days, price, is_active."""
    created = updated = 0
    for raw in items:
        p = _Obj(raw)
        pkg = TourPackage.objects.filter(website_slug=p.slug).first()
        if not pkg:
            # Adopt a package someone already typed into the CRM with the same name
            pkg = TourPackage.objects.filter(name__iexact=p.title, website_slug__isnull=True).first()
        name = p.title[:150]
        others = TourPackage.objects.filter(name__iexact=name)
        if pkg:
            others = others.exclude(pk=pkg.pk)
        if others.exists():
            # CRM package names are unique; tell same-titled website trips apart by slug
            suffix = f" ({p.slug})"
            name = p.title[: 150 - len(suffix)] + suffix
        fields = dict(
            name=name,
            destination=p.destination[:100],
            duration_days=max(1, int(p.duration_days or 1)),
            base_price=Decimal(str(p.price or 0)),
            is_active=p.is_active,
            website_slug=p.slug,
        )
        if pkg:
            for k, v in fields.items():
                setattr(pkg, k, v)
            pkg.save()
            updated += 1
        else:
            TourPackage.objects.create(**fields)
            created += 1
    return {"created": created, "updated": updated}
