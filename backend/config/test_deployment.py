from unittest.mock import patch

from django.db import DatabaseError
from django.test import TestCase, override_settings


class HealthCheckTests(TestCase):
    def test_health_checks_database(self):
        response = self.client.get('/health/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {'status': 'ok'})

    def test_health_reports_database_failure(self):
        with patch('config.urls.connection.cursor', side_effect=DatabaseError):
            response = self.client.get('/health/')
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json(), {'status': 'unavailable'})


@override_settings(CORS_ALLOW_ALL_ORIGINS=False)
class ProductionCorsTests(TestCase):
    def test_capacitor_login_preflight(self):
        for origin in ('https://localhost', 'capacitor://localhost'):
            with self.subTest(origin=origin):
                response = self.client.options(
                    '/api/auth/login/',
                    HTTP_ORIGIN=origin,
                    HTTP_ACCESS_CONTROL_REQUEST_METHOD='POST',
                    HTTP_ACCESS_CONTROL_REQUEST_HEADERS='content-type',
                    HTTP_X_FORWARDED_PROTO='https',
                )
                self.assertEqual(response['Access-Control-Allow-Origin'], origin)

    def test_vercel_registration_preflight(self):
        response = self.client.options(
            '/api/auth/register/',
            HTTP_ORIGIN='https://royale-chess.vercel.app',
            HTTP_ACCESS_CONTROL_REQUEST_METHOD='POST',
            HTTP_ACCESS_CONTROL_REQUEST_HEADERS='content-type,authorization',
            HTTP_X_FORWARDED_PROTO='https',
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response['Access-Control-Allow-Origin'], 'https://royale-chess.vercel.app')

    def test_unknown_origin_is_rejected(self):
        response = self.client.options(
            '/api/auth/register/',
            HTTP_ORIGIN='https://untrusted.example',
            HTTP_ACCESS_CONTROL_REQUEST_METHOD='POST',
            HTTP_X_FORWARDED_PROTO='https',
        )
        self.assertNotIn('Access-Control-Allow-Origin', response)
