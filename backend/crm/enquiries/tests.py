from datetime import date
import json

from django.test import Client, TestCase

from adventures.models import Destination, Enquiry as WebsiteEnquiry, Trip
from crm.accounts.models import CustomUser
from crm.enquiries.models import Enquiry
from crm.enquiries.services import allocate_unassigned_enquiries, create_lead_from_website


class CounsellorAllocationAndCrmApiTests(TestCase):
    def setUp(self):
        self.manager = CustomUser.objects.create_user(
            email="manager@spirit.test",
            password="Password123!",
            first_name="Owner",
            last_name="Manager",
            role="manager",
            is_staff=True,
            is_approved=True,
        )
        self.dest = Destination.objects.create(name="Hampi", slug="hampi", description="Hampi trips", cover_image="/img.jpg")
        self.trip = Trip.objects.create(
            title="Hampi Weekend Trek",
            slug="hampi-weekend-trek",
            destination=self.dest,
            short_description="Short",
            full_description="Full",
            price=8999,
            duration_days=3,
            duration_nights=2,
            cover_image="/img.jpg",
        )

    def _login(self, email: str, password: str = "Password123!") -> Client:
        client = Client()
        res = client.post(
            "/api/v1/auth/login/",
            data=json.dumps({"username": email, "password": password}),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 200)
        return client

    def test_auto_allocate_balances_evenly_across_counsellors(self):
        c1 = CustomUser.objects.create_user(
            email="c1@spirit.test", password="Password123!", first_name="Asha", role="counselor", is_approved=True
        )
        c2 = CustomUser.objects.create_user(
            email="c2@spirit.test", password="Password123!", first_name="Bala", role="counselor", is_approved=True
        )
        # Unapproved or inactive accounts must not receive leads
        CustomUser.objects.create_user(
            email="pending@spirit.test", password="Password123!", first_name="Pending", role="counselor", is_approved=False
        )
        CustomUser.objects.create_user(
            email="inactive@spirit.test", password="Password123!", first_name="Off", role="counselor", is_active=False, is_approved=True
        )

        for i in range(4):
            create_lead_from_website({
                "external_id": 100 + i,
                "name": f"Traveler {i}",
                "phone": f"984500000{i}",
                "trip_slug": self.trip.slug,
                "travelers_count": 2,
            })

        self.assertEqual(Enquiry.objects.filter(sales_person=c1).count(), 2)
        self.assertEqual(Enquiry.objects.filter(sales_person=c2).count(), 2)
        self.assertEqual(Enquiry.objects.filter(sales_person__isnull=True).count(), 0)

    def test_creating_counsellor_via_admin_api_auto_allocates_waiting_leads(self):
        # Leads arrive before any counsellor exists -> stay unassigned
        e1 = Enquiry.objects.create(name="Lead One", contact="9845000011", date_of_travel=date.today(), status="new")
        e2 = Enquiry.objects.create(name="Lead Two", contact="9845000012", date_of_travel=date.today(), status="contacted")
        self.assertIsNone(e1.sales_person)

        mgr_client = self._login("manager@spirit.test")
        res = mgr_client.post(
            "/api/v1/crm/users/",
            data=json.dumps({
                "email": "newcounsellor@example.com",
                "password": "Password123!",
                "first_name": "Kavya",
                "last_name": "Rao",
                "phone": "9900112233",
                "role": "counselor",
                "target_amount": 250000,
            }),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 201, res.content)
        created_user_id = res.json()["id"]

        e1.refresh_from_db()
        e2.refresh_from_db()
        self.assertEqual(e1.sales_person_id, created_user_id)
        self.assertEqual(e2.sales_person_id, created_user_id)
        self.assertEqual(res.json()["open_leads_count"], 2)

    def test_manual_enquiry_without_counsellor_auto_allocates_and_rbac_enforced(self):
        c1 = CustomUser.objects.create_user(
            email="rep1@spirit.test", password="Password123!", first_name="Rep", last_name="One", role="counselor", is_approved=True
        )
        c2 = CustomUser.objects.create_user(
            email="rep2@spirit.test", password="Password123!", first_name="Rep", last_name="Two", role="sales_person", is_approved=True
        )
        # Give c1 one existing open lead so algorithm picks c2 next
        Enquiry.objects.create(
            name="Existing", contact="9845000099", date_of_travel=date.today(), status="new", sales_person=c1
        )

        mgr_client = self._login("manager@spirit.test")
        res = mgr_client.post(
            "/api/v1/crm/enquiries/",
            data=json.dumps({
                "name": "=CMD|calc",
                "contact": "9845000088",
                "date_of_travel": date.today().isoformat(),
                "total_people": 2,
            }),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(res.json()["sales_person_id"], c2.id)

        # CSV export neutralizes spreadsheet formula injection
        csv_res = mgr_client.get("/api/v1/crm/enquiries/export-csv/")
        self.assertEqual(csv_res.status_code, 200)
        self.assertIn("'=CMD|calc", csv_res.content.decode())

        # Rep cannot manage users or trigger manager-only auto-allocate
        rep_client = self._login("rep1@spirit.test")
        self.assertIn(rep_client.get("/api/v1/crm/users/").status_code, (401, 403))
        self.assertIn(rep_client.post("/api/v1/crm/enquiries/auto-allocate/").status_code, (401, 403))
        rep_list = rep_client.get("/api/v1/crm/enquiries/").json()
        self.assertEqual(len(rep_list), 1)
        self.assertEqual(rep_list[0]["name"], "Existing")

    def test_post_save_signal_allocates_on_commit(self):
        e = Enquiry.objects.create(name="Waiting Lead", contact="9845000077", date_of_travel=date.today(), status="new")
        with self.captureOnCommitCallbacks(execute=True):
            c = CustomUser.objects.create_user(
                email="sig@spirit.test", password="Password123!", first_name="Signal", role="counselor", is_approved=True
            )
        e.refresh_from_db()
        self.assertEqual(e.sales_person_id, c.id)

        # Running allocate again is a no-op
        res = allocate_unassigned_enquiries()
        self.assertEqual(res["allocated"], 0)
