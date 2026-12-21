import os
from django.contrib.auth.hashers import make_password
from django.contrib.auth.models import User as AuthUser
from django.core.management.base import BaseCommand
from django.db import transaction
from User.models import User


class Command(BaseCommand):
    help = 'Create or sync the platform admin account from ADMIN_USERNAME/ADMIN_EMAIL/ADMIN_PASSWORD env vars.'

    def handle(self, *args, **options):
        admin_username = (os.environ.get('ADMIN_USERNAME', '') or 'Admin').strip()
        admin_email = (os.environ.get('ADMIN_EMAIL', '') or 'admin@listedshoes.com').strip().lower()
        admin_phone = (os.environ.get('ADMIN_PHONE', '') or '9000000001').strip()
        admin_password = os.environ.get('ADMIN_PASSWORD', '')

        if not admin_password:
            self.stdout.write(self.style.WARNING(
                'ensure_admin skipped: ADMIN_PASSWORD environment variable is not set.'
            ))
            return

        with transaction.atomic():
            # 1. Sync custom User model (powers /en/login/ and /en/custom-admin/)
            custom_user = (
                User.objects.filter(email__iexact=admin_email).first()
                or User.objects.filter(role__iexact='admin').first()
                or User.objects.filter(name__iexact=admin_username).first()
            )
            if custom_user:
                custom_user.name = admin_username
                custom_user.email = admin_email
                custom_user.role = 'admin'
                custom_user.password = make_password(admin_password)
                if not custom_user.phone and admin_phone and not User.objects.filter(phone=admin_phone).exclude(id=custom_user.id).exists():
                    custom_user.phone = admin_phone
                custom_user.save()
                custom_action = 'updated'
            else:
                phone_val = admin_phone if (admin_phone and not User.objects.filter(phone=admin_phone).exists()) else ''
                custom_user = User.objects.create(
                    name=admin_username,
                    email=admin_email,
                    phone=phone_val,
                    password=make_password(admin_password),
                    role='admin',
                )
                custom_action = 'created'

            # 2. Sync Django built-in AuthUser (powers /admin/)
            auth_user = (
                AuthUser.objects.filter(email__iexact=admin_email).first()
                or AuthUser.objects.filter(username__iexact=admin_username).first()
            )
            if auth_user:
                auth_user.username = admin_username
                auth_user.email = admin_email
                auth_user.is_staff = True
                auth_user.is_superuser = True
                auth_user.set_password(admin_password)
                auth_user.save()
                auth_action = 'updated'
            else:
                AuthUser.objects.create_superuser(
                    username=admin_username,
                    email=admin_email,
                    password=admin_password,
                )
                auth_action = 'created'

        self.stdout.write(self.style.SUCCESS(
            f'ensure_admin OK: custom admin {custom_action} ({admin_username} / {admin_email}), '
            f'Django superuser {auth_action}.'
        ))
