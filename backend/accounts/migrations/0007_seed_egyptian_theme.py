from django.db import migrations


def seed_egyptian_theme(apps, schema_editor):
    Theme = apps.get_model('accounts', 'Theme')
    Theme.objects.using(schema_editor.connection.alias).get_or_create(
        theme_id='egyptian',
        defaults={
            'name': 'Egyptian Theme',
            'description': 'Ancient Egyptian-inspired board and chess pieces.',
            'rarity': 'epic',
            'is_starter': True,
            'is_active': True,
            'price': 500,
        },
    )


class Migration(migrations.Migration):

    dependencies = [
        ('accounts', '0006_theme_themeownership'),
    ]

    operations = [
        migrations.RunPython(seed_egyptian_theme, migrations.RunPython.noop),
    ]
