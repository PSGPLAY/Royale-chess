from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('accounts', '0004_alter_playerprofile_avatar')]
    operations = [migrations.AddField(
        model_name='playerprofile', name='equipped_theme_id',
        field=models.CharField(default='classic-code', max_length=50),
    )]
