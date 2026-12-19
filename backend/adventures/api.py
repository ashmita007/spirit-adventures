import csv
import datetime
import io
import re
from ninja import NinjaAPI, Router, Schema
from ninja.security import SessionAuth, SessionAuthIsStaff
from django.contrib.auth import authenticate, login, logout
from django.middleware.csrf import get_token
from typing import List, Optional, Union
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.db.models import Q, Count, Avg
from django.core.validators import validate_email
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils import timezone
from .models import (
    Destination, Category, Trip, TripImage, TripVideo, 
    TripItinerary, Enquiry, Review, GalleryImage, BlogPost, FAQ, TeamMember
)
from .schemas import (
    ApiResponse, DestinationOut, CategoryOut, TripListOut,
    TripDetailOut, EnquiryIn, EnquiryOut, ReviewOut,
    GalleryImageOut, BlogPostListOut, BlogPostDetailOut,
    TriggerCronIn, ToggleCronIn
)
from .ratelimit import rate_limit, limiter
from .cache import cached_public, invalidate_public_cache
from .pagination import paginate
from .cron import CRON_JOB_REGISTRY, execute_cron_job


APPROVED_REVIEWS = Q(reviews__is_approved=True)


def with_review_stats(queryset):
    """Annotate trips with real approved-review stats (no invented ratings)."""
    return queryset.annotate(
        approved_reviews=Count("reviews", filter=APPROVED_REVIEWS, distinct=True),
        avg_rating=Avg("reviews__rating", filter=APPROVED_REVIEWS),
    )


def rating_fields(avg, count):
    """Rating payload: null rating and 0 count when a trip has no approved reviews."""
    count = int(count or 0)
    return {
        "rating": round(float(avg), 1) if count and avg is not None else None,
        "reviews_count": count,
    }

api = NinjaAPI(
    title="Spirit Adventures API",
    version="1.0.0",
    description="Cinematic nature and adventure travel API",
    urls_namespace="spirit_api"
)

# Owner portal: Django staff session + CSRF token required on every /owner/ call
owner_auth = SessionAuthIsStaff()


# ----------------- Team login (owner portal + CRM + admin share one session) -----------------
class LoginIn(Schema):
    username: str  # the team member's email address
    password: str


def _user_out(user):
    is_member = bool(user.is_active and getattr(user, "is_approved", False))
    return {
        "username": user.get_username(),
        "email": getattr(user, "email", ""),
        "name": user.get_full_name() or getattr(user, "display_name", "") or user.get_username(),
        "role": getattr(user, "role", ""),
        "is_staff": bool(user.is_staff),
        "can_use_crm": is_member,
        # Where to land after signing in
        "home": "/owner" if user.is_staff else "/crm",
    }


@api.post("/auth/login/", response=ApiResponse, tags=["Team Auth"])
@rate_limit(max_requests=8, window_seconds=300, bucket_name="owner_login")
def owner_login(request, payload: LoginIn):
    user = authenticate(request, username=payload.username.strip().lower(), password=payload.password)
    allowed = user is not None and user.is_active and (user.is_staff or getattr(user, "is_approved", False))
    if not allowed:
        return api.create_response(
            request,
            {"success": False, "data": None, "message": "Wrong email or password, or this account is not active."},
            status=401,
        )
    login(request, user)
    get_token(request)  # sets the csrftoken cookie the portal sends back on writes
    return {"success": True, "data": _user_out(user), "message": "Signed in"}


@api.post("/auth/logout/", response=ApiResponse, tags=["Team Auth"])
def owner_logout(request):
    logout(request)
    return {"success": True, "data": None, "message": "Signed out"}


class _SignedIn(SessionAuth):
    def authenticate(self, request, key):
        user = request.user
        return user if user.is_authenticated and user.is_active else None


@api.get("/auth/me/", auth=_SignedIn(), response=ApiResponse, tags=["Team Auth"])
def owner_me(request):
    get_token(request)
    return {"success": True, "data": _user_out(request.auth), "message": "ok"}


# ----------------- Health -----------------
@api.get("/health/", response=ApiResponse, tags=["Health"])
@rate_limit(max_requests=60, window_seconds=60, bucket_name="health_check")
def health_check(request):
    return {
        "success": True,
        "data": {
            "status": "healthy",
            "service": "Spirit Adventures API",
            "version": "1.0.0"
        },
        "message": "Spirit Adventures API is operational"
    }

# ----------------- Trips -----------------
@api.get("/trips/", response=ApiResponse, tags=["Trips"])
@rate_limit(max_requests=120, window_seconds=60, bucket_name="public_trips")
@cached_public()
def list_trips(
    request,
    destination: Optional[str] = None,
    category: Optional[str] = None,
    difficulty: Optional[str] = None,
    featured: Optional[bool] = None,
    search: Optional[str] = None,
    page: Optional[int] = None,
    page_size: Optional[int] = None,
):
    queryset = Trip.objects.filter(is_published=True).select_related('destination', 'category')
    
    if destination:
        queryset = queryset.filter(destination__slug=destination)
    if category:
        queryset = queryset.filter(category__slug=category)
    if difficulty:
        queryset = queryset.filter(difficulty=difficulty.upper())
    if featured is not None:
        queryset = queryset.filter(is_featured=featured)
    if search:
        search_clean = search.strip()[:100]
        tokens = search_clean.split()
        if len(tokens) <= 1:
            queryset = queryset.filter(
                Q(title__icontains=search_clean) |
                Q(short_description__icontains=search_clean) |
                Q(full_description__icontains=search_clean) |
                Q(destination__name__icontains=search_clean) |
                Q(destination__slug__icontains=search_clean) |
                Q(category__name__icontains=search_clean) |
                Q(category__slug__icontains=search_clean)
            )
        else:
            q_multi = Q()
            for token in tokens:
                q_multi &= (
                    Q(title__icontains=token) |
                    Q(short_description__icontains=token) |
                    Q(full_description__icontains=token) |
                    Q(destination__name__icontains=token) |
                    Q(destination__slug__icontains=token) |
                    Q(category__name__icontains=token) |
                    Q(category__slug__icontains=token)
                )
            queryset = queryset.filter(q_multi)
    
    trips_data = []
    rows, pagination = paginate(with_review_stats(queryset), page, page_size)
    for t in rows:
        trips_data.append({
            "id": t.id,
            "title": t.title,
            "slug": t.slug,
            "destination_name": t.destination.name,
            "destination_slug": t.destination.slug,
            "category_name": t.category.name if t.category else None,
            "category_slug": t.category.slug if t.category else None,
            "short_description": t.short_description,
            "duration_days": t.duration_days,
            "duration_nights": t.duration_nights,
            "duration_label": t.duration_label,
            "difficulty": t.difficulty,
            "price": float(t.price),
            "original_price": float(t.original_price) if t.original_price else None,
            "cover_image": t.cover_image,
            "hero_video_url": t.hero_video_url or "",
            "altitude": t.altitude,
            "trek_distance": t.trek_distance,
            "is_featured": t.is_featured,
            "is_bestseller": t.is_bestseller,
            **rating_fields(t.avg_rating, t.approved_reviews),
        })
    
    return {
        "success": True,
        "data": trips_data,
        "pagination": pagination,
        "message": f"Found {pagination['total'] if pagination else len(trips_data)} adventures"
    }

@api.get("/trips/{slug}/", response=ApiResponse, tags=["Trips"])
@rate_limit(max_requests=120, window_seconds=60, bucket_name="public_trip")
@cached_public()
def get_trip(request, slug: str):
    try:
        t = Trip.objects.select_related('destination', 'category').prefetch_related(
            'gallery_images', 'videos', 'itinerary_days', 'faqs', 'reviews'
        ).get(slug=slug, is_published=True)
    except Trip.DoesNotExist:
        return api.create_response(
            request,
            {"success": False, "data": None, "message": "Trip not found", "errors": {"slug": "Not found"}},
            status=404
        )
    
    gallery_images = [
        {"id": img.id, "image_url": img.image_url, "caption": img.caption, "ordering": img.ordering, "is_cover": img.is_cover}
        for img in t.gallery_images.all()
    ]
    videos = [
        {"id": vid.id, "video_url": vid.video_url, "poster_image": vid.poster_image, "title": vid.title}
        for vid in t.videos.all()
    ]
    itinerary_days = [
        {
            "id": it.id,
            "day_number": it.day_number,
            "title": it.title,
            "description": it.description,
            "altitude": it.altitude,
            "distance": it.distance,
            "meals": it.meals,
            "stay_type": it.stay_type
        }
        for it in t.itinerary_days.all()
    ]
    faqs = [
        {"id": f.id, "question": f.question, "answer": f.answer, "category": f.category}
        for f in t.faqs.filter(is_published=True)
    ]
    reviews = [
        {
            "id": r.id,
            "traveler_name": r.traveler_name,
            "traveler_location": r.traveler_location,
            "avatar_url": r.avatar_url,
            "rating": r.rating,
            "review_text": r.review_text,
            "travel_date": r.travel_date,
            "is_verified": r.is_verified,
            "is_featured": r.is_featured,
            "trip_title": t.title
        }
        for r in t.reviews.filter(is_approved=True)
    ]

    data = {
        "id": t.id,
        "title": t.title,
        "slug": t.slug,
        "destination": {
            "id": t.destination.id,
            "name": t.destination.name,
            "slug": t.destination.slug,
            "subtitle": t.destination.subtitle,
            "description": t.destination.description,
            "cover_image": t.destination.cover_image,
            "hero_image": t.destination.hero_image,
            "is_featured": t.destination.is_featured
        },
        "category": {
            "id": t.category.id,
            "name": t.category.name,
            "slug": t.category.slug,
            "icon": t.category.icon,
            "description": t.category.description
        } if t.category else None,
        "short_description": t.short_description,
        "full_description": t.full_description,
        "duration_days": t.duration_days,
        "duration_nights": t.duration_nights,
        "duration_label": t.duration_label,
        "difficulty": t.difficulty,
        "price": float(t.price),
        "original_price": float(t.original_price) if t.original_price else None,
        "pickup_location": t.pickup_location,
        "drop_location": t.drop_location,
        "altitude": t.altitude,
        "trek_distance": t.trek_distance,
        "best_season": t.best_season,
        "cover_image": t.cover_image,
        "hero_video_url": t.hero_video_url,
        "inclusions": t.inclusions,
        "exclusions": t.exclusions,
        "things_to_carry": t.things_to_carry,
        "is_featured": t.is_featured,
        "is_bestseller": t.is_bestseller,
        "meta_title": t.meta_title,
        "meta_description": t.meta_description,
        "gallery_images": gallery_images,
        "videos": videos,
        "itinerary_days": itinerary_days,
        "faqs": faqs,
        "reviews": reviews,
        **rating_fields(
            (sum(r["rating"] for r in reviews) / len(reviews)) if reviews else None,
            len(reviews),
        ),
    }

    return {"success": True, "data": data, "message": "Trip details retrieved successfully"}

# ----------------- Destinations -----------------
@api.get("/destinations/", response=ApiResponse, tags=["Destinations"])
@rate_limit(max_requests=120, window_seconds=60, bucket_name="public_destinations")
@cached_public()
def list_destinations(request, featured: Optional[bool] = None):
    queryset = Destination.objects.filter(is_published=True).annotate(
        trip_count=Count('trips', filter=Q(trips__is_published=True))
    )
    if featured is not None:
        queryset = queryset.filter(is_featured=featured)
    
    dest_data = []
    for d in queryset:
        dest_data.append({
            "id": d.id,
            "name": d.name,
            "slug": d.slug,
            "subtitle": d.subtitle,
            "description": d.description,
            "cover_image": d.cover_image,
            "hero_image": d.hero_image,
            "video_url": d.video_url or "",
            "is_featured": d.is_featured,
            "trip_count": d.trip_count
        })
    
    return {"success": True, "data": dest_data, "message": f"Found {len(dest_data)} destinations"}

@api.get("/destinations/{slug}/", response=ApiResponse, tags=["Destinations"])
@rate_limit(max_requests=120, window_seconds=60, bucket_name="public_destination")
@cached_public()
def get_destination(request, slug: str):
    try:
        d = Destination.objects.annotate(
            trip_count=Count('trips', filter=Q(trips__is_published=True))
        ).get(slug=slug, is_published=True)
    except Destination.DoesNotExist:
        return api.create_response(
            request,
            {"success": False, "data": None, "message": "Destination not found", "errors": {"slug": "Not found"}},
            status=404
        )
    
    # Get trips in this destination
    trips = with_review_stats(Trip.objects.filter(destination=d, is_published=True).select_related('category'))
    trips_data = [
        {
            "id": t.id,
            "title": t.title,
            "slug": t.slug,
            "destination_name": d.name,
            "destination_slug": d.slug,
            "category_name": t.category.name if t.category else None,
            "category_slug": t.category.slug if t.category else None,
            "short_description": t.short_description,
            "duration_days": t.duration_days,
            "duration_nights": t.duration_nights,
            "duration_label": t.duration_label,
            "difficulty": t.difficulty,
            "price": float(t.price),
            "original_price": float(t.original_price) if t.original_price else None,
            "cover_image": t.cover_image,
            "altitude": t.altitude,
            "trek_distance": t.trek_distance,
            "is_featured": t.is_featured,
            "is_bestseller": t.is_bestseller,
            **rating_fields(t.avg_rating, t.approved_reviews),
        }
        for t in trips
    ]
    
    data = {
        "id": d.id,
        "name": d.name,
        "slug": d.slug,
        "subtitle": d.subtitle,
        "description": d.description,
        "cover_image": d.cover_image,
        "hero_image": d.hero_image,
        "video_url": d.video_url or "",
        "is_featured": d.is_featured,
        "trip_count": d.trip_count,
        "trips": trips_data
    }
    
    return {"success": True, "data": data, "message": "Destination details retrieved successfully"}

# ----------------- Categories -----------------
@api.get("/categories/", response=ApiResponse, tags=["Categories"])
@rate_limit(max_requests=120, window_seconds=60, bucket_name="public_categories")
@cached_public()
def list_categories(request):
    categories = Category.objects.filter(is_published=True)
    data = [
        {
            "id": c.id,
            "name": c.name,
            "slug": c.slug,
            "icon": c.icon,
            "description": c.description
        }
        for c in categories
    ]
    return {"success": True, "data": data, "message": f"Found {len(data)} categories"}

# ----------------- Enquiries -----------------
@api.post("/enquiries/", response=ApiResponse, tags=["Enquiries"])
@rate_limit(max_requests=10, window_seconds=60, bucket_name="enquiries_submit")
def create_enquiry(request, payload: EnquiryIn):
    trip = None
    if payload.trip_slug:
        trip = Trip.objects.filter(slug=payload.trip_slug).first()
    elif payload.trip_id:
        trip = Trip.objects.filter(id=payload.trip_id).first()

    full_name = (payload.full_name or "").strip()
    email = (payload.email or "").strip().lower()
    phone = (payload.phone or "").strip()
    message = (payload.message or "").strip()
    travel_date = (payload.travel_date or "").strip()

    def bad_request(message_text, field):
        return api.create_response(
            request,
            {"success": False, "data": None, "message": message_text, "errors": {field: message_text}},
            status=400,
        )

    # Name and mobile are required; email is optional (the site popup asks for it but doesn't insist).
    if not full_name or not phone:
        return bad_request("Please provide your name and mobile number.", "fields")
    if len(full_name) > 150:
        return bad_request("Please shorten your name to 150 characters.", "full_name")
    if email:
        try:
            validate_email(email)
        except DjangoValidationError:
            return bad_request("Please enter a valid email address.", "email")
    phone_digits = re.sub(r"\D", "", phone)
    if len(phone) > 25 or not 10 <= len(phone_digits) <= 15 or not re.fullmatch(r"[\d\s+()\-]+", phone):
        return bad_request("Please enter a valid phone number (10 digits, optionally with +91).", "phone")
    if len(message) > 3000:
        return bad_request("Please keep your message under 3000 characters.", "message")
    if len(travel_date) > 50:
        return bad_request("Please enter a shorter travel date.", "travel_date")
    travelers = payload.travelers_count or 1
    if not 1 <= travelers <= 100:
        return bad_request("Number of travellers must be between 1 and 100.", "travelers_count")

    enquiry = Enquiry.objects.create(
        trip=trip,
        full_name=full_name,
        email=email,
        phone=phone,
        travel_date=travel_date,
        travelers_count=travelers,
        message=message,
        status='NEW'
    )

    return {
        "success": True,
        "data": {
            "id": enquiry.id,
            "full_name": enquiry.full_name,
            "email": enquiry.email,
            "phone": enquiry.phone,
            "trip_title": trip.title if trip else "Custom Adventure",
            "status": enquiry.status,
            "created_at": enquiry.created_at
        },
        "message": "Thank you! Our adventure team will contact you shortly."
    }

# ----------------- Reviews -----------------
@api.get("/reviews/", response=ApiResponse, tags=["Reviews"])
@rate_limit(max_requests=120, window_seconds=60, bucket_name="public_reviews")
@cached_public()
def list_reviews(request, featured_only: Optional[bool] = None, trip_slug: Optional[str] = None,
                 page: Optional[int] = None, page_size: Optional[int] = None):
    queryset = Review.objects.filter(is_approved=True).select_related('trip')
    if featured_only:
        queryset = queryset.filter(is_featured=True)
    if trip_slug:
        queryset = queryset.filter(trip__slug=trip_slug)

    rows, pagination = paginate(queryset, page, page_size)
    reviews_data = [
        {
            "id": r.id,
            "traveler_name": r.traveler_name,
            "traveler_location": r.traveler_location,
            "avatar_url": r.avatar_url,
            "rating": r.rating,
            "review_text": r.review_text,
            "travel_date": r.travel_date,
            "is_verified": r.is_verified,
            "is_featured": r.is_featured,
            "trip_title": r.trip.title if r.trip else "Spirit Adventure"
        }
        for r in rows
    ]
    return {"success": True, "data": reviews_data, "pagination": pagination, "message": f"Found {len(reviews_data)} reviews"}

# ----------------- Gallery -----------------
@api.get("/gallery/", response=ApiResponse, tags=["Gallery"])
@rate_limit(max_requests=120, window_seconds=60, bucket_name="public_gallery")
@cached_public()
def list_gallery(request, category: Optional[str] = None, featured_only: Optional[bool] = None,
                 page: Optional[int] = None, page_size: Optional[int] = None):
    queryset = GalleryImage.objects.filter(is_published=True)
    if category and category.lower() != 'all':
        queryset = queryset.filter(category__iexact=category)
    if featured_only:
        queryset = queryset.filter(is_featured=True)

    rows, pagination = paginate(queryset, page, page_size)
    data = [
        {
            "id": g.id,
            "title": g.title,
            "category": g.category,
            "image_url": g.image_url,
            "caption": g.caption,
            "location": g.location,
            "is_featured": g.is_featured
        }
        for g in rows
    ]
    return {"success": True, "data": data, "pagination": pagination, "message": f"Found {len(data)} gallery items"}


_VIDEO_SUFFIXES = (".mp4", ".webm", ".mov", ".m4v", ".m3u8")


@api.get("/gallery/trips/", response=ApiResponse, tags=["Gallery"])
@rate_limit(max_requests=120, window_seconds=60, bucket_name="public_gallery")
@cached_public()
def list_trip_photos(request):
    """Every photo uploaded to a published trip (cover first, then its gallery), for the
    public gallery. Each URL appears once across all trips; video files are skipped."""
    trips = (
        Trip.objects.filter(is_published=True)
        .select_related("destination", "category")
        .prefetch_related("gallery_images")
        .order_by("-is_featured", "title")
    )
    seen = set()
    data = []

    def add(key, url, trip):
        clean = (url or "").strip()
        if not clean or clean in seen or clean.split("?")[0].lower().endswith(_VIDEO_SUFFIXES):
            return
        seen.add(clean)
        data.append({
            "id": key,
            "title": trip.title,
            "category": trip.category.name if trip.category else "Trips",
            "image_url": clean,
            "location": trip.destination.name if trip.destination else "",
            "trip_slug": trip.slug,
        })

    for trip in trips:
        add(f"cover-{trip.id}", trip.cover_image, trip)
        for img in trip.gallery_images.all():
            add(f"photo-{img.id}", img.image_url, trip)
    return {"success": True, "data": data, "message": f"Found {len(data)} trip photos"}

# ----------------- Team (About page) -----------------
@api.get("/team/", response=ApiResponse, tags=["Team"])
@rate_limit(max_requests=120, window_seconds=60, bucket_name="public_team")
@cached_public()
def list_team(request):
    from .team import member_out
    data = []
    for m in TeamMember.objects.filter(is_published=True):
        row = member_out(m)
        row.pop("is_published", None)
        row.pop("ordering", None)
        data.append(row)
    return {"success": True, "data": data, "message": f"Found {len(data)} team members"}

# ----------------- Events, offers and festive theme -----------------
@api.get("/promotions/", response=ApiResponse, tags=["Offers"])
@rate_limit(max_requests=120, window_seconds=60, bucket_name="public_promotions")
@cached_public(ttl=300)
def list_promotions(request):
    from .promotions import live_promotions, promo_out, theme_out
    from .models import SiteTheme
    live = live_promotions()
    items = []
    for p in live:
        row = promo_out(p)
        row.pop("is_published", None)
        row.pop("ordering", None)
        items.append(row)
    return {"success": True, "data": {"items": items, "theme": theme_out(SiteTheme.current(), public=True, live=live)},
            "message": f"Found {len(items)} events & offers"}

# ----------------- Blog -----------------
@api.get("/blog/", response=ApiResponse, tags=["Blog"])
@rate_limit(max_requests=120, window_seconds=60, bucket_name="public_blog")
@cached_public()
def list_blogs(request, featured_only: Optional[bool] = None,
               page: Optional[int] = None, page_size: Optional[int] = None):
    queryset = BlogPost.objects.filter(is_published=True)
    if featured_only:
        queryset = queryset.filter(is_featured=True)

    rows, pagination = paginate(queryset, page, page_size)
    data = [
        {
            "id": b.id,
            "title": b.title,
            "slug": b.slug,
            "excerpt": b.excerpt,
            "cover_image": b.cover_image,
            "author": b.author,
            "category": b.category,
            "reading_time_minutes": b.reading_time_minutes,
            "published_at": b.published_at
        }
        for b in rows
    ]
    return {"success": True, "data": data, "pagination": pagination, "message": f"Found {len(data)} blog articles"}

@api.get("/blog/{slug}/", response=ApiResponse, tags=["Blog"])
@rate_limit(max_requests=120, window_seconds=60, bucket_name="public_blog_post")
@cached_public()
def get_blog(request, slug: str):
    try:
        b = BlogPost.objects.get(slug=slug, is_published=True)
    except BlogPost.DoesNotExist:
        return api.create_response(
            request,
            {"success": False, "data": None, "message": "Blog post not found", "errors": {"slug": "Not found"}},
            status=404
        )
        
    data = {
        "id": b.id,
        "title": b.title,
        "slug": b.slug,
        "excerpt": b.excerpt,
        "content": b.content,
        "cover_image": b.cover_image,
        "author": b.author,
        "category": b.category,
        "reading_time_minutes": b.reading_time_minutes,
        "meta_title": b.meta_title,
        "meta_description": b.meta_description,
        "published_at": b.published_at
    }
    return {"success": True, "data": data, "message": "Blog article retrieved successfully"}

# ----------------- Owner & Business Dashboard -----------------
class UpdateEnquiryStatusIn(Schema):
    status: str
    admin_notes: Optional[str] = None

class UpdateTripConfigIn(Schema):
    price: Optional[float] = None
    is_featured: Optional[bool] = None
    is_bestseller: Optional[bool] = None

def _owner_enquiry_row(e):
    """One lead as the owner portal shows it."""
    return {
        "id": e.id,
        "full_name": e.full_name,
        "email": e.email,
        "phone": e.phone,
        "travel_date": e.travel_date,
        "travelers_count": e.travelers_count,
        "message": e.message,
        "status": e.status,
        "priority": e.priority,
        "departure_city": e.departure_city,
        "follow_up_date": e.follow_up_date,
        "admin_notes": e.admin_notes,
        "trip_title": e.trip.title if e.trip else "General Consultation",
        "trip_slug": e.trip.slug if e.trip else "",
        "trip_price": float(e.trip.price) if e.trip else 0,
        # Shown in India time; created_iso is the exact moment, kept in CSV exports.
        "created_at": timezone.localtime(e.created_at).strftime("%b %d, %Y - %I:%M %p"),
        "created_iso": timezone.localtime(e.created_at).isoformat(),
        # Brought back from a CSV: created_at is then the latest it can have come in.
        "restored": (e.admin_notes or "").startswith(IMPORT_NOTE),
    }


def _owner_enquiries(q: str = "", status: str = "", priority: str = "", destination: str = ""):
    """Leads matching the owner portal's search and filters, newest first."""
    qs = Enquiry.objects.select_related('trip').order_by('-created_at', '-id')
    if status:
        qs = qs.filter(status=status)
    if priority:
        qs = qs.filter(priority=priority)
    if destination:
        qs = qs.filter(trip__destination__name=destination)
    q = (q or "").strip()
    if q:
        qs = qs.filter(
            Q(full_name__icontains=q) | Q(phone__icontains=q) | Q(email__icontains=q)
            | Q(trip__title__icontains=q) | Q(departure_city__icontains=q)
        )
    return qs


@api.get("/owner/overview/", auth=owner_auth, response=ApiResponse, tags=["Owner"])
def get_owner_overview(request):
    # Totals are counted in the database; the lead rows themselves come from /owner/enquiries/.
    counts = Enquiry.objects.aggregate(
        total=Count('id'),
        converted=Count('id', filter=Q(status='CONVERTED')),
        new=Count('id', filter=Q(status='NEW')),
        in_pipeline=Count('id', filter=Q(status__in=('CONTACTED', 'FOLLOW_UP'))),
    )
    trips = list(Trip.objects.select_related('destination').annotate(leads_count=Count('enquiries')))
    approved_reviews_count = Review.objects.filter(is_approved=True).count()

    total_leads = counts['total']
    converted_leads = counts['converted']
    conversion_rate = round((converted_leads / total_leads * 100), 1) if total_leads > 0 else 0

    # Booked value: trip price x people for paid leads (leads without a trip have no price yet)
    est_revenue = sum(
        float(e.trip.price) * (e.travelers_count or 1)
        for e in Enquiry.objects.filter(status='CONVERTED', trip__isnull=False).select_related('trip')
    )

    trip_list = []
    for t in trips:
        trip_list.append({
            "id": t.id,
            "title": t.title,
            "slug": t.slug,
            "destination_name": t.destination.name,
            "price": float(t.price),
            "duration_days": t.duration_days,
            "duration_nights": t.duration_nights,
            "duration_label": t.duration_label,
            "difficulty": t.difficulty,
            "cover_image": t.cover_image,
            "hero_video_url": t.hero_video_url,
            "is_featured": t.is_featured,
            "is_bestseller": t.is_bestseller,
            "is_published": t.is_published,
            "leads_count": t.leads_count
        })

    data = {
        "metrics": {
            "total_leads": total_leads,
            "converted_leads": converted_leads,
            "new_leads": counts['new'],
            "in_pipeline": counts['in_pipeline'],
            "conversion_rate": conversion_rate,
            "est_revenue": est_revenue,
            "active_trips_count": sum(1 for t in trips if t.is_published),
            "approved_reviews_count": approved_reviews_count
        },
        "trips": trip_list,
        "config": {
            "whatsapp_number": "+91 98765 43210",
            "support_email": "hello@spiritadventures.in",
            "currency": "INR",
            "brand_name": "Spirit Adventures"
        }
    }

    return {"success": True, "data": data, "message": "Owner dashboard data retrieved"}


@api.get("/owner/enquiries/", auth=owner_auth, response=ApiResponse, tags=["Owner"])
def list_owner_enquiries(
    request,
    page: int = 1,
    page_size: int = 10,
    q: str = "",
    status: str = "",
    priority: str = "",
    destination: str = "",
):
    """One page of leads; search and filters run in the database."""
    rows, pagination = paginate(_owner_enquiries(q, status, priority, destination), page, page_size)
    return {
        "success": True,
        "data": {"items": [_owner_enquiry_row(e) for e in rows], "pagination": pagination},
        "message": "Leads retrieved",
    }


_FORMULA_START = ('=', '+', '-', '@', '\t', '\r')
_PHONE = re.compile(r'^\+?[\d\s()-]*$')


def _csv_safe(value):
    """Stop spreadsheet apps running visitor-typed text as a formula (CSV injection)."""
    text = str(value or "")
    return "'" + text if text.startswith(_FORMULA_START) else text


@api.get("/owner/enquiries/export/", auth=owner_auth, tags=["Owner"])
def export_owner_enquiries(
    request, q: str = "", status: str = "", priority: str = "", destination: str = "",
):
    """Every lead matching the filters as CSV; the columns are the ones Import CSV reads back."""
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["ID", "Name", "Phone", "Email", "Trip", "Travelers", "Price", "TotalValue",
                     "Status", "Priority", "City", "Date"])
    for e in _owner_enquiries(q, status, priority, destination).iterator():
        price = float(e.trip.price) if e.trip else 0
        people = e.travelers_count or 1
        writer.writerow([
            e.id, _csv_safe(e.full_name),
            e.phone if _PHONE.match(e.phone or "") else _csv_safe(e.phone),
            _csv_safe(e.email), _csv_safe(e.trip.title if e.trip else "General Consultation"),
            people, price, price * people, e.status, e.priority, _csv_safe(e.departure_city),
            timezone.localtime(e.created_at).isoformat(),
        ])
    resp = HttpResponse(buf.getvalue(), content_type="text/csv; charset=utf-8")
    stamp = timezone.localtime().strftime("%Y%m%d-%H%M")
    resp["Content-Disposition"] = f'attachment; filename="spirit-leads-{stamp}.csv"'
    return resp


@api.get("/owner/analytics/destinations/", auth=owner_auth, response=ApiResponse, tags=["Owner"])
def owner_destination_analytics(request, page: int = 1, page_size: int = 10, q: str = ""):
    """Leads, bookings and booked value per destination, busiest first."""
    qs = Destination.objects.annotate(
        leads=Count('trips__enquiries', distinct=True),
        converted=Count('trips__enquiries', filter=Q(trips__enquiries__status='CONVERTED'), distinct=True),
        trips_count=Count('trips', distinct=True),
    ).order_by('-leads', 'name')
    if q.strip():
        qs = qs.filter(name__icontains=q.strip())
    rows, pagination = paginate(qs, page, page_size)
    rows = list(rows)
    booked = {}
    for e in Enquiry.objects.filter(
        status='CONVERTED', trip__destination__in=rows,
    ).select_related('trip'):
        key = e.trip.destination_id
        booked[key] = booked.get(key, 0) + float(e.trip.price) * (e.travelers_count or 1)
    items = [{
        "name": d.name,
        "slug": d.slug,
        "subtitle": d.subtitle,
        "trips": d.trips_count,
        "leads": d.leads,
        "converted": d.converted,
        "win_rate": round(d.converted / d.leads * 100) if d.leads else 0,
        "booked_value": booked.get(d.id, 0),
    } for d in rows]
    return {"success": True, "data": {"items": items, "pagination": pagination},
            "message": "Destination analytics retrieved"}

class CreateLeadIn(Schema):
    full_name: str
    phone: str
    email: Optional[str] = ""
    trip_title: Optional[str] = "Dandeli Kali River White Water Rafting"
    travelers_count: Optional[int] = 1
    travel_date: Optional[str] = "Upcoming Weekend"
    priority: Optional[str] = "MEDIUM"
    status: Optional[str] = "NEW"
    departure_city: Optional[str] = "Bengaluru"
    follow_up_date: Optional[str] = "Tomorrow 11:00 AM"
    admin_notes: Optional[str] = ""

@api.post("/owner/leads/create/", auth=owner_auth, response=ApiResponse, tags=["Owner"])
def create_owner_lead(request, payload: CreateLeadIn):
    full_name = (payload.full_name or "").strip()
    phone = (payload.phone or "").strip()
    if not full_name or not phone:
        return api.create_response(
            request, {"success": False, "data": None, "message": "Customer name and phone are required."}, status=400
        )
    trip = None
    if payload.trip_title:
        title = payload.trip_title.strip()
        trip = Trip.objects.filter(title__iexact=title).first() or Trip.objects.filter(title__icontains=title).first()

    lead = Enquiry.objects.create(
        full_name=full_name[:150],
        phone=phone[:25],
        email=(payload.email or "").strip(),
        trip=trip,
        travelers_count=payload.travelers_count or 1,
        travel_date=payload.travel_date or "",
        departure_city=payload.departure_city or "Bengaluru",
        priority=payload.priority or "MEDIUM",
        status=payload.status or "NEW",
        follow_up_date=payload.follow_up_date or "",
        admin_notes=payload.admin_notes or "Ingested via Owner CRM",
        message="Created from Owner CRM desk."
    )

    return {
        "success": True,
        "data": {
            "id": lead.id,
            "full_name": lead.full_name,
            "phone": lead.phone,
            "status": lead.status,
            "priority": lead.priority
        },
        "message": f"Lead for {lead.full_name} created successfully"
    }

MAX_IMPORT_LEADS = 1000
IMPORT_NOTE = "Restored from CSV import"
_IMPORT_STATUSES = {code for code, _ in Enquiry.STATUS_CHOICES}
_IMPORT_PRIORITIES = {code for code, _ in Enquiry.PRIORITY_CHOICES}
_IMPORT_CRM_STATUS = {
    "CONTACTED": "contacted", "FOLLOW_UP": "contacted", "PAYMENT_PENDING": "contacted",
    "CONVERTED": "booked", "CLOSED": "lost",
}


def _phone_key(phone):
    return re.sub(r"\D", "", phone or "")[-10:]


class ImportLeadIn(Schema):
    full_name: str
    phone: str
    email: Optional[str] = ""
    trip_title: Optional[str] = ""
    travelers_count: Optional[int] = 1
    status: Optional[str] = "NEW"
    priority: Optional[str] = "MEDIUM"
    departure_city: Optional[str] = "Bengaluru"
    # When the lead first came in; restores the original date instead of today.
    created_at: Optional[datetime.datetime] = None


class ImportLeadsIn(Schema):
    leads: List[ImportLeadIn]
    note: Optional[str] = IMPORT_NOTE


def _import_date(value):
    """A usable original date, or None for missing, pre-2000 or future values."""
    if value is None or value.year < 2000:
        return None
    if timezone.is_naive(value):
        value = timezone.make_aware(value)
    return value if value <= timezone.now() else None


def _set_lead_date(enquiry_pk, when):
    """created_at is auto_now_add, so an original date can only be written with update()."""
    from crm.enquiries.models import Enquiry as CrmEnquiry

    Enquiry.objects.filter(pk=enquiry_pk).update(created_at=when)
    CrmEnquiry.objects.filter(external_ref=f"web-{enquiry_pk}").update(created_at=when)


@api.post("/owner/leads/import/", auth=owner_auth, response=ApiResponse, tags=["Owner"])
def import_owner_leads(request, payload: ImportLeadsIn):
    """Bring back leads from an exported CSV: skips phones already saved, sends no lead alerts."""
    import db_autobackup
    from crm.enquiries.models import Enquiry as CrmEnquiry

    from . import crm

    if len(payload.leads) > MAX_IMPORT_LEADS:
        return api.create_response(
            request, {"success": False, "data": None,
                      "message": f"Import up to {MAX_IMPORT_LEADS} leads at a time."}, status=400)
    existing = {}
    for pk, phone, created in Enquiry.objects.values_list("pk", "phone", "created_at"):
        key = _phone_key(phone)
        if key and (key not in existing or created < existing[key][1]):
            existing[key] = (pk, created)
    seen = set(existing)
    trips = {}
    to_create, dates, skipped, invalid, redated = [], [], 0, 0, 0
    note = (payload.note or "").strip()[:200]
    # Oldest first, so when one phone appears twice its first enquiry (and date) is the one kept.
    rows = sorted(((row, _import_date(row.created_at)) for row in payload.leads),
                  key=lambda pair: (pair[1] is None, pair[1] or timezone.now()))
    for row, when in rows:
        name, phone = (row.full_name or "").strip(), (row.phone or "").strip()
        key = _phone_key(phone)
        if not name or len(key) < 10:
            invalid += 1
            continue
        if key in seen:
            skipped += 1
            # Already saved (e.g. an earlier import): put back the original date if it is older.
            if when is not None and key in existing and when < existing[key][1]:
                _set_lead_date(existing[key][0], when)
                existing[key] = (existing[key][0], when)
                redated += 1
            continue
        seen.add(key)
        dates.append(when)
        title = (row.trip_title or "").strip()
        if title and title not in trips:
            trips[title] = Trip.objects.filter(title__iexact=title).first()
        status = (row.status or "NEW").upper()
        priority = (row.priority or "MEDIUM").upper()
        to_create.append(Enquiry(
            full_name=name[:150], phone=phone[:25], email=(row.email or "").strip()[:254],
            trip=trips.get(title), travelers_count=max(1, row.travelers_count or 1),
            departure_city=(row.departure_city or "Bengaluru")[:100],
            status=status if status in _IMPORT_STATUSES else "NEW",
            priority=priority if priority in _IMPORT_PRIORITIES else "MEDIUM",
            admin_notes=f"{note}. Status before import: {status}." if note else "",
            message=f"Imported lead ({title or 'General Consultation'}).",
        ))
    # bulk_create sends no post_save, so no lead alert per row; copy each into the CRM ourselves.
    created = Enquiry.objects.bulk_create(to_create)
    db_autobackup.mark_changed(Enquiry)
    synced = sum(1 for lead in created if crm.push_enquiry(lead))
    for lead, when in zip(created, dates):
        if when is not None:
            _set_lead_date(lead.pk, when)
    # The CRM copy starts as a new lead; carry over how far each lead had already got.
    for website_status, crm_status in _IMPORT_CRM_STATUS.items():
        refs = [f"web-{lead.pk}" for lead in created if lead.status == website_status]
        if refs:
            CrmEnquiry.objects.filter(external_ref__in=refs).update(status=crm_status)
    invalidate_public_cache()
    return {
        "success": True,
        "data": {"created": len(created), "skipped_existing": skipped, "invalid": invalid,
                 "sent_to_crm": synced, "dates_restored": redated + sum(1 for d in dates if d)},
        "message": f"Imported {len(created)} leads ({skipped} already saved, {invalid} without name/phone).",
    }


@api.post("/owner/enquiries/{enquiry_id}/status/", auth=owner_auth, response=ApiResponse, tags=["Owner"])
def update_owner_enquiry_status(request, enquiry_id: int, payload: UpdateEnquiryStatusIn):
    enquiry = get_object_or_404(Enquiry, id=enquiry_id)
    if payload.status not in dict(Enquiry.STATUS_CHOICES):
        return api.create_response(
            request, {"success": False, "data": None, "message": "Unknown stage."}, status=400,
        )
    enquiry.status = payload.status
    if payload.admin_notes is not None:
        enquiry.admin_notes = payload.admin_notes
    enquiry.save()

    return {
        "success": True,
        "data": {
            "id": enquiry.id,
            "status": enquiry.status,
            "admin_notes": enquiry.admin_notes
        },
        "message": f"Lead {enquiry.full_name} status updated to {enquiry.get_status_display()}"
    }

@api.post("/owner/trips/{trip_id}/quick-update/", auth=owner_auth, response=ApiResponse, tags=["Owner"])
def update_owner_trip_config(request, trip_id: int, payload: UpdateTripConfigIn):
    trip = get_object_or_404(Trip, id=trip_id)
    if payload.price is not None:
        trip.price = payload.price
    if payload.is_featured is not None:
        trip.is_featured = payload.is_featured
    if payload.is_bestseller is not None:
        trip.is_bestseller = payload.is_bestseller
    trip.save()

    return {
        "success": True,
        "data": {
            "id": trip.id,
            "price": float(trip.price),
            "is_featured": trip.is_featured,
            "is_bestseller": trip.is_bestseller
        },
        "message": f"Trip {trip.title} updated successfully"
    }

class SavePackageIn(Schema):
    id: Optional[int] = None
    title: str
    slug: Optional[str] = ""
    destination_name: Optional[str] = "Karnataka"
    category_name: Optional[str] = "Treks"
    price: float
    original_price: Optional[float] = None
    duration_days: Optional[int] = 2
    duration_nights: Optional[int] = 1
    difficulty: Optional[str] = "MODERATE"
    cover_image: Optional[str] = ""
    hero_video_url: Optional[str] = ""
    short_description: Optional[str] = ""
    full_description: Optional[str] = ""
    pickup_location: Optional[str] = ""
    drop_location: Optional[str] = ""
    altitude: Optional[str] = ""
    trek_distance: Optional[str] = ""
    best_season: Optional[str] = "All Year"
    is_featured: Optional[bool] = False
    is_bestseller: Optional[bool] = False
    inclusions: Optional[List[str]] = []
    exclusions: Optional[List[str]] = []
    things_to_carry: Optional[List[str]] = []
    itinerary_days: Optional[List[dict]] = []
    # Trip photo gallery (links). None = leave as is; a list replaces the photos.
    gallery_images: Optional[List[Union[str, dict]]] = None

@api.post("/owner/packages/save/", auth=owner_auth, response=ApiResponse, tags=["Owner"])
def save_owner_package(request, payload: SavePackageIn):
    from django.utils.text import slugify
    
    slug = payload.slug or slugify(payload.title)
    if not slug:
        slug = f"trip-{int(timezone.now().timestamp())}"
    
    dest_name = (payload.destination_name or "Karnataka").strip()
    dest = Destination.objects.filter(name__iexact=dest_name).first()
    if not dest:
        dest = Destination.objects.create(
            name=dest_name,
            slug=slugify(dest_name) or f"destination-{int(timezone.now().timestamp())}",
            description=f"Adventures and treks in {dest_name}.",
            # A new destination needs a picture for its card; reuse the package cover
            cover_image=payload.cover_image or "",
            hero_image=payload.cover_image or "",
        )
    elif not dest.cover_image and payload.cover_image:
        dest.cover_image = payload.cover_image
        dest.save(update_fields=["cover_image"])
    
    cat_name = (payload.category_name or "Treks").strip()
    cat = Category.objects.filter(name__iexact=cat_name).first() or Category.objects.create(
        name=cat_name, slug=slugify(cat_name) or f"category-{int(timezone.now().timestamp())}"
    )
    
    if not (payload.title or "").strip() or not payload.price or payload.price <= 0:
        return api.create_response(
            request,
            {"success": False, "data": None, "message": "Package title and a price above 0 are required."},
            status=400,
        )

    # Only an explicit id edits an existing trip; a new package never takes over
    # another trip that happens to share its slug.
    trip = Trip.objects.filter(id=payload.id).first() if payload.id else None
    if not trip:
        base, n = slug, 2
        while Trip.objects.filter(slug=slug).exists():
            slug = f"{base}-{n}"
            n += 1
    
    if trip:
        trip.title = payload.title
        trip.destination = dest
        trip.category = cat
        trip.price = payload.price
        if payload.original_price:
            trip.original_price = payload.original_price
        trip.duration_days = payload.duration_days or 2
        trip.duration_nights = payload.duration_nights or 1
        trip.difficulty = payload.difficulty or "MODERATE"
        if payload.cover_image:
            trip.cover_image = payload.cover_image
        if payload.hero_video_url is not None:
            trip.hero_video_url = payload.hero_video_url
        if payload.short_description:
            trip.short_description = payload.short_description
        if payload.full_description:
            trip.full_description = payload.full_description
        if payload.pickup_location:
            trip.pickup_location = payload.pickup_location
        if payload.drop_location:
            trip.drop_location = payload.drop_location
        if payload.altitude:
            trip.altitude = payload.altitude
        if payload.trek_distance:
            trip.trek_distance = payload.trek_distance
        if payload.best_season:
            trip.best_season = payload.best_season
        trip.is_featured = payload.is_featured or False
        trip.is_bestseller = payload.is_bestseller or False
        if payload.inclusions:
            trip.inclusions = payload.inclusions
        if payload.exclusions:
            trip.exclusions = payload.exclusions
        if payload.things_to_carry:
            trip.things_to_carry = payload.things_to_carry
        trip.save()
    else:
        trip = Trip.objects.create(
            title=payload.title,
            slug=slug,
            destination=dest,
            category=cat,
            price=payload.price,
            original_price=payload.original_price,
            duration_days=payload.duration_days or 2,
            duration_nights=payload.duration_nights or 1,
            difficulty=payload.difficulty or "MODERATE",
            cover_image=payload.cover_image or "https://res.cloudinary.com/xvxaicfe/image/upload/f_auto,q_auto/v1790341325/spirit_adventures/shorts/dandeli_rafting_poster.jpg",
            hero_video_url=payload.hero_video_url if payload.hero_video_url is not None else "https://res.cloudinary.com/xvxaicfe/video/upload/f_auto,q_auto/v1790341176/spirit_adventures/shorts/dandeli_rafting.mp4",
            short_description=payload.short_description or f"Experience the wild beauty of {payload.title}.",
            full_description=payload.full_description or f"Join Spirit Adventures on this curated expedition to {payload.title}.",
            pickup_location=payload.pickup_location or "Designated Pickup Point",
            drop_location=payload.drop_location or "Designated Drop Point",
            altitude=payload.altitude or "Western Ghats / Himalayas",
            trek_distance=payload.trek_distance or "10 km trail",
            best_season=payload.best_season or "All Year",
            is_featured=payload.is_featured or False,
            is_bestseller=payload.is_bestseller or False,
            is_published=True,
            inclusions=payload.inclusions or ["Stay included", "Certified trek lead", "Meals as per itinerary"],
            exclusions=payload.exclusions or ["Personal expenses"],
            things_to_carry=payload.things_to_carry or ["Trekking shoes", "Water bottle"]
        )
    
    if payload.gallery_images is not None:
        raw = [(g.get("image_url") if isinstance(g, dict) else g) or "" for g in payload.gallery_images]
        urls = [u.strip() for u in raw if u.strip().startswith(("https://", "/images/"))][:40]
        trip.gallery_images.all().delete()
        TripImage.objects.bulk_create([
            TripImage(trip=trip, image_url=u[:500], caption=trip.title[:200], ordering=i)
            for i, u in enumerate(urls)
        ])

    # Update itinerary days if provided
    if payload.itinerary_days:
        trip.itinerary_days.all().delete()
        for idx, day in enumerate(payload.itinerary_days):
            TripItinerary.objects.create(
                trip=trip,
                day_number=day.get('day_number', idx + 1),
                title=day.get('title', f"Day {idx + 1}"),
                description=day.get('description', 'Exciting day of adventure.'),
                altitude=day.get('altitude', ''),
                distance=day.get('distance', ''),
                meals=day.get('meals', 'All Meals'),
                stay_type=day.get('stay_type', 'Camp / Homestay')
            )

    # bulk_create and queryset deletes above do not send model signals
    invalidate_public_cache()

    return {
        "success": True,
        "data": {
            "id": trip.id,
            "title": trip.title,
            "slug": trip.slug,
            "price": float(trip.price),
            "cover_image": trip.cover_image,
            "hero_video_url": trip.hero_video_url
        },
        "message": f"Package '{trip.title}' saved and seeded into database successfully"
    }

# ----------------- Owner: Cron Jobs Engine -----------------
@api.get("/owner/crons/", auth=owner_auth, response=ApiResponse, tags=["Owner Cron Engine"])
def get_owner_crons(request):
    """List all scheduled background cron jobs with live state and logs"""
    jobs_list = list(CRON_JOB_REGISTRY.values())
    return {
        "success": True,
        "data": {
            "jobs": jobs_list,
            "total_jobs": len(jobs_list),
            "active_count": sum(1 for j in jobs_list if j.get("active")),
            "engine_status": "OPERATIONAL"
        },
        "message": "Cron job registry retrieved successfully"
    }

@api.post("/owner/crons/trigger/", auth=owner_auth, response=ApiResponse, tags=["Owner Cron Engine"])
def trigger_owner_cron(request, payload: TriggerCronIn):
    """Manually trigger an automated background cron job on demand"""
    result = execute_cron_job(payload.job_id)
    if not result.get("success"):
        return {
            "success": False,
            "data": result,
            "message": result.get("error", "Cron execution failed")
        }
    return {
        "success": True,
        "data": result,
        "message": f"Cron job '{payload.job_id}' executed successfully"
    }

@api.post("/owner/crons/toggle/", auth=owner_auth, response=ApiResponse, tags=["Owner Cron Engine"])
def toggle_owner_cron(request, payload: ToggleCronIn):
    """Enable or pause an automated cron job"""
    if payload.job_id not in CRON_JOB_REGISTRY:
        return {
            "success": False,
            "data": None,
            "message": f"Job {payload.job_id} not found"
        }
    CRON_JOB_REGISTRY[payload.job_id]["active"] = payload.active
    status_str = "activated" if payload.active else "paused"
    return {
        "success": True,
        "data": CRON_JOB_REGISTRY[payload.job_id],
        "message": f"Cron job '{payload.job_id}' is now {status_str}"
    }

# ----------------- Owner: Rate Limiting Stats -----------------
@api.get("/owner/ratelimit-stats/", auth=owner_auth, response=ApiResponse, tags=["Owner Security"])
def get_ratelimit_stats(request):
    """Get active sliding-window rate limiting metrics and security status"""
    stats = limiter.get_stats()
    return {
        "success": True,
        "data": stats,
        "message": "Rate limiter metrics retrieved successfully"
    }




# ----------------- Owner media uploads + gallery manager: /api/v1/owner/... -----------------
from .media import router as owner_media_router  # noqa: E402

api.add_router("/owner", owner_media_router)

# ----------------- Owner team manager: /api/v1/owner/team/... -----------------
from .team import router as owner_team_router  # noqa: E402

api.add_router("/owner", owner_team_router)

# ----------------- Database carry-over between deploys + owner backup download -----------------
from .snapshot import public_router as snapshot_public_router, owner_router as snapshot_owner_router  # noqa: E402

api.add_router("/internal", snapshot_public_router)
api.add_router("/owner", snapshot_owner_router)

# ----------------- Owner Inbox (business mailbox over IMAP/SMTP): /api/v1/owner/mail/... -----------------
from .inbox import router as owner_inbox_router  # noqa: E402

api.add_router("/owner/mail", owner_inbox_router)


# ----------------- Built-in sales CRM: /api/v1/crm/... -----------------
from crm.accounts.api import router as crm_accounts_router  # noqa: E402
from crm.enquiries.api import router as crm_enquiries_router  # noqa: E402
from crm.targets.api import router as crm_targets_router  # noqa: E402

crm_router = Router(tags=["CRM"])
crm_router.add_router("", crm_accounts_router)
crm_router.add_router("", crm_enquiries_router)
crm_router.add_router("", crm_targets_router)
api.add_router("/crm", crm_router)

# ----------------- Owner events & offers: /api/v1/owner/promotions/... -----------------
from .promotions import router as owner_promotions_router  # noqa: E402

api.add_router("/owner", owner_promotions_router)


# ----------------- Landing page content: /api/v1/site/content/ + /api/v1/owner/site-content/ -----------------
from .sitecontent import public_router as site_public_router, router as owner_site_router  # noqa: E402

api.add_router("", site_public_router)
api.add_router("/owner", owner_site_router)

