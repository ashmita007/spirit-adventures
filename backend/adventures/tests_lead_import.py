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
        self.assertEqual(r.json()['data'], {'created': 2, 'skipped_existing': 2, 'invalid': 2, 'sent_to_crm': 2})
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

    def test_too_many_rows_rejected(self):
        self.client.force_login(self.staff)
        r = self.post({'leads': [{'full_name': 'A', 'phone': f'9{i:09d}'} for i in range(1001)]})
        self.assertEqual(r.status_code, 400)
        self.assertEqual(Enquiry.objects.count(), 0)
