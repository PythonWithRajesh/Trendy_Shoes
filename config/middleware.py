import ipaddress
from django.core.cache import cache
from django.utils.deprecation import MiddlewareMixin
from seller.models import Shop


def _is_ip_host(host):
    """Return True for raw IPv4/IPv6 hostnames so LAN/local IPs skip DB lookups."""
    if not host:
        return True
    try:
        ipaddress.ip_address(host.strip('[]'))
        return True
    except ValueError:
        return False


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
        if host in ('localhost', '127.0.0.1', 'testserver', 'listedshoes.com', 'www.listedshoes.com') or _is_ip_host(host):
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
        if subdomain:
            shop = Shop.objects.filter(subdomain=subdomain, status='Active').first()

        if not shop:
            shop = Shop.objects.filter(custom_domain=host, status='Active').first()

        cache.set(cache_key, shop or False, 300)
        if shop:
            request.tenant_shop = shop
