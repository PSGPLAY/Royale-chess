import json
import re
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from accounts.models import Theme


class Command(BaseCommand):
    help = 'Synchronize theme metadata from frontend theme manifests.'

    def add_arguments(self, parser):
        parser.add_argument('--directory', type=Path, default=settings.BASE_DIR.parent / 'frontend' / 'public' / 'themes')
        parser.add_argument('--check', action='store_true', help='Validate manifests without changing the database.')

    def handle(self, *args, **options):
        directory = Path(options['directory'])
        if not directory.is_dir():
            raise CommandError(f'Theme directory not found: {directory}')
        themes = {}
        for path in sorted(directory.glob('*/theme.json')):
            try:
                data = json.loads(path.read_text(encoding='utf-8'))
                theme_id = data['theme_id']
                name = data['name']
                rarity = data['rarity']
                if (not isinstance(theme_id, str) or len(theme_id) > 50
                        or not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', theme_id) or theme_id in themes):
                    raise ValueError('invalid or duplicate theme_id')
                if not isinstance(name, str) or not name.strip() or len(name) > 100:
                    raise ValueError('name must contain 1–100 characters')
                if rarity not in Theme.Rarity.values:
                    raise ValueError('invalid rarity')
                for flag in ('is_starter', 'is_active'):
                    if not isinstance(data.get(flag), bool):
                        raise ValueError(f'{flag} must be a boolean')
                price = data.get('price')
                if price is not None and (type(price) is not int or price < 0):
                    raise ValueError('price must be a nonnegative integer or null')
                themes[theme_id] = {
                    'name': name, 'description': data.get('description', ''), 'rarity': rarity,
                    'is_starter': data['is_starter'], 'is_active': data['is_active'], 'price': price,
                }
            except (KeyError, ValueError, TypeError, OSError) as exc:
                raise CommandError(f'Invalid {path}: {exc}') from exc
        if 'classic-code' not in themes:
            raise CommandError('The classic-code manifest is required; no themes were changed.')
        if options['check']:
            self.stdout.write(f'Validated {len(themes)} theme manifests.')
            return
        with transaction.atomic():
            for theme_id, metadata in themes.items():
                Theme.objects.update_or_create(theme_id=theme_id, defaults=metadata)
            # Keep ownership records and historical match references intact.
            Theme.objects.exclude(theme_id__in=themes).update(is_active=False)
        self.stdout.write(self.style.SUCCESS(f'Synchronized {len(themes)} themes.'))
