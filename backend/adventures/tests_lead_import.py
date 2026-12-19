import json
from unittest import mock

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase

from adventures.models import Destination, Enquiry, Trip
from crm.enquiries.models import Enquiry as CrmEnquiry


class LeadImportTests(TestCase):
    url = '/api/v1/owner/leads/import/'

    def setUp(self):
        cache.clear()
        self.staff = get_user_model().objects.create_user('o@example.com', 'pw-123456', is_staff=True)
        dest = Destination.objects.create(name='Karnataka', slug='karnataka')
        self.trip = Trip.objects.create(destination=dest, title='3D 2N GOKARNA & DANDELI', slug='3d-2n-gokarna-dandeli',
                                        short_description='x', full_description='x', price=4999,
                                        cover_image='https://example.com/c.jpg')

    def post(self, body):
        return self.client.post(self.url, json.dumps(body), content_type='application/json')

    def test_owner_only(self):
        r = self.post({'leads': [{'full_name': 'A', 'phone': '9000000001'}]})
        self.assertIn(r.status_code, (401, 403))
        self.assertEqual(Enquiry.objects.count(), 0)

    @mock.patch('adventures.crm.push_enquiry', return_value=True)
    @mock.patch('adventures.signals.send_lead_alert')
    def test_imports_new_leads_skips_existing_and_sends_no_alerts(self, alert, push):
        Enquiry.objects.create(full_name='Already here', phone='+91 90000 00001')
        alert.reset_mock()
        push.reset_mock()
        self.client.force_login(self.staff)
        r = self.post({'leads': [
            {'full_name': 'Same person', 'phone': '9000000001'},
            {'full_name': 'Keerthana', 'phone': '8309924560', 'trip_title': '3D 2N GOKARNA & DANDELI',
             'status': 'follow_up', 'travelers_count': 3},
            {'full_name': 'Keerthana again', 'phone': '+918309924560'},
            {'full_name': '', 'phone': '9000000002'},
            {'full_name': 'Bad phone', 'phone': '123'},
            {'full_name': 'Odd status', 'phone': '9000000003', 'status': 'BOOKED', 'priority': 'urgent'},
        ]})
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['data'], {'created': 2, 'skipped_existing': 2, 'invalid': 2, 'sent_to_crm': 2,
                                                 'dates_restored': 0})
        k = Enquiry.objects.get(phone='8309924560')
        self.assertEqual((k.trip, k.status, k.travelers_count), (self.trip, 'FOLLOW_UP', 3))
        odd = Enquiry.objects.get(phone='9000000003')
        self.assertEqual((odd.status, odd.priority), ('NEW', 'MEDIUM'))
        alert.assert_not_called()
        self.assertEqual(push.call_count, 2)

    @mock.patch('adventures.signals.send_lead_alert')
    def test_crm_copy_keeps_progress_and_backup_is_marked(self, alert):
        self.client.force_login(self.staff)
        with mock.patch('db_autobackup.mark_changed') as mark:
            r = self.post({'leads': [
                {'full_name': 'Booked', 'phone': '9000000011', 'status': 'CONVERTED'},
                {'full_name': 'Dropped', 'phone': '9000000012', 'status': 'CLOSED'},
                {'full_name': 'Fresh', 'phone': '9000000013'},
            ]})
        self.assertEqual(r.json()['data']['sent_to_crm'], 3, r.content)
        mark.assert_called_once_with(Enquiry)
        crm = {e.name: e.status for e in CrmEnquiry.objects.all()}
        self.assertEqual(crm, {'Booked': 'booked', 'Dropped': 'lost', 'Fresh': 'new'})
        alert.assert_not_called()

    @mock.patch('adventures.signals.send_lead_alert')
    def test_original_dates_are_kept_and_earlier_imports_redated(self, alert):
        self.client.force_login(self.staff)
        self.post({'leads': [{'full_name': 'Already imported', 'phone': '9000000021'}]})
        r = self.post({'leads': [
            {'full_name': 'Already imported', 'phone': '9000000021', 'created_at': '2026-11-20T10:15:00+05:30'},
            {'full_name': 'New one', 'phone': '9000000022', 'created_at': '2026-11-25T18:40:00+05:30'},
            {'full_name': 'No date', 'phone': '9000000023'},
            {'full_name': 'Future', 'phone': '9000000024', 'created_at': '2099-01-01T00:00:00+05:30'},
            {'full_name': 'Year one', 'phone': '9000000025', 'created_at': '0001-01-01T00:00:00'},
            {'full_name': 'Repeat later', 'phone': '9000000026', 'created_at': '2026-12-01T09:00:00+05:30'},
            {'full_name': 'First contact', 'phone': '9000000026', 'created_at': '2026-11-02T09:00:00+05:30'},
        ]})
        self.assertEqual(r.json()['data']['dates_restored'], 3, r.content)
        first = Enquiry.objects.get(phone='9000000026')
        self.assertEqual((first.full_name, first.created_at.date().isoformat()), ('First contact', '2026-11-02'))
        self.assertGreater(Enquiry.objects.get(phone='9000000025').created_at.year, 2025)
        when = lambda phone: Enquiry.objects.get(phone=phone).created_at.isoformat()
        self.assertEqual(when('9000000021'), '2026-11-20T04:45:00+00:00')
        self.assertEqual(when('9000000022'), '2026-11-25T13:10:00+00:00')
        self.assertEqual(CrmEnquiry.objects.get(name='New one').created_at.isoformat(), '2026-11-25T13:10:00+00:00')
        self.assertEqual(CrmEnquiry.objects.get(name='Already imported').created_at.isoformat(), '2026-11-20T04:45:00+00:00')
        self.assertGreater(Enquiry.objects.get(phone='9000000024').created_at.year, 2025)
        self.assertLess(Enquiry.objects.get(phone='9000000024').created_at.year, 2099)

    @mock.patch('adventures.signals.send_lead_alert')
    def test_overview_marks_restored_leads_and_shows_india_time(self, alert):
        Enquiry.objects.create(full_name='Website lead', phone='9000000031')
        self.client.force_login(self.staff)
        self.post({'leads': [{'full_name': 'Restored', 'phone': '9000000032',
                              'created_at': '2026-12-11T13:49:00+05:30'}]})
        rows = {e['full_name']: e for e in self.client.get('/api/v1/owner/enquiries/?page_size=50').json()['data']['items']}
        self.assertTrue(rows['Restored']['restored'])
        self.assertFalse(rows['Website lead']['restored'])
        self.assertEqual(rows['Restored']['created_iso'], '2026-12-11T13:49:00+05:30')
        self.assertEqual(rows['Restored']['created_at'], 'Dec 11, 2026 - 01:49 PM')

    def test_too_many_rows_rejected(self):
        self.client.force_login(self.staff)
        r = self.post({'leads': [{'full_name': 'A', 'phone': f'9{i:09d}'} for i in range(1001)]})
        self.assertEqual(r.status_code, 400)
        self.assertEqual(Enquiry.objects.count(), 0)
