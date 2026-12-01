from django.test import TestCase
from django.contrib.auth.models import User
from rest_framework.test import APIClient
from rest_framework import status


class AccountValidationAndDeletionTests(TestCase):
    def setUp(self):
        self.client = APIClient(HTTP_X_FORWARDED_PROTO='https')
        self.user = User.objects.create_user(
            username='Alice', email='alice@example.com', password='StrongPassword123!'
        )

    def test_duplicate_case_insensitive_username_and_email_rejected(self):
        res_dup_user = self.client.post('/api/auth/register/', {
            'username': 'alice',
            'email': 'other@example.com',
            'password': 'StrongPassword123!',
        })
        self.assertEqual(res_dup_user.status_code, status.HTTP_400_BAD_REQUEST)

        res_dup_email = self.client.post('/api/auth/register/', {
            'username': 'Bob',
            'email': 'ALICE@example.com',
            'password': 'StrongPassword123!',
        })
        self.assertEqual(res_dup_email.status_code, status.HTTP_400_BAD_REQUEST)

        # Multiple accounts without an email remain valid (email is optional)
        res_blank_1 = self.client.post('/api/auth/register/', {
            'username': 'NoEmailOne',
            'email': '',
            'password': 'StrongPassword123!',
        })
        res_blank_2 = self.client.post('/api/auth/register/', {
            'username': 'NoEmailTwo',
            'email': '',
            'password': 'StrongPassword123!',
        })
        self.assertEqual(res_blank_1.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res_blank_2.status_code, status.HTTP_201_CREATED)

    def test_profile_patch_validates_nickname_and_avatar(self):
        self.client.force_authenticate(user=self.user)

        res_long_nick = self.client.patch('/api/auth/profile/', {
            'nickname': 'x' * 51,
        }, format='json')
        self.assertEqual(res_long_nick.status_code, status.HTTP_400_BAD_REQUEST)

        res_svg = self.client.patch('/api/auth/profile/', {
            'avatar': 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
        }, format='json')
        self.assertEqual(res_svg.status_code, status.HTTP_400_BAD_REQUEST)

        res_js = self.client.patch('/api/auth/profile/', {
            'avatar': 'javascript:alert(1)',
        }, format='json')
        self.assertEqual(res_js.status_code, status.HTTP_400_BAD_REQUEST)

        res_ok = self.client.patch('/api/auth/profile/', {
            'nickname': 'AliceGM',
            'avatar': 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
        }, format='json')
        self.assertEqual(res_ok.status_code, status.HTTP_200_OK)
        self.assertEqual(res_ok.data['nickname'], 'AliceGM')

    def test_deleted_account_hidden_from_search_and_public_profile(self):
        self.client.force_authenticate(user=self.user)
        res_del = self.client.delete('/api/auth/profile/')
        self.assertEqual(res_del.status_code, status.HTTP_200_OK)

        self.client.force_authenticate(user=None)
        res_search = self.client.get('/api/auth/search/?q=Alice')
        self.assertEqual(res_search.status_code, status.HTTP_200_OK)
        self.assertEqual(res_search.data, [])

        res_pub = self.client.get('/api/auth/players/Alice/')
        self.assertEqual(res_pub.status_code, status.HTTP_404_NOT_FOUND)

