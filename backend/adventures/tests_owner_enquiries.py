from unittest import mock

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase

from adventures.models import Destination, Enquiry, Trip


@mock.patch('adventures.signals.send_lead_alert')
@mock.patch('adventures.crm.push_enquiry', return_value=True)
class OwnerEnquiryListTests(TestCase):
    url = '/api/v1/owner/enquiries/'

    def setUp(self):
        cache.clear()
        self.staff = get_user_model().objects.create_user('o@example.com', 'pw-123456', is_staff=True)
        self.dandeli = Destination.objects.create(name='Dandeli', slug='dandeli')
        self.coorg = Destination.objects.create(name='Coorg', slug='coorg')
        self.rafting = self._trip(self.dandeli, 'Dandeli Rafting', 4000)
        self.coffee = self._trip(self.coorg, 'Coorg Coffee Trail', 6000)

    def _trip(self, dest, title, price):
        return Trip.objects.create(destination=dest, title=title, slug=title.lower().replace(' ', '-'),
                                   short_description='x', full_description='x', price=price,
                                   cover_image='https://example.com/c.jpg')

    def _lead(self, name, phone, **kw):
        return Enquiry.objects.create(full_name=name, phone=phone, **kw)

    def test_owner_only(self, *_):
        self.assertIn(self.client.get(self.url).status_code, (401, 403))
        self.assertIn(self.client.get(self.url + 'export/').status_code, (401, 403))
        self.assertIn(self.client.get('/api/v1/owner/analytics/destinations/').status_code, (401, 403))

    def test_pages_are_cut_in_the_database_newest_first(self, *_):
        for i in range(23):
            self._lead(f'Lead {i:02d}', f'90000000{i:02d}')
        self.client.force_login(self.staff)

        first = self.client.get(self.url, {'page': 1, 'page_size': 10}).json()['data']
        self.assertEqual(len(first['items']), 10)
        self.assertEqual(first['items'][0]['full_name'], 'Lead 22')
        self.assertEqual(first['pagination']['total'], 23)
        self.assertEqual(first['pagination']['total_pages'], 3)

        last = self.client.get(self.url, {'page': 3, 'page_size': 10}).json()['data']
        self.assertEqual([e['full_name'] for e in last['items']], ['Lead 02', 'Lead 01', 'Lead 00'])

        beyond = self.client.get(self.url, {'page': 99, 'page_size': 10}).json()['data']
        self.assertEqual(beyond['pagination']['page'], 3)

    def test_search_and_filters(self, *_):
        self._lead('Asha Shaik', '9398799519', trip=self.rafting, status='NEW', priority='HIGH')
        self._lead('Arun', '9100387714', trip=self.coffee, status='CONVERTED', departure_city='Mysuru')
        self._lead('Bhargavi', '6304638380', status='CONTACTED', email='bhargavi@example.com')
        self.client.force_login(self.staff)

        def names(**params):
            items = self.client.get(self.url, params).json()['data']['items']
            return sorted(e['full_name'] for e in items)

        self.assertEqual(names(q='asha'), ['Asha Shaik'])
        self.assertEqual(names(q='9100'), ['Arun'])
        self.assertEqual(names(q='mysuru'), ['Arun'])
        self.assertEqual(names(q='bhargavi@'), ['Bhargavi'])
        self.assertEqual(names(q='coffee'), ['Arun'])
        self.assertEqual(names(status='CONVERTED'), ['Arun'])
        self.assertEqual(names(priority='HIGH'), ['Asha Shaik'])
        self.assertEqual(names(destination='Dandeli'), ['Asha Shaik'])
        self.assertEqual(names(destination='Dandeli', status='CONVERTED'), [])

    def test_overview_counts_without_shipping_every_lead(self, *_):
        self._lead('New one', '9000000001', status='NEW')
        self._lead('Talking', '9000000002', status='FOLLOW_UP')
        self._lead('Paid', '9000000003', status='CONVERTED', trip=self.coffee, travelers_count=2)
        self.client.force_login(self.staff)

        data = self.client.get('/api/v1/owner/overview/').json()['data']
        self.assertNotIn('enquiries', data)
        m = data['metrics']
        self.assertEqual((m['total_leads'], m['new_leads'], m['in_pipeline'], m['converted_leads']), (3, 1, 1, 1))
        self.assertEqual(m['est_revenue'], 12000)

    def test_export_csv_respects_filters(self, *_):
        self._lead('Asha Shaik', '9398799519', trip=self.rafting, travelers_count=3)
        self._lead('Arun', '9100387714', trip=self.coffee, status='CONVERTED')
        self.client.force_login(self.staff)

        r = self.client.get(self.url + 'export/', {'destination': 'Dandeli'})
        self.assertEqual(r.status_code, 200)
        self.assertIn('text/csv', r['Content-Type'])
        lines = r.content.decode().strip().splitlines()
        self.assertTrue(lines[0].startswith('ID,Name,Phone,Email,Trip,Travelers,Price,TotalValue,Status'))
        self.assertEqual(len(lines), 2)
        self.assertIn('Asha Shaik', lines[1])
        self.assertIn(',3,4000.0,12000.0,NEW,', lines[1])

    def test_destination_analytics(self, *_):
        self._lead('A', '9000000001', trip=self.rafting)
        self._lead('B', '9000000002', trip=self.rafting, status='CONVERTED', travelers_count=2)
        self._lead('C', '9000000003', trip=self.coffee)
        self.client.force_login(self.staff)

        items = self.client.get('/api/v1/owner/analytics/destinations/').json()['data']['items']
        dandeli = items[0]
        self.assertEqual(dandeli['name'], 'Dandeli')
        self.assertEqual((dandeli['leads'], dandeli['converted'], dandeli['win_rate']), (2, 1, 50))
        self.assertEqual(dandeli['booked_value'], 8000)
        self.assertEqual(items[1]['name'], 'Coorg')
        self.assertEqual(items[1]['booked_value'], 0)

    def test_status_update_saves_notes_and_rejects_unknown_stage(self, *_):
        lead = self._lead('Asha', '9398799519')
        self.client.force_login(self.staff)
        url = f'/api/v1/owner/enquiries/{lead.id}/status/'

        ok = self.client.post(url, {'status': 'CONTACTED', 'admin_notes': 'Call after 6pm'},
                              content_type='application/json')
        self.assertEqual(ok.status_code, 200)
        lead.refresh_from_db()
        self.assertEqual((lead.status, lead.admin_notes), ('CONTACTED', 'Call after 6pm'))

        bad = self.client.post(url, {'status': 'WHATEVER'}, content_type='application/json')
        self.assertEqual(bad.status_code, 400)
        lead.refresh_from_db()
        self.assertEqual(lead.status, 'CONTACTED')

    def test_export_neutralises_spreadsheet_formulas(self, *_):
        self._lead('=HYPERLINK("http://evil","x")', '+91 90000 00001', departure_city='@SUM(A1)')
        self.client.force_login(self.staff)

        row = self.client.get(self.url + 'export/').content.decode().strip().splitlines()[1]
        self.assertIn("'=HYPERLINK", row)
        self.assertIn("'@SUM(A1)", row)
        self.assertIn(',+91 90000 00001,', row)
