import ipaddress
import logging
import os
import sys
import threading
from django.core.cache import cache
from django.core.management import call_command
from django.db import connection
from django.utils.deprecation import MiddlewareMixin
from seller.models import Shop, Shoe

logger = logging.getLogger(__name__)

_DB_INIT_LOCK = threading.Lock()
_DB_READY = False


def _is_ip_host(host):
    """Return True for raw IPv4/IPv6 hostnames so LAN/local IPs skip DB lookups."""
    if not host:
        return True
    try:
        ipaddress.ip_address(host.strip('[]'))
        return True
    except ValueError:
        return False


class EnsureDatabaseReadyMiddleware(MiddlewareMixin):
    """Ensure schema migrations and catalog seed exist on ephemeral hosts (e.g. Render)."""
    def process_request(self, request):
        global _DB_READY
        if _DB_READY or 'test' in sys.argv:
            _DB_READY = True
            return
        with _DB_INIT_LOCK:
            if _DB_READY:
                return
            try:
                tables = set(connection.introspection.table_names())
                required = {'django_session', 'User_user', 'seller_shop', 'seller_shoe'}
                if not required.issubset(tables):
                    call_command('migrate', '--noinput', verbosity=0)
                if not Shoe.objects.exists():
                    call_command('seed_catalog', verbosity=0)
                    call_command('seed_saas_data', verbosity=0)
                if os.environ.get('ADMIN_PASSWORD'):
                    from User.models import User as CustomUser
                    admin_email = (os.environ.get('ADMIN_EMAIL', '') or 'admin@listedshoes.com').strip().lower()
                    if not CustomUser.objects.filter(role__iexact='admin', email__iexact=admin_email).exists():
                        call_command('ensure_admin', verbosity=0)
                _DB_READY = True
            except Exception as exc:
                logger.warning(f"Database auto-init warning: {exc}")


class ShopSubdomainMiddleware(MiddlewareMixin):
    """
    Multi-tenant subdomain and custom domain resolution middleware.
    Resolves:
    - {subdomain}.listedshoes.com
    - {subdomain}.localhost:8000
    - custom boutique domains (e.g. sneakershop.com)
    Uses cache to prevent per-request DB queries under concurrent load.
    """
    def process_request(self, request):
        request.tenant_shop = None
        path = request.path or ''
        if path.startswith('/static/') or path.startswith('/media/'):
            return

        host = request.get_host().split(':')[0].lower()
        render_host = os.environ.get('RENDER_EXTERNAL_HOSTNAME', '').split(':')[0].strip().lower()
        if (
            host in ('localhost', '127.0.0.1', 'testserver', 'listedshoes.com', 'www.listedshoes.com')
            or (render_host and host == render_host)
            or host.endswith('.onrender.com')
            or _is_ip_host(host)
        ):
            return

        cache_key = f'tenant_shop_v1:{host}'
        cached = cache.get(cache_key)
        if cached is not None:
            request.tenant_shop = cached or None
            return

        parts = host.split('.')
        reserved = {'www', 'admin', 'api', 'app', 'static', 'media', 'mail', 'staging'}
        subdomain = None
        if host.endswith('localhost') and len(parts) >= 2:
            cand = parts[0]
            if cand != 'localhost' and cand not in reserved:
                subdomain = cand
        elif len(parts) >= 3:
            cand = parts[0]
            if cand not in reserved:
                subdomain = cand

        shop = None
        try:
            if subdomain:
                shop = Shop.objects.filter(subdomain=subdomain, status='Active').first()

            if not shop:
                shop = Shop.objects.filter(custom_domain=host, status='Active').first()
        except Exception as exc:
            logger.warning(f"Tenant lookup skipped safely for host {host}: {exc}")
            return

        cache.set(cache_key, shop or False, 300)
        if shop:
            request.tenant_shop = shop
