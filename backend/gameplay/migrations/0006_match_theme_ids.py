from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('gameplay', '0005_match_seat_access_tokens')]
    operations = [
        migrations.AddField(model_name='match', name='white_theme_id', field=models.CharField(default='classic-code', max_length=50)),
        migrations.AddField(model_name='match', name='black_theme_id', field=models.CharField(default='classic-code', max_length=50)),
    ]
