from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from unittest import skipUnless
from unittest.mock import patch

from django.contrib.auth.models import User
from django.db import close_old_connections, connection
from django.test import TestCase, TransactionTestCase, override_settings
from rest_framework.test import APIClient


@override_settings(DEBUG=False)
class MatchmakingQueueTests(TestCase):
    def test_same_account_does_not_match_itself(self):
        user = User.objects.create_user(username='same-player')
        client = APIClient(HTTP_X_FORWARDED_PROTO='https')
        client.force_authenticate(user=user)
        first = client.post('/api/matches/matchmake/', {'mode': 'ranked_royale'})
        second = client.post('/api/matches/matchmake/', {'mode': 'ranked_royale'})
        self.assertEqual(first.data['status'], 'waiting')
        self.assertEqual(second.data['status'], 'waiting')
        self.assertNotEqual(first.data['match']['id'], second.data['match']['id'])

    def test_different_guests_pair_only_in_same_mode(self):
        client = APIClient(HTTP_X_FORWARDED_PROTO='https')
        first = client.post('/api/matches/matchmake/', {'mode': 'ranked_royale', 'guest_name': 'Guest_A'})
        other_mode = client.post('/api/matches/matchmake/', {'mode': 'unranked_royale', 'guest_name': 'Guest_B'})
        with patch('gameplay.views.get_channel_layer', return_value=None):
            joined = client.post('/api/matches/matchmake/', {'mode': 'ranked_royale', 'guest_name': 'Guest_C'})
        self.assertEqual(other_mode.data['status'], 'waiting')
        self.assertEqual(joined.data['status'], 'connected')
        self.assertEqual(first.data['match']['id'], joined.data['match']['id'])

    def test_legacy_royale_name_shares_ranked_queue(self):
        client = APIClient(HTTP_X_FORWARDED_PROTO='https')
        first = client.post('/api/matches/matchmake/', {'mode': 'royale', 'guest_name': 'Guest_A'})
        with patch('gameplay.views.get_channel_layer', return_value=None):
            joined = client.post('/api/matches/matchmake/', {'mode': 'ranked_royale', 'guest_name': 'Guest_B'})
        self.assertEqual(joined.data['status'], 'connected')
        self.assertEqual(first.data['match']['id'], joined.data['match']['id'])


@skipUnless(connection.vendor == 'postgresql', 'Requires PostgreSQL advisory locks')
class ConcurrentQueueTests(TransactionTestCase):
    @override_settings(DEBUG=False)
    def test_simultaneous_first_joins_pair(self):
        barrier = Barrier(2)

        def join(name):
            close_old_connections()
            try:
                client = APIClient(HTTP_X_FORWARDED_PROTO='https')
                barrier.wait(timeout=10)
                response = client.post('/api/matches/matchmake/', {'mode': 'ranked_royale', 'guest_name': name})
                return response.data['status'], response.data['match']['id']
            finally:
                close_old_connections()

        with patch('gameplay.views.get_channel_layer', return_value=None):
            with ThreadPoolExecutor(max_workers=2) as pool:
                results = list(pool.map(join, ['Guest_A', 'Guest_B']))
        self.assertEqual({status for status, _ in results}, {'waiting', 'connected'})
        self.assertEqual(results[0][1], results[1][1])
