import secrets

from django.db import migrations, models

import orders.models


def fill_access_tokens(apps, schema_editor):
    Order = apps.get_model("orders", "Order")
    for order in Order.objects.filter(access_token__isnull=True).only("pk"):
        order.access_token = secrets.token_urlsafe(32)
        order.save(update_fields=["access_token"])


class Migration(migrations.Migration):
    """Add a unique token per order. Done in three steps because a callable
    default on AddField is evaluated once, which would duplicate the value
    across existing rows."""

    dependencies = [
        ("orders", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="order",
            name="access_token",
            field=models.CharField(editable=False, max_length=64, null=True),
        ),
        migrations.RunPython(fill_access_tokens, migrations.RunPython.noop),
        migrations.AlterField(
            model_name="order",
            name="access_token",
            field=models.CharField(
                default=orders.models.generate_access_token, editable=False, max_length=64, unique=True
            ),
        ),
    ]
