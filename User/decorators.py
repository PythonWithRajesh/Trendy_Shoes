from functools import wraps
from urllib.parse import quote
from django.shortcuts import redirect
from django.contrib import messages
from django.http import JsonResponse
from User.models import User


def get_logged_in_user(request):
    """
    Returns the currently logged-in User object from the database (memoized per request),
    or None if the visitor is a guest (not logged in).
    """
    if hasattr(request, '_cached_logged_user'):
        return request._cached_logged_user

    user = None
    user_id = request.session.get('user_id')
    if user_id:
        user = User.objects.filter(id=user_id).first()

    # Also support Django built-in superuser/staff logins
    if not user:
        auth_user = getattr(request, 'user', None)
        if auth_user and getattr(auth_user, 'is_authenticated', False) and auth_user.email:
            user = User.objects.filter(email__iexact=auth_user.email).first()

    request._cached_logged_user = user
    return user


def is_api_request(request):
    """
    Returns True if the request is an API / AJAX call that expects JSON
    instead of an HTML page redirect.
    """
    path = request.path or ''
    accept = request.headers.get('Accept', '')
    content_type = request.content_type or ''
    return (
        '/api/' in path
        or '/wishlist/toggle/' in path
        or '/wishlist/remove/' in path
        or '/wishlist/clear/' in path
        or '/wishlist/sync/' in path
        or '/wishlist/move-to-cart/' in path
        or request.headers.get('x-requested-with') == 'XMLHttpRequest'
        or 'application/json' in content_type
        or 'application/json' in accept
    )


def login_required_custom(view_func):
    """
    Allows access only if the user is logged in.
    - For API calls: returns 401 JSON error.
    - For normal pages: redirects to login page with ?next= URL.
    """
    @wraps(view_func)
    def wrapper(request, *args, **kwargs):
        user = get_logged_in_user(request)
        if not user:
            if is_api_request(request):
                return JsonResponse(
                    {'status': 'error', 'login_required': True, 'message': 'Please sign in first.'},
                    status=401
                )
            messages.warning(request, 'Please sign in to access this page.')
            lang = getattr(request, 'LANGUAGE_CODE', 'en')
            full_path = request.get_full_path()
            return redirect(f'/{lang}/login/?next={quote(full_path)}')
        return view_func(request, *args, **kwargs)
    return wrapper


def seller_required(view_func):
    """
    Allows access only if the logged-in user has role 'seller' or 'admin'
    (verified directly from the database).
    """
    @wraps(view_func)
    def wrapper(request, *args, **kwargs):
        user = get_logged_in_user(request)
        is_django_admin = (
            getattr(request, 'user', None)
            and request.user.is_authenticated
            and (request.user.is_staff or request.user.is_superuser)
        )

        # 1. Not logged in at all
        if not user and not is_django_admin:
            if is_api_request(request):
                return JsonResponse(
                    {'status': 'error', 'message': 'Seller login required.'},
                    status=401
                )
            messages.warning(request, 'Please sign in as a boutique seller to access this portal.')
            lang = getattr(request, 'LANGUAGE_CODE', 'en')
            full_path = request.get_full_path()
            return redirect(f'/{lang}/login/?next={quote(full_path)}')

        # 2. Check role directly from database
        role = str(getattr(user, 'role', '')).lower() if user else 'admin'
        if role not in ('seller', 'admin') and not is_django_admin:
            if is_api_request(request):
                return JsonResponse(
                    {'status': 'error', 'message': 'Access denied. Seller account required.'},
                    status=403
                )
            messages.error(request, 'Access restricted. This section is only for boutique sellers.')
            return redirect('home')

        return view_func(request, *args, **kwargs)
    return wrapper


def admin_required(view_func):
    """
    Allows access only if the logged-in user is an Admin
    (verified directly from the database or Django superuser).
    """
    @wraps(view_func)
    def wrapper(request, *args, **kwargs):
        user = get_logged_in_user(request)
        is_django_admin = (
            getattr(request, 'user', None)
            and request.user.is_authenticated
            and (request.user.is_staff or request.user.is_superuser)
        )

        if not user and not is_django_admin:
            if is_api_request(request):
                return JsonResponse(
                    {'status': 'error', 'message': 'Admin login required.'},
                    status=401
                )
            messages.warning(request, 'Administrator authentication required.')
            lang = getattr(request, 'LANGUAGE_CODE', 'en')
            full_path = request.get_full_path()
            return redirect(f'/{lang}/login/?next={quote(full_path)}')

        role = str(getattr(user, 'role', '')).lower() if user else ''
        if role != 'admin' and not is_django_admin:
            if is_api_request(request):
                return JsonResponse(
                    {'status': 'error', 'message': 'Unauthorized. Admin access required.'},
                    status=403
                )
            messages.error(request, 'Unauthorized. Administrator credentials required.')
            return redirect('home')

        return view_func(request, *args, **kwargs)
    return wrapper
