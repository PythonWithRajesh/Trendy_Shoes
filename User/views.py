import os
import random
import time
import logging
import re
import uuid
from django.conf import settings
from django.http import JsonResponse
from django.shortcuts import render, redirect
from django.contrib import messages
from django.contrib.auth.hashers import make_password, check_password
from django.core.validators import validate_email
from django.core.exceptions import ValidationError
from django.db import IntegrityError, DatabaseError, transaction
from django.core.cache import cache
from django.views.decorators.http import require_http_methods
from .models import User
from .decorators import get_logged_in_user, login_required_custom
from .context_processors import invalidate_nav_user_cache
from admin_site.emails import send_password_reset_otp_email

logger = logging.getLogger(__name__)

_LOGIN_FAIL_LIMIT = 8
_LOGIN_COOLDOWN_SECONDS = 60
_OTP_MAX_ATTEMPTS = 5


def _get_client_ip(request):
    xff = request.META.get('HTTP_X_FORWARDED_FOR', '')
    if xff:
        return xff.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR', '0.0.0.0')


def _login_throttle_key(request, identifier):
    clean_id = re.sub(r'\s+', '', (identifier or '').lower())[:80]
    return f"login_fail_v1:{_get_client_ip(request)}:{clean_id}"


def _is_login_throttled(request, identifier):
    return (cache.get(_login_throttle_key(request, identifier)) or 0) >= _LOGIN_FAIL_LIMIT


def _record_login_failure(request, identifier):
    key = _login_throttle_key(request, identifier)
    count = (cache.get(key) or 0) + 1
    cache.set(key, count, _LOGIN_COOLDOWN_SECONDS)
    return count


def _clear_login_failures(request, identifier):
    cache.delete(_login_throttle_key(request, identifier))


def _merge_guest_cart_and_wishlist(user, sess_key):
    """Safely merge any guest CartItem / WishlistItem rows into the logged-in user inside a transaction."""
    if not user or not sess_key:
        return
    try:
        from seller.models import CartItem, WishlistItem
        with transaction.atomic():
            guest_cart = list(CartItem.objects.filter(session_key=sess_key, user__isnull=True))
            for gc in guest_cart:
                existing = CartItem.objects.filter(user=user, shoe=gc.shoe, size=gc.size).first()
                if existing:
                    existing.quantity = min(5, max(existing.quantity, gc.quantity))
                    existing.save(update_fields=['quantity', 'updated_at'])
                    gc.delete()
                else:
                    gc.user = user
                    gc.session_key = ''
                    gc.quantity = min(5, max(1, gc.quantity))
                    gc.save(update_fields=['user', 'session_key', 'quantity', 'updated_at'])

            guest_wl = list(WishlistItem.objects.filter(session_key=sess_key, user__isnull=True))
            for gw in guest_wl:
                if not WishlistItem.objects.filter(user=user, shoe=gw.shoe).exists():
                    gw.user = user
                    gw.session_key = ''
                    gw.save(update_fields=['user', 'session_key'])
                else:
                    gw.delete()
    except Exception as merge_err:
        logger.warning(f'Could not merge guest items for user {user.id}: {merge_err}')

_ALLOWED_AVATAR_EXTS = {'.jpg', '.jpeg', '.png', '.webp', '.gif'}
_MAX_AVATAR_BYTES = 5 * 1024 * 1024


def _delete_old_profile_file(storage, file_name):
    """Safely delete an old avatar file from storage without raising if missing."""
    if not file_name:
        return
    try:
        if storage.exists(file_name):
            storage.delete(file_name)
    except Exception as cleanup_err:
        logger.warning(f'Could not delete old profile photo {file_name}: {cleanup_err}')


def _validate_and_save_profile_photo(user, uploaded_file):
    """Validate an uploaded image via Pillow and save it to user.profile with a cache-busting filename."""
    if not uploaded_file:
        raise ValueError('No image file was uploaded.')
    if uploaded_file.size > _MAX_AVATAR_BYTES:
        raise ValueError('Profile photo must be 5 MB or smaller.')

    _, ext = os.path.splitext(getattr(uploaded_file, 'name', '') or '')
    ext = ext.lower()
    if ext not in _ALLOWED_AVATAR_EXTS:
        raise ValueError('Please upload a JPG, PNG, WEBP, or GIF image.')

    try:
        from PIL import Image
        img = Image.open(uploaded_file)
        img.verify()
        uploaded_file.seek(0)
    except Exception:
        raise ValueError('The selected file is not a valid image.')

    old_name = user.profile.name if user.profile else ''
    storage = user.profile.storage
    uploaded_file.name = f'avatar_{user.id}_{uuid.uuid4().hex[:8]}{ext}'
    user.profile = uploaded_file
    user.save(update_fields=['profile'])

    if old_name and old_name != user.profile.name:
        _delete_old_profile_file(storage, old_name)

    return user.profile.url


@require_http_methods(['POST', 'DELETE'])
@login_required_custom
def user_avatar_api(request):
    """Upload or remove the logged-in user's profile avatar photo via AJAX."""
    user = get_logged_in_user(request)
    if not user:
        return JsonResponse({'status': 'error', 'login_required': True, 'message': 'Authentication required.'}, status=401)

    action = (request.POST.get('action') or '').strip().lower()
    if request.method == 'DELETE' or action == 'remove':
        old_name = user.profile.name if user.profile else ''
        storage = user.profile.storage
        user.profile = ''
        user.save(update_fields=['profile'])
        _delete_old_profile_file(storage, old_name)
        request.session['user_avatar'] = ''
        invalidate_nav_user_cache(user.id)
        return JsonResponse({
            'status': 'success',
            'avatarUrl': '',
            'message': 'Profile photo removed.'
        })

    uploaded_file = request.FILES.get('profile_image') or request.FILES.get('avatar')
    if not uploaded_file:
        return JsonResponse({'status': 'error', 'message': 'Please select an image file.'}, status=400)

    try:
        avatar_url = _validate_and_save_profile_photo(user, uploaded_file)
        request.session['user_avatar'] = avatar_url
        invalidate_nav_user_cache(user.id)
        return JsonResponse({
            'status': 'success',
            'avatarUrl': avatar_url,
            'message': 'Profile photo updated!'
        })
    except ValueError as val_err:
        return JsonResponse({'status': 'error', 'message': str(val_err)}, status=400)
    except Exception as err:
        logger.error(f'Error saving avatar for user {user.id}: {err}')
        return JsonResponse({'status': 'error', 'message': 'Could not save profile photo.'}, status=500)


def _dispatch_registration_otp(request, email, name, otp_code, is_resend=False):
    """
    Send registration OTP via HTTPS Email API / SMTP and attach clean UI feedback.
    Returns (sent_ok: bool, dev_otp: str | None). Never exposes dev_otp on Render.
    """
    from admin_site.emails import send_registration_otp_email, has_real_email_provider

    domain = request.get_host() or '127.0.0.1:8000'
    allow_dev_otp = bool(settings.DEBUG) and not getattr(settings, 'IS_RENDER', False)
    real_provider = has_real_email_provider()

    try:
        sent = send_registration_otp_email(email, name, otp_code, domain=domain)
    except Exception as mail_err:
        logger.error(f'Failed to send registration OTP email to {email}: {mail_err}')
        sent = False

    if not real_provider:
        if allow_dev_otp:
            messages.info(
                request,
                f'SMTP/API email is not configured in .env yet (console mode). Use Development OTP: {otp_code}.'
            )
            return True, otp_code
        logger.error(
            'Registration OTP aborted on Render/Prod: no email provider configured. '
            'Set BREVO_API_KEY, RESEND_API_KEY, SENDGRID_API_KEY, or EMAIL_WEBHOOK_URL in Render Environment Variables.'
        )
        messages.error(
            request,
            'Email verification service is temporarily unavailable. Please try again shortly.'
        )
        return False, None

    if sent:
        messages.success(
            request,
            f'A {"fresh " if is_resend else ""}6-digit verification code has been sent to {email}.'
        )
        return True, None

    if allow_dev_otp:
        messages.warning(
            request,
            f'Email delivery failed (verify Gmail App Password or API key in .env). Development OTP: {otp_code}.'
        )
        return True, otp_code

    logger.error(
        f'Registration OTP delivery failed for {email}. '
        'If hosted on Render Free Tier, ensure an HTTPS provider (BREVO_API_KEY or EMAIL_WEBHOOK_URL) is configured.'
    )
    messages.error(
        request,
        'Could not send the verification email to your inbox right now. Please try again in a moment.'
    )
    return False, None


def register_view(request):
    """
    Handle User Registration with 2-step Email OTP verification & subscription plan support.
    Step 1: Collect registration details, validate, generate 6-digit OTP, send branded verification email.
    Step 2: Collect & verify OTP. On success, create User, optional Shop, auto-login and redirect.
    """
    next_url = request.POST.get('next') or request.GET.get('next') or ''
    selected_plan = (request.POST.get('plan') or request.GET.get('plan') or 'free').strip().lower()
    if selected_plan not in ('free', 'premium', 'seller_shopping', 'seller_pro'):
        selected_plan = 'free'

    # If user is already authenticated, redirect
    if request.session.get('user_id'):
        if next_url and next_url.startswith('/') and not next_url.startswith('//'):
            return redirect(next_url)
        user_role = str(request.session.get('role', 'buyer')).lower()
        if user_role == 'admin':
            return redirect('custom_admin')
        elif user_role == 'seller':
            return redirect('seller_dashboard')
        return redirect('home')

    # Allow switching back to edit details via GET
    if request.method == 'GET':
        step = request.GET.get('step')
        if step == 'verify' and request.session.get('reg_pending'):
            email = request.session['reg_pending'].get('email', '')
            return render(request, 'register.html', {
                'step': 'verify',
                'email': email,
                'next': next_url,
                'selected_plan': selected_plan,
                'dev_otp': request.session.get('reg_dev_otp') if (settings.DEBUG and not getattr(settings, 'IS_RENDER', False)) else None,
            })
        elif step == 'form' or request.GET.get('reset') == '1':
            form_data = request.session.get('reg_pending', {})
            return render(request, 'register.html', {
                'step': 'form',
                'form_data': form_data,
                'next': next_url,
                'selected_plan': selected_plan
            })
        return render(request, 'register.html', {'step': 'form', 'next': next_url, 'selected_plan': selected_plan})

    if request.method == 'POST':
        action = request.POST.get('action', '').strip()

        # Action 1: Resend OTP
        if action == 'resend_otp':
            reg_pending = request.session.get('reg_pending')
            if not reg_pending or not reg_pending.get('email'):
                messages.error(request, 'Registration session expired. Please fill in your details again.')
                return render(request, 'register.html', {'step': 'form', 'next': next_url, 'selected_plan': selected_plan})

            email = reg_pending['email']
            name = reg_pending.get('name', 'Footwear Collector')
            otp_code = f"{random.randint(100000, 999999)}"
            request.session['reg_otp'] = otp_code
            request.session['reg_otp_time'] = int(time.time())
            request.session['reg_otp_attempts'] = 0

            sent_ok, dev_otp = _dispatch_registration_otp(request, email, name, otp_code, is_resend=True)
            if not sent_ok:
                request.session.pop('reg_dev_otp', None)
                return render(request, 'register.html', {
                    'step': 'verify',
                    'email': email,
                    'next': next_url,
                    'selected_plan': selected_plan,
                    'dev_otp': None,
                })
            if dev_otp:
                request.session['reg_dev_otp'] = dev_otp
            else:
                request.session.pop('reg_dev_otp', None)
            return render(request, 'register.html', {
                'step': 'verify',
                'email': email,
                'next': next_url,
                'selected_plan': selected_plan,
                'dev_otp': dev_otp,
            })

        # Action 2: Verify OTP and Create Account
        elif action == 'verify_otp' or ('otp' in request.POST and not request.POST.get('password')):
            entered_otp = request.POST.get('otp', '').strip()
            reg_pending = request.session.get('reg_pending')
            sess_otp = request.session.get('reg_otp')
            sess_time = request.session.get('reg_otp_time', 0)

            if not reg_pending or not sess_otp:
                messages.error(request, 'Registration session expired. Please enter your details again.')
                return render(request, 'register.html', {'step': 'form', 'next': next_url, 'selected_plan': selected_plan})

            email = reg_pending.get('email', '')

            # Check expiration (15 minutes)
            if time.time() - sess_time > 900:
                messages.error(request, 'Verification code has expired. Please request a new code.')
                return render(request, 'register.html', {
                    'step': 'verify',
                    'email': email,
                    'next': next_url,
                    'selected_plan': selected_plan
                })

            if entered_otp != str(sess_otp).strip():
                attempts = int(request.session.get('reg_otp_attempts', 0)) + 1
                request.session['reg_otp_attempts'] = attempts
                if attempts >= _OTP_MAX_ATTEMPTS:
                    request.session.pop('reg_otp', None)
                    messages.error(request, 'Too many incorrect codes. Please click Resend Code for a fresh OTP.')
                    return render(request, 'register.html', {
                        'step': 'verify',
                        'email': email,
                        'next': next_url,
                        'selected_plan': selected_plan,
                    })
                messages.error(request, 'Invalid verification code. Please check your email and try again.')
                return render(request, 'register.html', {
                    'step': 'verify',
                    'email': email,
                    'next': next_url,
                    'selected_plan': selected_plan,
                    'dev_otp': request.session.get('reg_dev_otp') if (settings.DEBUG and not getattr(settings, 'IS_RENDER', False)) else None,
                })

            # Check if email or phone was registered concurrently
            if User.objects.filter(email__iexact=email).exists():
                request.session.pop('reg_pending', None)
                request.session.pop('reg_otp', None)
                request.session.pop('reg_otp_time', None)
                messages.error(request, 'Email already registered! Please sign in.')
                return redirect('login')

            # Create User and optional Boutique Shop atomically
            plan = reg_pending.get('plan', 'free')
            try:
                with transaction.atomic():
                    new_user = User.objects.create(
                        name=reg_pending.get('name', ''),
                        email=email.lower(),
                        phone=reg_pending.get('phone', ''),
                        address=reg_pending.get('address', ''),
                        password=reg_pending.get('password', ''),
                        role=reg_pending.get('role', 'buyer'),
                    )
                    if new_user.role == 'seller' or plan in ('premium', 'seller_shopping', 'seller_pro'):
                        from seller.models import Shop
                        shop_name = reg_pending.get('shop_name') or (f"{new_user.name}'s Boutique" if new_user.name else "My ListedShoes Boutique")
                        Shop.objects.get_or_create(
                            owner=new_user,
                            defaults={
                                'name': shop_name,
                                'location': new_user.address or 'Mumbai, India',
                                'contact_email': new_user.email,
                                'contact_phone': new_user.phone,
                                'subscription_plan': plan,
                            }
                        )
            except IntegrityError as ie:
                logger.error(f'IntegrityError creating user {email}: {ie}')
                messages.error(request, 'An account with this email or phone number already exists. Please sign in.')
                return redirect('login')
            except DatabaseError as dbe:
                logger.error(f'DatabaseError creating user {email}: {dbe}')
                messages.error(request, 'Database is busy right now. Please try submitting again.')
                return render(request, 'register.html', {
                    'step': 'verify',
                    'email': email,
                    'next': next_url,
                    'selected_plan': selected_plan
                })
            except Exception as e:
                logger.error(f'Unexpected error creating user {email}: {e}')
                messages.error(request, 'An unexpected error occurred while setting up your account. Please try again.')
                return render(request, 'register.html', {
                    'step': 'verify',
                    'email': email,
                    'next': next_url,
                    'selected_plan': selected_plan
                })

            # Clear temporary session data
            request.session.pop('reg_pending', None)
            request.session.pop('reg_otp', None)
            request.session.pop('reg_otp_time', None)
            request.session.pop('reg_otp_attempts', None)
            request.session.pop('reg_dev_otp', None)

            sess_key = request.session.session_key
            _merge_guest_cart_and_wishlist(new_user, sess_key)
            try:
                request.session.cycle_key()
            except Exception:
                pass

            # Auto log-in authenticated user
            request.session['user_id'] = new_user.id
            request.session['user_name'] = new_user.name
            request.session['user_email'] = new_user.email
            request.session['role'] = new_user.role
            invalidate_nav_user_cache(new_user.id)

            messages.success(request, f'Welcome to Tready Shoes, {new_user.name}! Your account has been verified and created successfully.')

            if next_url and next_url.startswith('/') and not next_url.startswith('//'):
                return redirect(next_url)
            if new_user.role == 'seller':
                return redirect('seller_dashboard')
            return redirect('home')

        # Action 3: Initial form submission -> Validate & Send OTP
        else:
            name = request.POST.get('name', '').strip()
            email = request.POST.get('email', '').strip().lower()
            phone = request.POST.get('phone', '').strip()
            address = request.POST.get('address', '').strip()
            shop_name = request.POST.get('shop_name', '').strip()
            password = request.POST.get('password', '')
            confirm_password = request.POST.get('confirm_password', '')

            role = request.POST.get('role', 'buyer').strip().lower()
            if selected_plan in ('seller_shopping', 'seller_pro') and role == 'buyer':
                role = 'seller'
            # Security: Public registration only allows 'buyer' or 'seller' (never 'admin')
            if role not in ['buyer', 'seller']:
                role = 'buyer'

            form_data = {
                'name': name,
                'email': email,
                'phone': phone,
                'address': address,
                'shop_name': shop_name,
                'role': role,
            }

            # 1. Validation: check required fields
            if not name or not email or not phone or not password:
                messages.error(request, 'Please fill out all required fields.')
                return render(request, 'register.html', {
                    'step': 'form',
                    'form_data': form_data,
                    'next': next_url,
                    'selected_plan': selected_plan
                })

            # 2. Validation: Full Name (Letters and spaces only, min 2 chars)
            if not re.match(r"^[A-Za-z\s]{2,60}$", name):
                messages.error(request, 'Full Name must contain only letters and spaces (no numbers or symbols).')
                return render(request, 'register.html', {
                    'step': 'form',
                    'form_data': form_data,
                    'next': next_url,
                    'selected_plan': selected_plan
                })

            # 3. Validation: Email Address format
            try:
                validate_email(email)
            except ValidationError:
                messages.error(request, 'Please enter a valid email address (e.g. name@domain.com).')
                return render(request, 'register.html', {
                    'step': 'form',
                    'form_data': form_data,
                    'next': next_url,
                    'selected_plan': selected_plan
                })

            # 4. Validation: Mobile Number (Digits only and exactly 10 digits)
            clean_phone = re.sub(r'[^0-9]', '', phone)
            if len(clean_phone) != 10 or not re.match(r"^[0-9]{10}$", phone):
                messages.error(request, 'Mobile Number must be exactly 10 digits (numbers only).')
                return render(request, 'register.html', {
                    'step': 'form',
                    'form_data': form_data,
                    'next': next_url,
                    'selected_plan': selected_plan
                })

            # 5. Validation: password length & match
            if len(password) < 6:
                messages.error(request, 'Password must be at least 6 characters long.')
                return render(request, 'register.html', {
                    'step': 'form',
                    'form_data': form_data,
                    'next': next_url,
                    'selected_plan': selected_plan
                })

            if password != confirm_password:
                messages.error(request, 'Passwords do not match!')
                return render(request, 'register.html', {
                    'step': 'form',
                    'form_data': form_data,
                    'next': next_url,
                    'selected_plan': selected_plan
                })

            # 3. Check if email already exists
            if User.objects.filter(email__iexact=email).exists():
                messages.error(request, 'Email already registered! Please sign in.')
                return render(request, 'register.html', {
                    'step': 'form',
                    'form_data': form_data,
                    'next': next_url,
                    'selected_plan': selected_plan
                })

            # 4. Check if phone already exists
            if phone and User.objects.filter(phone=phone).exists():
                messages.error(request, 'Phone number already registered!')
                return render(request, 'register.html', {
                    'step': 'form',
                    'form_data': form_data,
                    'next': next_url,
                    'selected_plan': selected_plan
                })

            # 5. All validations passed: Generate 6-digit OTP
            otp_code = f"{random.randint(100000, 999999)}"

            # Store pending registration in session (password securely hashed)
            request.session['reg_pending'] = {
                'name': name,
                'email': email,
                'phone': phone,
                'address': address,
                'shop_name': shop_name,
                'role': role,
                'plan': selected_plan,
                'password': make_password(password),
            }
            request.session['reg_otp'] = otp_code
            request.session['reg_otp_time'] = int(time.time())

            # Send OTP email with fallback awareness
            sent_ok, dev_otp = _dispatch_registration_otp(request, email, name, otp_code, is_resend=False)
            if not sent_ok:
                request.session.pop('reg_pending', None)
                request.session.pop('reg_otp', None)
                request.session.pop('reg_otp_time', None)
                request.session.pop('reg_dev_otp', None)
                return render(request, 'register.html', {
                    'step': 'form',
                    'form_data': form_data,
                    'next': next_url,
                    'selected_plan': selected_plan,
                })
            if dev_otp:
                request.session['reg_dev_otp'] = dev_otp
            else:
                request.session.pop('reg_dev_otp', None)
            return render(request, 'register.html', {
                'step': 'verify',
                'email': email,
                'next': next_url,
                'selected_plan': selected_plan,
                'dev_otp': dev_otp,
            })


def login_view(request):
    """Handle User Login cleanly across concurrent requests with email/phone/name lookup and safe AuthUser sync."""
    next_url = request.POST.get('next') or request.GET.get('next') or ''

    if request.session.get('user_id'):
        uid = request.session.get('user_id')
        db_user = User.objects.filter(id=uid).first()
        if db_user:
            user_role = str(db_user.role or 'buyer').lower()
            request.session['role'] = user_role
            if next_url and next_url.startswith('/') and not next_url.startswith('//'):
                is_admin_path = any(p in next_url for p in ('custom-admin', 'admin-portal', '/admin/'))
                if is_admin_path and user_role != 'admin':
                    request.session.flush()
                    messages.warning(request, 'Please sign in with administrator credentials to access Admin.')
                else:
                    return redirect(next_url)
            else:
                if user_role == 'admin':
                    return redirect('custom_admin')
                elif user_role == 'seller':
                    return redirect('seller_dashboard')
                return redirect('home')
        else:
            # Stale session for a deleted or missing User row: flush cleanly instead of trapping user
            request.session.flush()

    if request.method == 'POST':
        identifier = request.POST.get('email', '').strip()
        password = request.POST.get('password', '')
        remember_me = request.POST.get('remember_me')

        if _is_login_throttled(request, identifier):
            messages.error(request, 'Too many failed sign-in attempts. Please wait 60 seconds and try again.')
            return render(request, 'login.html', {'next': next_url})

        # 1. Look up candidate custom User accounts (by email, phone with/without +91/0, or full name)
        candidates = []
        seen_ids = set()
        if identifier:
            norm_identifier = re.sub(r'\s+', ' ', identifier).strip()
            # (a) Registered email (case-insensitive)
            for u in User.objects.filter(email__iexact=norm_identifier)[:5]:
                if u.id not in seen_ids:
                    candidates.append(u)
                    seen_ids.add(u.id)
            # (b) Registered phone number (supports 10-digit, +91..., 0..., spaces/hyphens)
            clean_phone = re.sub(r'[^0-9]', '', identifier)
            phone_10 = ''
            if len(clean_phone) == 10:
                phone_10 = clean_phone
            elif len(clean_phone) == 12 and clean_phone.startswith('91'):
                phone_10 = clean_phone[2:]
            elif len(clean_phone) == 11 and clean_phone.startswith('0'):
                phone_10 = clean_phone[1:]
            if phone_10:
                for u in User.objects.filter(phone=phone_10)[:5]:
                    if u.id not in seen_ids:
                        candidates.append(u)
                        seen_ids.add(u.id)
                for u in User.objects.filter(phone__endswith=phone_10)[:5]:
                    if u.id not in seen_ids:
                        candidates.append(u)
                        seen_ids.add(u.id)
            # (c) Registered full name (case-insensitive, collapsed spaces)
            for u in User.objects.filter(name__iexact=norm_identifier)[:10]:
                if u.id not in seen_ids:
                    candidates.append(u)
                    seen_ids.add(u.id)

        matched_user = None
        for cand in candidates:
            if check_password(password, cand.password):
                matched_user = cand
                break
            elif password and password == cand.password:
                try:
                    cand.password = make_password(password)
                    cand.save(update_fields=['password'])
                except Exception as save_err:
                    logger.warning(f'Could not auto-upgrade password hash for user {cand.id}: {save_err}')
                matched_user = cand
                break

        if matched_user:
            _clear_login_failures(request, identifier)
            sess_key = request.session.session_key
            _merge_guest_cart_and_wishlist(matched_user, sess_key)

            try:
                request.session.cycle_key()
            except Exception:
                pass

            request.session['user_id'] = matched_user.id
            request.session['user_name'] = matched_user.name
            request.session['user_email'] = matched_user.email
            request.session['user_avatar'] = matched_user.profile.url if (matched_user.profile and matched_user.profile.name) else ''
            user_role = str(getattr(matched_user, 'role', 'buyer') or 'buyer').lower()
            request.session['role'] = user_role
            invalidate_nav_user_cache(matched_user.id)

            if remember_me:
                request.session.set_expiry(2592000)  # 30 days
            else:
                request.session.set_expiry(0)  # browser close

            storage = messages.get_messages(request)
            for _ in storage:
                pass
            storage.used = True

            # If user is admin, authenticate with Django auth backend for /admin/ access
            if user_role == 'admin':
                try:
                    from django.contrib.auth.models import User as AuthUser
                    from django.contrib.auth import login as auth_login
                    auth_user = AuthUser.objects.filter(email__iexact=matched_user.email).first()
                    if not auth_user:
                        uname = matched_user.email.split('@')[0] if '@' in matched_user.email else matched_user.name
                        if AuthUser.objects.filter(username=uname).exists():
                            uname = f'{uname}_{matched_user.id}'
                        auth_user = AuthUser.objects.create(
                            username=uname,
                            email=matched_user.email,
                            is_staff=True,
                            is_superuser=True
                        )
                        auth_user.set_password(password)
                        auth_user.save()
                    else:
                        auth_user.is_staff = True
                        auth_user.is_superuser = True
                        auth_user.save()
                    auth_user.backend = 'django.contrib.auth.backends.ModelBackend'
                    auth_login(request, auth_user)
                    # Re-apply custom User session keys cleanly after auth_login
                    request.session['user_id'] = matched_user.id
                    request.session['user_name'] = matched_user.name
                    request.session['user_email'] = matched_user.email
                    request.session['role'] = user_role
                except Exception as admin_auth_err:
                    logger.warning(f'Could not synchronize admin AuthUser session: {admin_auth_err}')
                if next_url and next_url.startswith('/') and not next_url.startswith('//'):
                    return redirect(next_url)
                return redirect('custom_admin')

            if next_url and next_url.startswith('/') and not next_url.startswith('//'):
                return redirect(next_url)

            if user_role == 'seller':
                return redirect('seller_dashboard')
            return redirect('home')

        # 2. Also check Django's built-in AuthUser (e.g. created via createsuperuser)
        from django.contrib.auth import authenticate, login as auth_login
        from django.contrib.auth.models import User as AuthUser

        auth_user = authenticate(request, username=identifier, password=password)
        if not auth_user:
            matched_auth = AuthUser.objects.filter(email__iexact=identifier).first() if '@' in identifier else AuthUser.objects.filter(username__iexact=identifier).first()
            if matched_auth:
                auth_user = authenticate(request, username=matched_auth.username, password=password)

        if auth_user:
            _clear_login_failures(request, identifier)
            is_admin = auth_user.is_staff or auth_user.is_superuser
            user_role = 'admin' if is_admin else 'buyer'
            auth_email = (auth_user.email or f'{auth_user.username}@listedshoes.local').strip().lower()
            auth_name = auth_user.get_full_name() or auth_user.username

            # Sync with custom User table so session['user_id'] NEVER collides with AuthUser.id
            synced_user = User.objects.filter(email__iexact=auth_email).first()
            if not synced_user:
                synced_user = User.objects.create(
                    name=auth_name[:100],
                    email=auth_email,
                    password=make_password(password),
                    role=user_role,
                )
            elif is_admin and synced_user.role != 'admin':
                synced_user.role = 'admin'
                synced_user.save(update_fields=['role'])

            sess_key = request.session.session_key
            _merge_guest_cart_and_wishlist(synced_user, sess_key)
            auth_login(request, auth_user)
            request.session['user_id'] = synced_user.id
            request.session['user_name'] = synced_user.name
            request.session['user_email'] = synced_user.email
            request.session['user_avatar'] = synced_user.profile.url if (synced_user.profile and synced_user.profile.name) else ''
            request.session['role'] = synced_user.role
            invalidate_nav_user_cache(synced_user.id)

            if remember_me:
                request.session.set_expiry(2592000)
            else:
                request.session.set_expiry(0)

            storage = messages.get_messages(request)
            for _ in storage:
                pass
            storage.used = True
            if is_admin:
                return redirect('custom_admin')

            if next_url and next_url.startswith('/') and not next_url.startswith('//'):
                return redirect(next_url)

            if synced_user.role == 'seller':
                return redirect('seller_dashboard')
            return redirect('home')

        # Authentication failed -> record attempt for throttle
        _record_login_failure(request, identifier)
        has_account = bool(candidates) or AuthUser.objects.filter(email__iexact=identifier).exists() or AuthUser.objects.filter(username__iexact=identifier).exists()
        if has_account:
            messages.error(request, 'Incorrect password. Please try again.')
        else:
            messages.error(request, 'User with this email or username does not exist.')

    return render(request, 'login.html', {'next': next_url})


def logout_view(request):
    """Log out the user by clearing the session and any unread queued messages."""
    from django.contrib.auth import logout as auth_logout
    # Consume any unread messages (e.g. 'Welcome back...') so they don't stack on login page
    storage = messages.get_messages(request)
    for _ in storage:
        pass
    storage.used = True

    from seller.models import CartItem
    s_key = getattr(request.session, 'session_key', '')
    if s_key:
        CartItem.objects.filter(session_key=s_key, user__isnull=True).delete()

    auth_logout(request)
    request.session.flush()
    messages.success(request, 'You have been logged out successfully.')
    resp = redirect('login')
    resp.set_cookie('clear_client_cart', 'true', max_age=5, path='/')
    return resp


def _clear_reset_session(session):
    """Clear all password reset OTP session keys."""
    for key in (
        'reset_otp',
        'reset_email',
        'reset_otp_time',
        'reset_otp_verified',
        'reset_otp_attempts',
    ):
        session.pop(key, None)


def forgot_password_view(request):
    """
    Handle 3-step OTP password reset:
    Step 1 ('email'): User enters email -> sends 6-digit OTP email.
    Step 2 ('verify'): User confirms 6-digit OTP (with attempt limit & resend).
    Step 3 ('new_password'): User creates or generates new password & saves.
    """
    step = request.GET.get('step') or request.POST.get('step') or 'email'
    email = (request.POST.get('email') or request.session.get('reset_email') or '').strip()

    if request.method == 'POST':
        action = (request.POST.get('action') or step or '').strip()

        if action in ('send_otp', 'resend_otp'):
            if action == 'resend_otp':
                email = (request.session.get('reset_email') or email or '').strip().lower()
            else:
                email = request.POST.get('email', '').strip().lower()

            if not email:
                messages.error(request, 'Please enter your registered email address.')
                return render(request, 'forgot-password.html', {'step': 'email', 'email': ''})

            if not re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$', email):
                messages.error(request, 'Please enter a valid registered email address (e.g. name@gmail.com).')
                return render(request, 'forgot-password.html', {'step': 'email', 'email': email})

            user = User.objects.filter(email__iexact=email).first()
            auth_user = None
            if not user:
                from django.contrib.auth.models import User as AuthUser
                auth_user = AuthUser.objects.filter(email__iexact=email).first()

            if user or auth_user:
                recipient_user = user or auth_user
                if not hasattr(recipient_user, 'name'):
                    recipient_user.name = getattr(recipient_user, 'first_name', '') or getattr(recipient_user, 'username', 'Collector')

                otp_code = f"{random.randint(100000, 999999)}"
                request.session['reset_otp'] = otp_code
                request.session['reset_email'] = email
                request.session['reset_otp_time'] = int(time.time())
                request.session['reset_otp_verified'] = False
                request.session['reset_otp_attempts'] = 0

                from admin_site.emails import has_real_email_provider
                allow_dev_otp = bool(settings.DEBUG) and not getattr(settings, 'IS_RENDER', False)
                real_provider = has_real_email_provider()
                try:
                    sent = send_password_reset_otp_email(recipient_user, otp_code) if real_provider else False
                except Exception as mail_err:
                    logger.error(f'Failed to send password reset email to {email}: {mail_err}')
                    sent = False

                if sent:
                    prefix = 'A fresh ' if action == 'resend_otp' else 'A '
                    messages.success(request, f'{prefix}6-digit verification code has been sent to {email}.')
                elif allow_dev_otp:
                    messages.info(request, f'Development OTP: {otp_code} (email delivery failed or unconfigured).')
                else:
                    _clear_reset_session(request.session)
                    logger.error(
                        f'Password reset OTP delivery failed for {email}. '
                        'Set BREVO_API_KEY, RESEND_API_KEY, SENDGRID_API_KEY, or EMAIL_WEBHOOK_URL in Render Environment.'
                    )
                    messages.error(
                        request,
                        'Could not send the password reset email right now. Please try again shortly.'
                    )
                    return render(request, 'forgot-password.html', {
                        'step': 'email',
                        'email': email,
                    })

                return render(request, 'forgot-password.html', {
                    'step': 'verify',
                    'email': email,
                })

            messages.error(request, 'No registered user found with this email address.')
            return render(request, 'forgot-password.html', {'step': 'email', 'email': email})

        elif action == 'verify_otp':
            entered_otp = re.sub(r'\D', '', request.POST.get('otp', '').strip())
            sess_otp = request.session.get('reset_otp')
            sess_email = request.session.get('reset_email')
            sess_time = request.session.get('reset_otp_time', 0)
            attempts = int(request.session.get('reset_otp_attempts', 0) or 0)

            if not sess_otp or not sess_email:
                messages.error(request, 'Session expired. Please request a new verification code.')
                return render(request, 'forgot-password.html', {'step': 'email', 'email': ''})

            if time.time() - sess_time > 900:  # 15 minutes
                _clear_reset_session(request.session)
                messages.error(request, 'Verification code has expired. Please request a new code.')
                return render(request, 'forgot-password.html', {'step': 'email', 'email': sess_email})

            if attempts >= 5:
                messages.error(request, 'Too many incorrect OTP attempts. Please click Resend Code for a fresh OTP.')
                return render(request, 'forgot-password.html', {'step': 'verify', 'email': sess_email})

            if len(entered_otp) != 6 or entered_otp != str(sess_otp).strip():
                attempts += 1
                request.session['reset_otp_attempts'] = attempts
                remaining = max(0, 5 - attempts)
                messages.error(
                    request,
                    f'Invalid verification code. Please check your email and try again ({remaining} attempt(s) left).'
                )
                return render(request, 'forgot-password.html', {'step': 'verify', 'email': sess_email})

            # OTP verified! Advance to Step 3 (New Password)
            request.session['reset_otp_verified'] = True
            request.session['reset_otp_attempts'] = 0
            messages.success(request, 'OTP confirmed! Now enter or generate your new password.')
            return render(request, 'forgot-password.html', {
                'step': 'new_password',
                'email': sess_email,
            })

        elif action == 'save_password':
            sess_otp = request.session.get('reset_otp')
            sess_email = request.session.get('reset_email')
            sess_time = request.session.get('reset_otp_time', 0)
            is_verified = bool(request.session.get('reset_otp_verified'))

            if not sess_otp or not sess_email or not is_verified:
                messages.error(request, 'Please verify your 6-digit OTP first before setting a new password.')
                return render(
                    request,
                    'forgot-password.html',
                    {'step': 'verify' if (sess_otp and sess_email) else 'email', 'email': sess_email or ''},
                )

            if time.time() - sess_time > 1200:  # 20 minutes total window
                _clear_reset_session(request.session)
                messages.error(request, 'Reset session expired. Please request a new verification code.')
                return render(request, 'forgot-password.html', {'step': 'email', 'email': sess_email})

            new_password = request.POST.get('new_password', '')
            confirm_password = request.POST.get('confirm_password', '')

            if len(new_password) < 6:
                messages.error(request, 'New password must be at least 6 characters long.')
                return render(request, 'forgot-password.html', {'step': 'new_password', 'email': sess_email})

            if new_password != confirm_password:
                messages.error(request, 'Passwords do not match.')
                return render(request, 'forgot-password.html', {'step': 'new_password', 'email': sess_email})

            try:
                user = User.objects.filter(email__iexact=sess_email).first()
                if user:
                    user.password = make_password(new_password)
                    user.save(update_fields=['password'])

                from django.contrib.auth.models import User as AuthUser
                auth_user = AuthUser.objects.filter(email__iexact=sess_email).first()
                if auth_user:
                    auth_user.set_password(new_password)
                    auth_user.save()
            except (IntegrityError, DatabaseError) as dbe:
                logger.error(f'Database error updating password for {sess_email}: {dbe}')
                messages.error(request, 'Database error updating password. Please try again.')
                return render(request, 'forgot-password.html', {'step': 'new_password', 'email': sess_email})
            except Exception as e:
                logger.error(f'Unexpected error updating password for {sess_email}: {e}')
                messages.error(request, 'Could not reset password. Please try again.')
                return render(request, 'forgot-password.html', {'step': 'new_password', 'email': sess_email})

            _clear_reset_session(request.session)
            messages.success(request, 'Your password has been reset successfully! Please sign in with your new password.')
            return redirect('login')

    # GET request handling
    if request.GET.get('reset') == '1':
        _clear_reset_session(request.session)
        step = 'email'
        email = ''
    elif request.session.get('reset_otp_verified') and request.session.get('reset_email'):
        step = 'new_password'
        email = request.session.get('reset_email')
    elif request.session.get('reset_otp') and request.session.get('reset_email'):
        step = 'verify'
        email = request.session.get('reset_email')
    else:
        step = 'email'

    return render(request, 'forgot-password.html', {
        'step': step,
        'email': email,
    })


@login_required_custom
def profile_view(request):
    """View and update user profile information and security."""
    user = get_logged_in_user(request)
    if not user:
        request.session.flush()
        messages.error(request, 'User account not found. Please sign in again.')
        return redirect('login')

    if request.method == 'POST':
        action = request.POST.get('action', 'update_info')

        if action in ['update_info', 'update_profile']:
            name = request.POST.get('name', '').strip()
            phone = request.POST.get('phone', '').strip()
            address = request.POST.get('address', '').strip()

            if name:
                if not re.match(r"^[A-Za-z\s]{2,60}$", name):
                    messages.error(request, 'Full Name must contain only letters and spaces (min. 2 characters).')
                    return redirect('profile')
                user.name = name
                request.session['user_name'] = name

            if phone:
                clean_phone = re.sub(r'[^0-9]', '', phone)
                if len(clean_phone) != 10 or not re.match(r"^[0-9]{10}$", phone):
                    messages.error(request, 'Phone Number must be exactly 10 digits (numbers only).')
                    return redirect('profile')
                user.phone = clean_phone
            else:
                user.phone = None
            user.address = address

            if 'profile_image' in request.FILES:
                try:
                    avatar_url = _validate_and_save_profile_photo(user, request.FILES['profile_image'])
                    request.session['user_avatar'] = avatar_url
                except ValueError as img_err:
                    messages.error(request, str(img_err))
                    return redirect('profile')

            # Optional password change in the same unified form
            old_password = request.POST.get('old_password', '').strip()
            new_password = request.POST.get('new_password', '').strip()
            confirm_password = request.POST.get('confirm_password', '').strip()

            password_changed = False
            if old_password or new_password or confirm_password:
                if not (check_password(old_password, user.password) or old_password == user.password):
                    messages.error(request, 'Current password is incorrect. Password was not changed.')
                    return redirect('profile')
                elif len(new_password) < 6:
                    messages.error(request, 'New password must be at least 6 characters.')
                    return redirect('profile')
                elif new_password != confirm_password:
                    messages.error(request, 'New passwords do not match.')
                    return redirect('profile')
                else:
                    user.password = make_password(new_password)
                    password_changed = True

            try:
                user.save()
                invalidate_nav_user_cache(user.id)
            except IntegrityError as ie:
                logger.error(f'IntegrityError saving user profile {user.id}: {ie}')
                messages.error(request, 'A user with that phone number or email already exists.')
                return redirect('profile')
            except DatabaseError as dbe:
                logger.error(f'DatabaseError saving user profile {user.id}: {dbe}')
                messages.error(request, 'Database error while saving profile.')
                return redirect('profile')
            except Exception as e:
                logger.error(f'Unexpected error saving user profile {user.id}: {e}')
                messages.error(request, 'An unexpected error occurred while updating your profile.')
                return redirect('profile')

            if address:
                try:
                    from .models import UserAddress
                    default_addr = user.saved_addresses.filter(is_default=True).first()
                    if default_addr:
                        default_addr.address_line = address
                        default_addr.save(update_fields=['address_line', 'updated_at'])
                    else:
                        UserAddress.objects.create(
                            user=user,
                            full_name=user.name,
                            phone=user.phone or '',
                            address_line=address,
                            city='Ahmedabad',
                            state='Gujarat',
                            pincode='380015',
                            address_type='Home',
                            is_default=True
                        )
                except Exception:
                    pass

            if password_changed:
                messages.success(request, 'Profile information and password updated successfully!')
            else:
                messages.success(request, 'Profile details updated successfully!')
            return redirect('profile')

        elif action == 'change_password':
            old_password = request.POST.get('old_password', '')
            new_password = request.POST.get('new_password', '')
            confirm_password = request.POST.get('confirm_password', '')

            if not (check_password(old_password, user.password) or old_password == user.password):
                messages.error(request, 'Current password is incorrect.')
            elif len(new_password) < 6:
                messages.error(request, 'New password must be at least 6 characters.')
            elif new_password != confirm_password:
                messages.error(request, 'New passwords do not match.')
            else:
                try:
                    user.password = make_password(new_password)
                    user.save()
                    messages.success(request, 'Your password has been updated successfully!')
                    return redirect('profile')
                except Exception as e:
                    logger.error(f'Error updating password in profile_view: {e}')
                    messages.error(request, 'Could not update password due to a system error.')
                    return redirect('profile')

        elif action == 'delete_account':
            # Delete user account from database
            try:
                user.delete()
                request.session.flush()
                messages.success(request, 'Your account has been deleted successfully.')
                return redirect('login')
            except Exception as e:
                logger.error(f'Error deleting user account {user.id}: {e}')
                messages.error(request, 'Could not delete account at this time. Please contact concierge support.')
                return redirect('profile')

    saved_addresses = user.saved_addresses.all()
    return render(request, 'profile.html', {
        'profile_user': user,
        'saved_addresses': saved_addresses
    })


def ensure_dashboard_seed_data():
    """Ensure catalog shoes and realistic sample orders exist in database if empty."""
    from seller.models import Shoe, Order, OrderItem, Inquiry, InquiryMessage
    from User.models import User
    from django.utils import timezone
    from datetime import timedelta

    seller = User.objects.filter(role='seller').first() or User.objects.first()
    buyer = User.objects.filter(role='buyer').first() or User.objects.first()

    if Shoe.objects.count() < 4:
        sample_shoes = [
            {
                'name': 'Air Jordan 1 Retro High OG Chicago',
                'brand': 'Nike',
                'model': 'Air Jordan 1 High',
                'colorway': 'Chicago Lost & Found',
                'category': 'Sneakers',
                'condition': 'New',
                'sizes': 'UK 7.5, UK 8, UK 8.5, UK 9, UK 9.5, UK 10',
                'stock': 4,
                'sku': 'DZ5485-612',
                'price': 28999.00,
                'retail_price': 16995.00,
                'image_url': 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80',
                'description': 'The coveted 1985 silhouette with vintage aesthetics, cracked white leather, aged sail midsoles, and varsity red overlays.',
            },
            {
                'name': 'Adidas Samba OG Cloud White',
                'brand': 'Adidas',
                'model': 'Samba OG',
                'colorway': 'Cloud White / Core Black / Gum',
                'category': 'Casual',
                'condition': 'New',
                'sizes': 'UK 7, UK 8, UK 8.5, UK 9, UK 10',
                'stock': 12,
                'sku': 'B75806',
                'price': 9499.00,
                'retail_price': 8999.00,
                'image_url': 'https://images.unsplash.com/photo-1582588678413-dbf45f4823e9?auto=format&fit=crop&w=800&q=80',
                'description': 'Classic terrace football silhouette in soft full grain leather with suede T-toe and gum rubber sole.',
            },
            {
                'name': 'Nike Dunk Low Retro Panda',
                'brand': 'Nike',
                'model': 'Dunk Low',
                'colorway': 'White / Black',
                'category': 'Sneakers',
                'condition': 'New',
                'sizes': 'UK 7, UK 8, UK 9, UK 10, UK 11',
                'stock': 8,
                'sku': 'DD1391-100',
                'price': 11999.00,
                'retail_price': 9695.00,
                'image_url': 'https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?auto=format&fit=crop&w=800&q=80',
                'description': 'Iconic two-tone monochrome black and white basketball low-top crafted in durable crisp leather.',
            },
            {
                'name': 'New Balance 990v6 Made in USA',
                'brand': 'New Balance',
                'model': '990v6',
                'colorway': 'Castlerock Grey',
                'category': 'Running',
                'condition': 'New',
                'sizes': 'UK 8, UK 8.5, UK 9, UK 9.5, UK 10',
                'stock': 6,
                'sku': 'M990GL6',
                'price': 22499.00,
                'retail_price': 21999.00,
                'image_url': 'https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&w=800&q=80',
                'description': 'Premium pigskin suede and mesh construction loaded with FuelCell cushioning foam technology.',
            },
            {
                'name': 'Travis Scott x Air Jordan 1 Low OG Reverse Mocha',
                'brand': 'Nike',
                'model': 'Air Jordan 1 Low',
                'colorway': 'Sail / Ridgerock',
                'category': 'Sneakers',
                'condition': 'New',
                'sizes': 'UK 8, UK 9, UK 10',
                'stock': 2,
                'sku': 'DM7866-162',
                'price': 64999.00,
                'retail_price': 14995.00,
                'image_url': 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=800&q=80',
                'description': 'Coveted collaboration featuring reversed oversized Swoosh, rich nubuck, sail overlays and Cactus Jack embroidery.',
            },
            {
                'name': 'ASICS Gel-Kayano 14',
                'brand': 'ASICS',
                'model': 'Gel-Kayano 14',
                'colorway': 'Metallic Plum / Cream',
                'category': 'Running',
                'condition': 'New',
                'sizes': 'UK 7.5, UK 8, UK 8.5, UK 9, UK 10',
                'stock': 5,
                'sku': '1201A019-108',
                'price': 14999.00,
                'retail_price': 13999.00,
                'image_url': 'https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?auto=format&fit=crop&w=800&q=80',
                'description': 'Late 2000s technical running aesthetic with shimmering metallic overlays and full-length GEL technology.',
            }
        ]
        for s_data in sample_shoes:
            Shoe.objects.get_or_create(
                name=s_data['name'],
                defaults={
                    'seller': seller,
                    'brand': s_data['brand'],
                    'model': s_data['model'],
                    'colorway': s_data['colorway'],
                    'category': s_data['category'],
                    'condition': s_data['condition'],
                    'sizes': s_data['sizes'],
                    'stock': s_data['stock'],
                    'sku': s_data['sku'],
                    'price': s_data['price'],
                    'retail_price': s_data['retail_price'],
                    'image_url': s_data['image_url'],
                    'description': s_data['description'],
                    'is_published': True,
                }
            )

    if Order.objects.count() == 0:
        now = timezone.now()
        shoes_list = list(Shoe.objects.all())
        orders_to_create = [
            {
                'order_id': 'LS-2026-8942',
                'status': 'Dispatched',
                'created_at': now - timedelta(days=2),
                'delivery_method': 'Express Air Delivery (BlueDart)',
                'payment_method': 'UPI (Google Pay)',
                'shoe_idx': 0,
                'size': 'UK 9',
                'city': 'Ahmedabad',
                'state': 'Gujarat',
                'pincode': '380015',
            },
            {
                'order_id': 'LS-2026-7731',
                'status': 'Delivered',
                'created_at': now - timedelta(days=16),
                'delivery_method': 'Insured Courier (DTDC)',
                'payment_method': 'Verified Credit Card',
                'shoe_idx': 1,
                'size': 'UK 8',
                'city': 'Ahmedabad',
                'state': 'Gujarat',
                'pincode': '380015',
            },
            {
                'order_id': 'LS-2026-6138',
                'status': 'Delivered',
                'created_at': now - timedelta(days=35),
                'delivery_method': 'Express Air Delivery (BlueDart)',
                'payment_method': 'UPI (Paytm)',
                'shoe_idx': 2,
                'size': 'UK 9',
                'city': 'Mumbai',
                'state': 'Maharashtra',
                'pincode': '400050',
            },
            {
                'order_id': 'LS-2026-5284',
                'status': 'Delivered',
                'created_at': now - timedelta(days=52),
                'delivery_method': 'Standard Courier',
                'payment_method': 'Net Banking (HDFC)',
                'shoe_idx': 3,
                'size': 'UK 9.5',
                'city': 'Bengaluru',
                'state': 'Karnataka',
                'pincode': '560001',
            },
            {
                'order_id': 'LS-2026-4419',
                'status': 'Delivered',
                'created_at': now - timedelta(days=88),
                'delivery_method': 'Insured Courier',
                'payment_method': 'UPI (PhonePe)',
                'shoe_idx': 4,
                'size': 'UK 8.5',
                'city': 'Delhi',
                'state': 'NCR',
                'pincode': '110001',
            },
            {
                'order_id': 'LS-2026-3820',
                'status': 'Processing',
                'created_at': now - timedelta(hours=6),
                'delivery_method': 'Standard Delivery',
                'payment_method': 'UPI (Google Pay)',
                'shoe_idx': 1,
                'size': 'UK 8',
                'city': 'Ahmedabad',
                'state': 'Gujarat',
                'pincode': '380015',
            }
        ]
        for o_info in orders_to_create:
            shoe = shoes_list[o_info['shoe_idx'] % len(shoes_list)]
            total = float(shoe.price)
            order, created = Order.objects.get_or_create(
                order_id=o_info['order_id'],
                defaults={
                    'user': buyer,
                    'full_name': buyer.name if buyer else 'Rajesh Lagdhir',
                    'email': buyer.email if buyer else 'rajeshlagdhir07@gmail.com',
                    'phone': getattr(buyer, 'phone', '') or '+91 98765 43210',
                    'address_line': '402, Heritage Heights, Satellite Road',
                    'city': o_info['city'],
                    'state': o_info['state'],
                    'pincode': o_info['pincode'],
                    'delivery_method': o_info['delivery_method'],
                    'payment_method': o_info['payment_method'],
                    'payment_status': 'Paid',
                    'status': o_info['status'],
                    'subtotal': total,
                    'shipping': 0.00,
                    'discount': 0.00,
                    'total': total,
                }
            )
            if created:
                order.created_at = o_info['created_at']
                order.save()
                OrderItem.objects.create(
                    order=order,
                    shoe=shoe,
                    seller=seller,
                    name=shoe.name,
                    brand=shoe.brand,
                    size=o_info['size'],
                    price=shoe.price,
                    quantity=1,
                    image=shoe.get_image_url
                )

    if Inquiry.objects.count() == 0:
        first_shoe = Shoe.objects.first()
        second_shoe = Shoe.objects.exclude(id=first_shoe.id).first() if first_shoe else None
        shop_obj = getattr(seller, 'shop', None) if seller else None
        Inquiry.objects.get_or_create(
            inquiry_id='INQ-402B3F22',
            defaults={
                'buyer': buyer,
                'seller': seller,
                'shop': shop_obj,
                'shoe': first_shoe,
                'buyer_name': buyer.name if buyer else 'Rajesh Lagdhir',
                'buyer_email': buyer.email if buyer else 'rajeshlagdhir07@gmail.com',
                'buyer_phone': getattr(buyer, 'phone', '') or '+91 98765 43210',
                'subject': '[Sourcing] Deadstock Air Jordan 1 Chicago UK 9 Verification',
                'message': 'Hi team, looking to source a 100% deadstock pair in UK 9 with original receipt and box. Please confirm availability.',
                'requested_size': 'UK 9',
                'status': 'Responded',
            }
        )
        if seller:
            Inquiry.objects.get_or_create(
                inquiry_id='INQ-9855A34B',
                defaults={
                    'buyer': buyer,
                    'seller': seller,
                    'shop': shop_obj,
                    'shoe': second_shoe or first_shoe,
                    'buyer_name': buyer.name if buyer else 'Rajesh Lagdhir',
                    'buyer_email': buyer.email if buyer else 'rajeshlagdhir07@gmail.com',
                    'buyer_phone': getattr(buyer, 'phone', '') or '+91 98765 43210',
                    'subject': '[Authentication] UV & Stitching Check Request',
                    'message': 'Please share the 12-point vault authentication status and box label check before dispatch.',
                    'requested_size': 'UK 8.5',
                    'status': 'Responded',
                }
            )

    if InquiryMessage.objects.count() == 0:
        inq1 = Inquiry.objects.filter(inquiry_id='INQ-402B3F22').first() or Inquiry.objects.first()
        if inq1:
            InquiryMessage.objects.create(
                inquiry=inq1,
                sender_name='Listed Concierge Mumbai',
                message='Hello Rajesh, we have reached out to our verified collector vaults in Japan and SoHo NYC. We have located a deadstock pair with original box and tags. Pricing quotation is being prepared.',
                created_at=timezone.now() - timedelta(hours=8)
            )
            inq1.status = 'Responded'
            inq1.save()
        inq2 = Inquiry.objects.filter(inquiry_id='INQ-9855A34B').first()
        if inq2 and inq2 != inq1:
            InquiryMessage.objects.create(
                inquiry=inq2,
                sender_name='Verification Specialist (NYC Vault)',
                message='Photos received and UV light luminescence pass confirmed on outsole and medial text. Your pair has passed our 12-point authentication benchmark.',
                created_at=timezone.now() - timedelta(hours=14)
            )
            inq2.status = 'Responded'
            inq2.save()


@login_required_custom
def dashboard_view(request):
    """
    Render the high-end Buyer / Collector Dashboard.
    Fully backed by real Django database models with automatic fallback seeding,
    accurate KPI calculations, 4-stage pipeline metrics, interactive SVG chart
    pre-computation, and curated sneaker drops.
    """
    import json
    from django.db.models import Q, Sum, Avg
    from seller.models import Order, Shoe, OrderItem, Inquiry, WishlistItem, InquiryMessage
    from django.utils import timezone
    from datetime import timedelta

    # 1. Ensure realistic data is available in database
    try:
        ensure_dashboard_seed_data()
    except Exception:
        pass

    # 2. Resolve User Context cleanly and securely (Strict per-user data isolation)
    user_id = request.session.get('user_id')
    user = User.objects.filter(id=user_id).first() if user_id else None
    auth_user = getattr(request, 'user', None)
    is_auth = getattr(auth_user, 'is_authenticated', False) if auth_user else False

    if user:
        name = user.name or (user.email.split('@')[0] if user.email else 'Member')
        email = user.email or ''
        phone = user.phone or ''
        address = user.address or ''
        initial = (name[0] if name else 'M').upper()
        role = (user.role or 'BUYER').upper()
    elif is_auth and auth_user:
        name = auth_user.get_full_name() or auth_user.username
        email = auth_user.email or ''
        phone = ''
        address = ''
        initial = (name[0] if name else 'M').upper()
        role = 'BUYER'
    else:
        name = 'Guest'
        email = ''
        phone = ''
        address = ''
        initial = 'G'
        role = 'GUEST'

    # 3. Query Orders for this Buyer (Strict isolation: only this buyer's orders)
    if user:
        buyer_filter = Q(user=user)
        if user.email:
            buyer_filter |= Q(email__iexact=user.email)
        orders_qs = Order.objects.filter(buyer_filter).distinct().order_by('-created_at')
    elif is_auth and auth_user and auth_user.email:
        orders_qs = Order.objects.filter(email__iexact=auth_user.email).order_by('-created_at')
    else:
        orders_qs = Order.objects.none()

    # 4. Accurate KPI Calculations
    total_orders = orders_qs.count()
    delivered_orders = orders_qs.filter(status='Delivered').count()
    dispatched_orders = orders_qs.filter(status__in=['Dispatched', 'Shipped']).count()
    processing_orders = orders_qs.filter(status__in=['Processing', 'Pending']).count()
    confirmed_orders = orders_qs.filter(status='Confirmed').count()

    total_spending = float(orders_qs.aggregate(s=Sum('total'))['s'] or 0.0)
    avg_order_value = float(orders_qs.aggregate(a=Avg('total'))['a'] or 0.0)
    completed_orders = delivered_orders

    # 5. Order Pipeline Stage Counts (Real numbers only)
    pipeline_placed = total_orders
    pipeline_inspect = processing_orders
    pipeline_transit = dispatched_orders
    pipeline_delivered = delivered_orders

    # 6. Format Recent Orders with Rich Details (Images, courier, payment, items)
    recent_orders = []
    for o in orders_qs:
        first_item = o.items.first()
        item_count = o.items.count()

        if first_item:
            display_name = first_item.name
            brand_name = first_item.brand or 'Listed'
            size_name = first_item.size or 'UK 9'
            item_img = first_item.image or (first_item.shoe.get_image_url if first_item.shoe else '')
        else:
            display_name = f"Order #{o.order_id}"
            brand_name = 'Footwear'
            size_name = 'Standard'
            item_img = 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=400&q=80'

        if not item_img:
            item_img = 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=400&q=80'

        if o.status == 'Delivered':
            status_class = 'green'
        elif o.status in ['Dispatched', 'Shipped']:
            status_class = 'blue'
        elif o.status == 'Processing':
            status_class = 'amber'
        else:
            status_class = 'neutral'

        items_breakdown = []
        for it in o.items.all():
            it_img = it.image or (it.shoe.get_image_url if it.shoe else item_img)
            items_breakdown.append({
                'name': it.name,
                'brand': it.brand or 'Footwear',
                'size': it.size,
                'price': f"{float(it.price):,.2f}",
                'quantity': it.quantity,
                'image': it_img
            })

        recent_orders.append({
            'id': o.order_id,
            'formatted_id': f"#{o.order_id}",
            'name': display_name,
            'brand': brand_name,
            'size': size_name,
            'image': item_img,
            'date': o.created_at.strftime('%d %b %Y'),
            'total': f"{float(o.total):,.2f}",
            'raw_total': float(o.total),
            'status': o.status,
            'status_class': status_class,
            'delivery_method': o.delivery_method or 'Express Courier',
            'city': o.city or 'Ahmedabad',
            'state': o.state or 'Gujarat',
            'pincode': o.pincode or '380015',
            'payment_method': o.payment_method or 'UPI (Google Pay)',
            'payment_status': o.payment_status or 'Paid',
            'item_count': item_count,
            'items_breakdown': items_breakdown,
        })

    # 7. Precompute Backend Chart Aggregates (Month, Week, Days)
    now = timezone.now()
    month_names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

    # Last 6 Calendar Months
    last_6_months = []
    for i in range(5, -1, -1):
        m_date = now - timedelta(days=i * 30)
        last_6_months.append({
            'year': m_date.year,
            'month': m_date.month,
            'label': month_names[m_date.month - 1],
            'spent': 0.0,
            'orders': 0,
            'settled': 0.0
        })

    # 4 Weeks
    weeks_data = [
        {'label': 'Week 1', 'spent': 0.0, 'orders': 0, 'settled': 0.0},
        {'label': 'Week 2', 'spent': 0.0, 'orders': 0, 'settled': 0.0},
        {'label': 'Week 3', 'spent': 0.0, 'orders': 0, 'settled': 0.0},
        {'label': 'Week 4', 'spent': 0.0, 'orders': 0, 'settled': 0.0},
    ]

    # 7 Days
    day_names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    days_data = []
    for i in range(6, -1, -1):
        d = now - timedelta(days=i)
        days_data.append({
            'date_str': d.strftime('%Y-%m-%d'),
            'label': day_names[d.weekday()],
            'spent': 0.0,
            'orders': 0,
            'settled': 0.0
        })

    for o in orders_qs:
        o_val = float(o.total)
        o_date = o.created_at

        # Month matching
        for m in last_6_months:
            if o_date.year == m['year'] and o_date.month == m['month']:
                m['spent'] += o_val
                m['orders'] += 1
                m['settled'] += o_val

        # Week matching
        w_idx = min((o_date.day - 1) // 7, 3)
        weeks_data[w_idx]['spent'] += o_val
        weeks_data[w_idx]['orders'] += 1
        weeks_data[w_idx]['settled'] += o_val

        # Days matching
        d_str = o_date.strftime('%Y-%m-%d')
        for d in days_data:
            if d['date_str'] == d_str:
                d['spent'] += o_val
                d['orders'] += 1
                d['settled'] += o_val

    def fmt_inr(v):
        return f"₹{v:,.2f}"

    backend_chart_payload = {
        'month': {
            'periodTotal': fmt_inr(total_spending),
            'avgPoint': fmt_inr(avg_order_value),
            'totalOrders': f"{total_orders} orders",
            'labels': [m['label'] for m in last_6_months],
            'data': last_6_months,
            'defaultHoverIndex': len(last_6_months) - 1
        },
        'week': {
            'periodTotal': fmt_inr(total_spending),
            'avgPoint': fmt_inr(avg_order_value),
            'totalOrders': f"{total_orders} orders",
            'labels': [w['label'] for w in weeks_data],
            'data': weeks_data,
            'defaultHoverIndex': len(weeks_data) - 1
        },
        'days': {
            'periodTotal': fmt_inr(total_spending),
            'avgPoint': fmt_inr(avg_order_value),
            'totalOrders': f"{total_orders} orders",
            'labels': [d['label'] for d in days_data],
            'data': days_data,
            'defaultHoverIndex': len(days_data) - 1
        }
    }

    # 8. Curated Shoes for You (Direct from Database)
    curated_shoes_qs = Shoe.objects.filter(is_published=True).order_by('-created_at')[:4]
    curated_shoes = []
    for s in curated_shoes_qs:
        curated_shoes.append({
            'id': f"db-{s.id}",
            'db_id': s.id,
            'name': s.name,
            'brand': s.brand,
            'price': f"{float(s.price):,.2f}",
            'raw_price': float(s.price),
            'retail_price': f"{float(s.retail_price):,.2f}" if s.retail_price else '',
            'image': s.get_image_url,
            'sizes': [sz.strip() for sz in s.sizes.split(',')[:4]] if s.sizes else ['UK 8', 'UK 9'],
            'condition': s.condition or 'New',
            'stock': s.stock,
        })

    # 9. Database-Backed Wishlist Items
    session_key = ''
    if hasattr(request, 'session') and hasattr(request.session, 'session_key'):
        session_key = request.session.session_key or ''

    wishlist_filter = Q()
    if user:
        wishlist_filter |= Q(user=user)
    if session_key:
        wishlist_filter |= Q(session_key=session_key)

    wishlist_items_qs = WishlistItem.objects.filter(wishlist_filter).select_related('shoe').order_by('-created_at') if (user or session_key) else WishlistItem.objects.none()

    db_wishlist = []
    for wi in wishlist_items_qs:
        s = wi.shoe
        db_wishlist.append({
            'id': wi.id,
            'shoe_id': f"db-{s.id}",
            'db_id': s.id,
            'name': s.name,
            'brand': s.brand,
            'price': f"{float(s.price):,.2f}",
            'raw_price': float(s.price),
            'retail_price': f"{float(s.retail_price):,.2f}" if s.retail_price else '',
            'image': s.get_image_url,
            'sizes': [sz.strip() for sz in s.sizes.split(',')[:4]] if s.sizes else ['UK 8', 'UK 9'],
            'stock': s.stock,
            'condition': s.condition or 'Deadstock / Authenticated',
            'date': wi.created_at.strftime('%d %b %Y')
        })

    saved_grails = db_wishlist[:3]

    # 10. User Concierge Inquiries
    inquiries_filter = Q()
    if user:
        inquiries_filter |= Q(buyer=user)
    if email:
        inquiries_filter |= Q(buyer_email__iexact=email)

    inquiries_qs = Inquiry.objects.filter(inquiries_filter).order_by('-created_at') if (user or email) else Inquiry.objects.none()

    user_inquiries = []
    for inq in inquiries_qs:
        msg_list = []
        for m in inq.messages.all().order_by('created_at'):
            msg_list.append({
                'id': m.id,
                'sender': m.sender_name,
                'text': m.message,
                'date': m.created_at.strftime('%d %b, %H:%M')
            })
        user_inquiries.append({
            'id': inq.inquiry_id,
            'subject': inq.subject or 'Concierge Inquiry',
            'message': inq.message,
            'buyer_name': inq.buyer_name or '',
            'buyer_email': inq.buyer_email or '',
            'buyer_phone': inq.buyer_phone or '',
            'status': inq.status,
            'date': inq.created_at.strftime('%d %b %Y, %H:%M'),
            'shoe_name': inq.shoe.name if inq.shoe else '',
            'messages': msg_list
        })

    # 11. Payments & Invoices Breakdown (Online vs Offline / COD, Payer Details, Receipts)
    online_methods = ['upi', 'card', 'credit', 'debit', 'net banking', 'netbanking', 'wallet']
    online_spending = 0.0
    offline_spending = 0.0
    online_count = 0
    offline_count = 0
    all_payments = []

    for o in orders_qs:
        method = (o.payment_method or 'UPI').lower()
        is_online = any(m in method for m in online_methods) and not ('cash' in method or 'cod' in method)
        amt = float(o.total)
        if is_online:
            online_spending += amt
            online_count += 1
            method_type = 'Online'
            method_badge = 'blue'
        else:
            offline_spending += amt
            offline_count += 1
            method_type = 'Offline (COD)'
            method_badge = 'amber'

        first_it = o.items.first()
        item_name = first_it.name if first_it else f"Footwear Order #{o.order_id}"
        item_brand = first_it.brand if first_it else 'Footwear'
        item_size = first_it.size if first_it else 'UK 9'
        item_img = first_it.image if first_it else (first_it.shoe.get_image_url if (first_it and first_it.shoe) else '')
        if not item_img:
            item_img = 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=400&q=80'

        items_data = [
            {
                'name': it.name,
                'brand': it.brand or 'Footwear',
                'size': it.size or 'UK 9',
                'price': f"{float(it.price):,.2f}",
                'quantity': it.quantity,
                'subtotal': f"{(float(it.price) * it.quantity):,.2f}"
            }
            for it in o.items.all()
        ]
        if not items_data:
            items_data = [{
                'name': item_name,
                'brand': item_brand,
                'size': item_size,
                'price': f"{amt:,.2f}",
                'quantity': 1,
                'subtotal': f"{amt:,.2f}"
            }]

        all_payments.append({
            'payment_id': f"PAY-{o.order_id}",
            'order_id': o.order_id,
            'formatted_order_id': f"#{o.order_id}",
            'shoe_name': item_name,
            'shoe_brand': item_brand,
            'shoe_size': item_size,
            'shoe_image': item_img,
            'payer_name': o.full_name or name,
            'payer_email': o.email or email,
            'payer_phone': o.phone or phone,
            'payer_city': o.city or 'Ahmedabad',
            'payer_address': f"{o.address_line or address}, {o.city or 'Ahmedabad'}, {o.state or 'Gujarat'} - {o.pincode or '380015'}",
            'amount': f"{amt:,.2f}",
            'raw_amount': amt,
            'payment_method': o.payment_method or ('UPI (Google Pay)' if is_online else 'Cash on Delivery (COD)'),
            'method_type': method_type,
            'method_badge': method_badge,
            'payment_status': o.payment_status or 'Paid',
            'escrow_status': 'Escrow Secured' if o.status != 'Delivered' else 'Settled to Boutique',
            'is_online': is_online,
            'date': o.created_at.strftime('%d %b %Y, %H:%M'),
            'date_short': o.created_at.strftime('%d %b %Y'),
            'items': items_data,
        })

    pending_inquiries = inquiries_qs.filter(status__in=['Pending', 'In Review', 'Open']).count()
    responded_inquiries = inquiries_qs.filter(status='Responded').count()

    server_orders_json = json.dumps([o.to_dict() for o in orders_qs])
    all_payments_json = json.dumps(all_payments)
    backend_chart_json = json.dumps(backend_chart_payload)

    context = {
        'current_user': user,
        'user_name': name,
        'user_email': email,
        'user_phone': phone,
        'user_address': address,
        'user_initial': initial,
        'user_role': role,
        # Metrics
        'total_orders': total_orders,
        'wishlist_count': len(saved_grails),
        'cart_items_count': 0,
        'total_spending': total_spending,
        'avg_order_value': avg_order_value,
        'completed_orders': completed_orders,
        'dispatched_orders': dispatched_orders,
        'processing_orders': processing_orders,
        # Payment Breakdown
        'online_spending': online_spending,
        'offline_spending': offline_spending,
        'online_count': online_count,
        'offline_count': offline_count,
        'all_payments': all_payments,
        'recent_payments': all_payments[:4],
        'all_payments_json': all_payments_json,
        # Pipeline Breakdown
        'pipeline_placed': pipeline_placed,
        'pipeline_inspect': pipeline_inspect,
        'pipeline_transit': pipeline_transit,
        'pipeline_delivered': pipeline_delivered,
        # Tables & Lists
        'recent_orders': recent_orders,
        'curated_shoes': curated_shoes,
        'saved_grails': saved_grails,
        'wishlist_items': db_wishlist,
        'all_orders': recent_orders,
        'active_tab': request.GET.get('tab', 'overview'),
        'user_inquiries': user_inquiries,
        'inquiries_count': inquiries_qs.count(),
        'pending_inquiries': pending_inquiries,
        'responded_inquiries': responded_inquiries,
        # Client Scripts Payload
        'server_orders_json': server_orders_json,
        'backend_chart_json': backend_chart_json,
    }
    return render(request, 'dashboard.html', context)


@login_required_custom
def payments_view(request):
    """Direct route for Buyer Payments & Invoices suite."""
    from django.shortcuts import redirect
    lang = getattr(request, 'LANGUAGE_CODE', 'en')
    return redirect(f'/{lang}/dashboard/?tab=payments')


