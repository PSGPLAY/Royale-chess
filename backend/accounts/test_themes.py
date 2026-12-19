import json
from pathlib import Path
from tempfile import TemporaryDirectory

from django.contrib.auth.models import User
from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from .models import Theme, ThemeOwnership


class ThemeOwnershipTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='theme-player')
        self.client = APIClient(HTTP_X_FORWARDED_PROTO='https')
        self.client.force_authenticate(self.user)
        self.locked = Theme.objects.create(theme_id='gold', name='Gold', rarity='legendary', price=500)

    def test_starter_and_owned_themes_can_be_equipped(self):
        starter = self.client.patch('/api/auth/profile/', {'equipped_theme_id': 'roman'}, format='json')
        self.assertEqual(starter.status_code, 200)
        denied = self.client.patch('/api/auth/profile/', {'equipped_theme_id': 'gold'}, format='json')
        self.assertEqual(denied.status_code, 400)
        ThemeOwnership.objects.create(user=self.user, theme=self.locked)
        equipped = self.client.patch('/api/auth/profile/', {'equipped_theme_id': 'gold'}, format='json')
        self.assertEqual(equipped.status_code, 200)
        self.assertEqual(equipped.data['equipped_theme_id'], 'gold')

    def test_catalog_reports_ownership_and_hides_inactive_themes(self):
        catalog = self.client.get('/api/auth/themes/')
        items = {item['theme_id']: item for item in catalog.data}
        self.assertTrue(items['roman']['owned'])
        self.assertFalse(items['gold']['owned'])
        self.locked.is_active = False
        self.locked.save()
        self.assertNotIn('gold', {item['theme_id'] for item in self.client.get('/api/auth/themes/').data})

    def test_sync_preserves_ownership_and_deactivates_removed_themes(self):
        ThemeOwnership.objects.create(user=self.user, theme=self.locked)
        with TemporaryDirectory() as directory:
            for theme_id in ('classic-code', 'gold'):
                folder = Path(directory) / theme_id
                folder.mkdir()
                (folder / 'theme.json').write_text(json.dumps({
                    'theme_id': theme_id, 'name': theme_id, 'rarity': 'rare',
                    'is_starter': theme_id == 'classic-code', 'is_active': True,
                }), encoding='utf-8')
            call_command('sync_themes', directory=directory, verbosity=0)
        self.assertTrue(ThemeOwnership.objects.filter(user=self.user, theme=self.locked).exists())
        self.assertFalse(Theme.objects.get(pk='roman').is_active)
