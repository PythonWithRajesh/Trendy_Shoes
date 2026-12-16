from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ('seller', '0012_notification'),
    ]

    operations = [
        migrations.RenameField(
            model_name='order',
            old_name='cashfree_order_id',
            new_name='razorpay_order_id',
        ),
    ]
