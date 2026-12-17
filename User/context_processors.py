from types import SimpleNamespace
from django.core.cache import cache
from .models import User


def invalidate_nav_user_cache(user_id):
    """Clear cached navbar user metadata after avatar or profile updates."""
    if user_id:
        cache.delete(f'nav_user_ctx_v1:{user_id}')


def nav_user_context(request):
    """Provide the logged-in custom User and resolved avatar URL to all templates (cached cleanly)."""
    user_id = request.session.get('user_id') if hasattr(request, 'session') else None
    if not user_id:
        return {'nav_user': None, 'user_avatar_url': ''}

    cache_key = f'nav_user_ctx_v1:{user_id}'
    cached = cache.get(cache_key)
    if cached is not None:
        if not cached:
            return {'nav_user': None, 'user_avatar_url': ''}
        return {
            'nav_user': SimpleNamespace(**cached['user']),
            'user_avatar_url': cached['avatar_url'],
        }

    try:
        nav_user = (
            User.objects.filter(id=user_id)
            .only('id', 'name', 'email', 'role', 'profile')
            .first()
        )
    except Exception:
        return {'nav_user': None, 'user_avatar_url': ''}
    avatar_url = ''
    if nav_user and nav_user.profile and nav_user.profile.name:
        try:
            if nav_user.profile.storage.exists(nav_user.profile.name):
                avatar_url = nav_user.profile.url
        except Exception:
            avatar_url = nav_user.profile.url

    if nav_user:
        cache.set(cache_key, {
            'user': {
                'id': nav_user.id,
                'name': nav_user.name,
                'email': nav_user.email,
                'role': nav_user.role,
            },
            'avatar_url': avatar_url,
        }, 120)
    else:
        cache.set(cache_key, False, 30)

    return {
        'nav_user': nav_user,
        'user_avatar_url': avatar_url,
    }
