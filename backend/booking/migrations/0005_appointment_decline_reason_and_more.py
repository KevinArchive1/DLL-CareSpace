from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("booking", "0004_alter_notification_kind"),
    ]

    operations = [
        migrations.AddField(
            model_name="appointment",
            name="decline_reason",
            field=models.CharField(blank=True, max_length=120),
        ),
        migrations.AddField(
            model_name="appointment",
            name="decline_note",
            field=models.TextField(blank=True),
        ),
    ]
