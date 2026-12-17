import csv
import json
import logging
import uuid
import re
from datetime import datetime
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.shortcuts import render, redirect, get_object_or_404

logger = logging.getLogger(__name__)
from django.contrib import messages
from django.http import JsonResponse, HttpResponse
from django.views.decorators.http import require_POST
from django.views.decorators.csrf import csrf_exempt
from django.utils.text import slugify
from django.db.models import Q
from User.models import User
from User.decorators import get_logged_in_user, login_required_custom, seller_required
from .models import (
    Shoe, ShoeVariant, Brand, Category, Shop,
    Inquiry, InquiryMessage, Order, OrderItem
)


# --------------------------------------------------------------------
# Simple Ownership Helper Functions (Easy to read & maintain)
# --------------------------------------------------------------------

def seller_owns_shoe(user, shoe):
    """Returns True if the user is an Admin or owns this shoe / boutique."""
    if not user:
        return False
    if str(user.role).lower() == 'admin':
        return True
    if shoe.seller_id == user.id:
        return True
    if shoe.shop and shoe.shop.owner_id == user.id:
        return True
    return False


def seller_owns_order(user, order):
    """Returns True if the user is an Admin or sells an item inside this order."""
    if not user:
        return False
    if str(user.role).lower() == 'admin':
        return True
    seller_shop = getattr(user, 'shop', None)
    return order.items.filter(
        Q(seller=user) | Q(shoe__seller=user) | Q(shoe__shop=seller_shop)
    ).exists()


def user_can_access_inquiry(user, inquiry, seller_only=False):
    """Returns True if the user is allowed to manage or reply to this inquiry."""
    if not user:
        return False
    if str(user.role).lower() == 'admin':
        return True
    is_owner_seller = (
        inquiry.seller_id == user.id
        or (inquiry.shop and inquiry.shop.owner_id == user.id)
    )
    if seller_only:
        return is_owner_seller
    is_owner_buyer = (
        inquiry.buyer_id == user.id
        or (user.email and inquiry.buyer_email.lower() == user.email.lower())
    )
    return is_owner_seller or is_owner_buyer


def home(request):
    """Render the homepage with live database shoes and distinct featured boutique showcases."""
    try:
        from admin_site.views import _ensure_catalog_seeded_if_empty
        _ensure_catalog_seeded_if_empty()
    except Exception:
        pass
    published_shoes = list(
        Shoe.objects.filter(is_published=True)
        .select_related('shop', 'seller')
        .prefetch_related('variants', 'images', 'reviews')
        .order_by('-created_at')
    )
    server_shoes = [s.to_dict() for s in published_shoes[:12]]

    featured_shops = []
    used_shoe_ids = set()
    used_shoe_imgs = {
        '/static/images/shoes/jordan_1_chicago.jpg',
        '/static/images/shoes/salomon_xt6.jpg',
        '/static/images/shoes/adidas_samba_og.jpg',
        '/static/images/shoes/nike_dunk_low.jpg',
        '/static/images/shoes/nb_990v6_grey.jpg',
        'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1607522370275-f14206abe5d3?auto=format&fit=crop&w=600&q=80',
    }
    db_shops = list(Shop.objects.filter(status='Active').select_related('owner').order_by('-created_at')[:3])

    # Pass 1: reserve each shop's own distinct inventory first so fallback doesn't steal it
    shop_items_map = {}
    for sh in db_shops:
        own = list(Shoe.objects.filter(shop=sh, is_published=True).order_by('-created_at')[:12])
        if not own and sh.owner:
            own = list(Shoe.objects.filter(seller=sh.owner, is_published=True).order_by('-created_at')[:12])
        chosen = []
        for cand in own:
            cand_img = cand.get_image_url
            if cand.id in used_shoe_ids or cand_img in used_shoe_imgs:
                continue
            chosen.append(cand)
            used_shoe_ids.add(cand.id)
            used_shoe_imgs.add(cand_img)
            if len(chosen) >= 3:
                break
        shop_items_map[sh.id] = chosen

    # Pass 2: fill any shop with fewer than 3 items using globally unused shoes & images
    for sh in db_shops:
        sh_shoes = shop_items_map[sh.id]
        if len(sh_shoes) < 3:
            for cand in published_shoes:
                cand_img = cand.get_image_url
                if cand.id in used_shoe_ids or cand_img in used_shoe_imgs:
                    continue
                sh_shoes.append(cand)
                used_shoe_ids.add(cand.id)
                used_shoe_imgs.add(cand_img)
                if len(sh_shoes) >= 3:
                    break
        featured_shops.append({
            'name': sh.name.upper(),
            'slug': sh.slug,
            'location': sh.location or 'Mumbai, India',
            'shoe_count': max(Shoe.objects.filter(seller=sh.owner, is_published=True).count() if sh.owner else len(sh_shoes), len(sh_shoes), 12),
            'rating': float(sh.rating or 4.96),
            'bio': sh.description or f'Verified authentic collectible footwear and curated sneaker archive by {sh.name}.',
            'items': [
                {
                    'id': f'db-{item.id}',
                    'name': item.name,
                    'price': f"₹{int(item.price):,}",
                    'img': item.get_image_url,
                }
                for item in sh_shoes[:3]
            ]
        })

    context = {
        'featured_shoes': published_shoes[:6],
        'featured_shops': featured_shops,
        'server_shoes_json': json.dumps(server_shoes),
        'total_published_shoes': len(published_shoes),
    }
    return render(request, 'index.html', context)


def how_it_works(request):
    """Render the How It Works page."""
    return render(request, 'how-it-works.html')


def features(request):
    """Render the platform features page."""
    return render(request, 'features.html')


def pricing(request):
    """Render the pricing plans page."""
    return render(request, 'pricing.html')


@csrf_exempt
def contact_view(request):
    """Render the boutique contact page and handle concierge inquiries."""
    if request.method == 'POST':
        content_type = getattr(request, 'content_type', '') or ''
        is_ajax = (
            request.headers.get('x-requested-with') == 'XMLHttpRequest' or
            'application/json' in request.headers.get('Accept', '') or
            'application/json' in content_type
        )

        data = None
        if 'application/json' in content_type:
            try:
                data = json.loads(request.body.decode('utf-8'))
            except Exception:
                data = None

        if data is None:
            data = request.POST

        name = data.get('name', '').strip()
        email = data.get('email', '').strip()
        phone = data.get('phone', '').strip()
        category = data.get('category', '').strip() or 'General'
        subject_input = data.get('subject', '').strip()
        message_text = data.get('message', '').strip()
        order_ref = data.get('order_ref', '').strip()

        if not name or not email or not message_text:
            err_msg = 'Please fill out all required fields (Name, Email, and Message).'
            if is_ajax:
                return JsonResponse({'status': 'error', 'message': err_msg}, status=400)
            messages.error(request, err_msg)
            return render(request, 'contact.html', {'form_data': data})

        if not re.match(r"^[A-Za-z\s]{2,60}$", name):
            err_msg = 'Full Name must contain only letters and spaces (min. 2 characters).'
            if is_ajax:
                return JsonResponse({'status': 'error', 'message': err_msg}, status=400)
            messages.error(request, err_msg)
            return render(request, 'contact.html', {'form_data': data})

        try:
            validate_email(email)
        except ValidationError:
            err_msg = 'Please enter a valid email address.'
            if is_ajax:
                return JsonResponse({'status': 'error', 'message': err_msg}, status=400)
            messages.error(request, err_msg)
            return render(request, 'contact.html', {'form_data': data})

        if phone:
            clean_phone = re.sub(r'[^0-9]', '', phone)
            if len(clean_phone) != 10 or not re.match(r"^[0-9]{10}$", phone):
                err_msg = 'Phone Number must be exactly 10 digits (numbers only).'
                if is_ajax:
                    return JsonResponse({'status': 'error', 'message': err_msg}, status=400)
                messages.error(request, err_msg)
                return render(request, 'contact.html', {'form_data': data})
            phone = clean_phone

        # Identify associated user if authenticated
        buyer_user = None
        user_id = request.session.get('user_id')
        if user_id:
            buyer_user = User.objects.filter(id=user_id).first()
        if not buyer_user and email:
            buyer_user = User.objects.filter(email__iexact=email).first()

        # Match an admin or seller as destination handler
        seller_user = User.objects.filter(role__iexact='admin').first() or User.objects.filter(role__iexact='seller').first() or User.objects.first()
        if not seller_user:
            seller_user = User.objects.create(name='Listed Admin', email='admin@listedshoes.com', role='admin')

        full_subject = f"[{category}] {subject_input if subject_input else 'Concierge Contact Request'}"
        if order_ref:
            full_subject += f" (Ref: {order_ref})"

        inquiry_id = f"INQ-{uuid.uuid4().hex[:8].upper()}"

        inquiry = None
        try:
            inquiry = Inquiry.objects.create(
                inquiry_id=inquiry_id,
                buyer=buyer_user,
                seller=seller_user,
                buyer_name=name,
                buyer_email=email,
                buyer_phone=phone,
                subject=full_subject[:200],
                message=message_text,
                status='Pending'
            )
            InquiryMessage.objects.create(
                inquiry=inquiry,
                sender=buyer_user,
                sender_name=name,
                message=message_text
            )
        except Exception as inq_err:
            logger.exception(f"Error creating contact inquiry: {inq_err}")
            err_msg = 'Could not save your inquiry right now. Please try again.'
            if is_ajax:
                return JsonResponse({'status': 'error', 'message': err_msg}, status=500)
            messages.error(request, err_msg)
            return render(request, 'contact.html', {'form_data': data})

        email_sent = False
        try:
            from admin_site.emails import send_contact_notification_email
            email_sent = send_contact_notification_email(
                name=name,
                email=email,
                message_text=message_text,
                phone=phone,
                category=category,
                subject=subject_input,
                order_ref=order_ref,
                inquiry_id=inquiry_id,
                domain=request.get_host(),
            )
        except Exception as email_err:
            logger.error(f"Failed to dispatch contact notification email for #{inquiry_id}: {email_err}")

        if email_sent:
            success_msg = f"Thank you, {name}! Your message has been sent to our support email (Ref #{inquiry_id}). Our team will respond shortly."
        else:
            logger.warning(f"Contact inquiry #{inquiry_id} saved in DB, but outbound email could not be sent right now.")
            success_msg = f"Thank you, {name}! Your message has been received by our support team (Ref #{inquiry_id}). We will respond to {email} shortly."

        if is_ajax:
            return JsonResponse({
                'status': 'success',
                'message': success_msg,
                'inquiry_id': inquiry_id
            })

        messages.success(request, success_msg)
        return redirect('contact')

    # GET request - prefill if logged in
    user_id = request.session.get('user_id')
    user = User.objects.filter(id=user_id).first() if user_id else None
    if not user and request.user.is_authenticated:
        user = request.user

    initial = {
        'name': getattr(user, 'name', '') or getattr(user, 'username', ''),
        'email': getattr(user, 'email', '')
    }

    return render(request, 'contact.html', {'initial': initial})


def about_view(request):
    """Render the boutique About Us page with brand story, mission, metrics, and authentication details."""
    return render(request, 'about.html')


def resources(request):
    """Render the guides and resources page."""
    return render(request, 'resources.html')


def terms_view(request):
    """Render the Terms & Conditions legal page."""
    return render(request, 'terms.html')


def privacy_policy_view(request):
    """Render the Privacy Policy legal page."""
    return render(request, 'privacy-policy.html')


@seller_required
def seller_dashboard_view(request):
    """Render the seller store dashboard and metrics page with dynamic context."""
    user_id = request.session.get('user_id')
    user = None
    if user_id:
        user = User.objects.filter(id=user_id).first()

    # Session & User Profile Details
    user_name = request.session.get('user_name') or (user.name if user else '')
    user_email = request.session.get('user_email') or (user.email if user else '')
    user_role = str(request.session.get('role') or (user.role if user else 'seller')).upper()

    # Dynamic store name based on current user
    seller_shop = None
    if user:
        seller_shop = getattr(user, 'shop', None)
        if not seller_shop:
            default_shop_name = user_name if (user_name and any(term in user_name.lower() for term in ['store', 'vault', 'boutique', 'shop'])) else (f"{user_name}'s Boutique" if user_name else "My ListedShoes Store")
            seller_shop, _ = Shop.objects.get_or_create(
                owner=user,
                defaults={
                    'name': default_shop_name,
                    'description': f"Verified authentic collectible footwear and curated sneaker archive by {default_shop_name}.",
                    'location': getattr(user, 'address', '') or 'Mumbai, India',
                    'contact_email': user_email,
                    'contact_phone': getattr(user, 'phone', '') or '',
                }
            )
    else:
        seller_shop = Shop.objects.first()

    if seller_shop and seller_shop.name:
        store_name = seller_shop.name
    elif user_name:
        if any(term in user_name.lower() for term in ['store', 'vault', 'boutique', 'shop']):
            store_name = user_name
        else:
            store_name = f"{user_name}'s Boutique"
    else:
        store_name = "My ListedShoes Store"

    # Store avatar initials
    store_initials = "LS"
    if user_name:
        words = user_name.split()
        if len(words) >= 2:
            store_initials = f"{words[0][0]}{words[1][0]}".upper()
        elif len(words) == 1 and len(words[0]) >= 2:
            store_initials = words[0][:2].upper()
        elif len(words) == 1:
            store_initials = words[0][0].upper()

    is_verified_seller = (user_role == 'SELLER' and bool(user_id))

    # Query real inventory metrics from Shoe model
    if user:
        shoes_qs = Shoe.objects.filter(Q(seller=user) | Q(shop=seller_shop)).distinct()
    else:
        shoes_qs = Shoe.objects.filter(shop=seller_shop) if seller_shop else Shoe.objects.none()

    total_shoes_count = shoes_qs.count()
    published_count = shoes_qs.filter(is_published=True).count()
    low_stock_count = shoes_qs.filter(stock__lte=3).count()
    total_inventory_val = sum(s.price * s.stock for s in shoes_qs)
    server_shoes_json = json.dumps([s.to_dict() for s in shoes_qs])

    # Orders metrics for seller
    if user or seller_shop:
        item_q = Q()
        if user:
            item_q |= Q(seller=user) | Q(shoe__seller=user)
        if seller_shop:
            item_q |= Q(shoe__shop=seller_shop)
        seller_order_items = OrderItem.objects.filter(item_q)
        seller_orders = Order.objects.filter(items__in=seller_order_items).distinct().order_by('-created_at')
    else:
        seller_order_items = OrderItem.objects.none()
        seller_orders = Order.objects.none()

    active_seller_orders = seller_orders.exclude(status='Cancelled')
    gross_revenue = sum(o.total for o in active_seller_orders)
    dispatched_count = seller_orders.filter(status__in=['Dispatched', 'Delivered']).count()
    pack_count = seller_orders.filter(status__in=['Pending', 'Confirmed']).count()
    awaiting_count = seller_orders.filter(status='Processing').count()
    transit_count = seller_orders.filter(status='Dispatched').count()
    delivered_count = seller_orders.filter(status='Delivered').count()
    commission_savings = round(float(gross_revenue) * 0.10) if gross_revenue > 0 else 0
    server_orders_json = json.dumps([o.to_dict() for o in seller_orders])

    # Inquiries metrics for seller
    if user:
        inquiries_qs = Inquiry.objects.filter(Q(seller=user) | Q(shop=seller_shop)).distinct().order_by('-created_at')
    elif seller_shop:
        inquiries_qs = Inquiry.objects.filter(shop=seller_shop).order_by('-created_at')
    else:
        inquiries_qs = Inquiry.objects.none()
    inquiries_count = inquiries_qs.count()
    pending_inquiries_count = inquiries_qs.filter(status='Pending').count()
    server_inquiries_json = json.dumps([inq.to_dict() for inq in inquiries_qs[:10]])

    sub_plan = (seller_shop.subscription_plan if seller_shop and seller_shop.subscription_plan else 'free').lower()
    free_limit = 10
    free_used = min(total_shoes_count, free_limit)
    free_pct = min(100, int((total_shoes_count / free_limit) * 100)) if free_limit else 0
    is_free_limit_reached = (sub_plan == 'free' and total_shoes_count >= free_limit)
    subscribers_count = seller_shop.subscribers.count() if seller_shop and hasattr(seller_shop, 'subscribers') else 0

    # Financials & Vendor Payouts Ledger (synced with real order items)
    from decimal import Decimal
    from seller.models import VendorPayout
    payouts_qs = VendorPayout.objects.filter(shop=seller_shop).order_by('-requested_at') if seller_shop else []
    total_paid_out = float(sum(p.net_payout for p in payouts_qs if p.status == 'Completed')) if payouts_qs else 0.0
    pending_payouts = float(sum(p.net_payout for p in payouts_qs if p.status in ('Pending', 'Processing'))) if payouts_qs else 0.0

    if seller_shop:
        valid_sold_items = seller_order_items.exclude(order__status='Cancelled')
        gross_item_sales = float(sum((it.price * it.quantity) for it in valid_sold_items))
        comm_rate = 8.0
        if sub_plan in ('premium', 'growth', 'growth_pro'):
            comm_rate = 5.0
        elif sub_plan in ('seller_pro', 'enterprise', 'elite'):
            comm_rate = 2.0
        active_sub = seller_shop.subscriptions.filter(status='active').first() if hasattr(seller_shop, 'subscriptions') else None
        if active_sub and active_sub.plan:
            comm_rate = float(active_sub.plan.commission_rate)
        net_calc = round(gross_item_sales * (1.0 - (comm_rate / 100.0)), 2)
        total_earnings = max(float(seller_shop.total_earnings or 0), net_calc)
        available_balance = max(0.0, round(total_earnings - total_paid_out - pending_payouts, 2))
        if float(seller_shop.available_balance or 0) != available_balance or float(seller_shop.total_earnings or 0) != total_earnings:
            seller_shop.available_balance = Decimal(str(available_balance))
            seller_shop.total_earnings = Decimal(str(total_earnings))
            seller_shop.save(update_fields=['available_balance', 'total_earnings'])
    else:
        available_balance = 0.0
        total_earnings = 0.0

    context = {
        'seller_user': user,
        'seller_shop': seller_shop,
        'subscription_plan': sub_plan,
        'free_plan_limit': free_limit,
        'free_plan_used': free_used,
        'free_plan_pct': free_pct,
        'is_free_plan_limit_reached': is_free_limit_reached,
        'shop_subscribers_count': subscribers_count,
        'available_balance': available_balance,
        'total_earnings': total_earnings,
        'total_paid_out': total_paid_out,
        'pending_payouts': pending_payouts,
        'has_bank_details': bool(seller_shop and (seller_shop.payout_upi_id or seller_shop.payout_account_number)),
        'vendor_payouts': payouts_qs[:10],
        'user_name': user_name or 'Seller',
        'user_email': user_email or '',
        'user_role': user_role,
        'store_name': store_name,
        'store_initials': store_initials,
        'is_verified_seller': is_verified_seller,
        # Database Metrics
        'active_catalog_count': total_shoes_count,
        'published_catalog_count': published_count,
        'low_stock_count': low_stock_count,
        'total_inventory_val': total_inventory_val,
        'gross_revenue': float(gross_revenue),
        'dispatched_orders': dispatched_count,
        'inquiries_count': inquiries_count,
        'pending_inquiries_count': pending_inquiries_count,
        'views_status': 'Live',
        'commission_savings': commission_savings,
        'pipeline_pack_count': pack_count,
        'pipeline_awaiting_count': awaiting_count,
        'pipeline_transit_count': transit_count,
        'pipeline_delivered_count': delivered_count,
        'recent_shoes': shoes_qs.order_by('-created_at')[:5],
        'recent_orders': seller_orders[:5],
        'recent_inquiries': inquiries_qs[:5],
        'server_shoes_json': server_shoes_json,
        'server_orders_json': server_orders_json,
        'server_inquiries_json': server_inquiries_json,
    }
    return render(request, 'seller-dashboard.html', context)


@seller_required
def seller_products_view(request):
    """Render the seller shoe inventory and management page with real database items, search, and filters."""
    user_id = request.session.get('user_id')
    user = None
    if user_id:
        user = User.objects.filter(id=user_id).first()

    user_name = request.session.get('user_name') or (user.name if user else '')
    user_email = request.session.get('user_email') or (user.email if user else '')
    seller_shop = None
    if user:
        seller_shop = getattr(user, 'shop', None)
        if not seller_shop:
            default_shop_name = user_name if (user_name and any(term in user_name.lower() for term in ['store', 'vault', 'boutique', 'shop'])) else (f"{user_name}'s Boutique" if user_name else "My ListedShoes Store")
            seller_shop, _ = Shop.objects.get_or_create(
                owner=user,
                defaults={
                    'name': default_shop_name,
                    'description': f"Verified authentic collectible footwear and curated sneaker archive by {default_shop_name}.",
                    'location': getattr(user, 'address', '') or 'Mumbai, India',
                    'contact_email': user_email,
                    'contact_phone': getattr(user, 'phone', '') or '',
                }
            )
    else:
        seller_shop = Shop.objects.first()

    if user:
        base_shoes = Shoe.objects.filter(Q(seller=user) | Q(shop=seller_shop)).distinct().order_by('-created_at')
    else:
        base_shoes = Shoe.objects.filter(shop=seller_shop).order_by('-created_at') if seller_shop else Shoe.objects.none()

    # Distinct brands & categories from database for filter dropdowns
    distinct_brands = sorted(list(set(b for b in base_shoes.values_list('brand', flat=True) if b)))
    distinct_categories = sorted(list(set(c for c in base_shoes.values_list('category', flat=True) if c)))

    # Filtering & Searching
    shoes = base_shoes
    search_q = request.GET.get('search', '').strip()
    brand_q = request.GET.get('brand', '').strip()
    cat_q = request.GET.get('category', '').strip()
    status_q = request.GET.get('status', '').strip().lower()
    sort_q = request.GET.get('sort', 'newest').strip().lower()

    if search_q:
        shoes = shoes.filter(
            Q(name__icontains=search_q) |
            Q(brand__icontains=search_q) |
            Q(sku__icontains=search_q) |
            Q(colorway__icontains=search_q) |
            Q(model__icontains=search_q)
        )

    if brand_q and brand_q != 'all':
        shoes = shoes.filter(brand__iexact=brand_q)

    if cat_q and cat_q != 'all':
        shoes = shoes.filter(category__iexact=cat_q)

    if status_q == 'published':
        shoes = shoes.filter(is_published=True)
    elif status_q == 'draft':
        shoes = shoes.filter(is_published=False)
    elif status_q == 'low-stock':
        shoes = shoes.filter(stock__lte=3)

    # Sorting
    if sort_q == 'price-desc':
        shoes = shoes.order_by('-price')
    elif sort_q == 'price-asc':
        shoes = shoes.order_by('price')
    elif sort_q == 'stock-asc':
        shoes = shoes.order_by('stock')
    elif sort_q == 'stock-desc':
        shoes = shoes.order_by('-stock')
    elif sort_q == 'name-asc':
        shoes = shoes.order_by('name')
    else:
        shoes = shoes.order_by('-created_at')

    # Base KPIs
    total_count = base_shoes.count()
    published_count = base_shoes.filter(is_published=True).count()
    drafts_count = base_shoes.filter(is_published=False).count()
    low_stock_count = base_shoes.filter(stock__lte=3).count()
    total_val = sum(float(s.price) * s.stock for s in base_shoes)

    # Return AJAX JSON if requested
    if request.headers.get('x-requested-with') == 'XMLHttpRequest' or request.GET.get('format') == 'json':
        return JsonResponse({
            'status': 'success',
            'shoes': [s.to_dict() for s in shoes],
            'filtered_count': shoes.count(),
            'counts': {
                'total': total_count,
                'published': published_count,
                'drafts': drafts_count,
                'low_stock': low_stock_count,
                'total_val': total_val,
                'total_val_formatted': f"₹{total_val:,.0f}"
            }
        })

    if seller_shop and seller_shop.name:
        store_name = seller_shop.name
    elif user_name:
        store_name = user_name if any(term in user_name.lower() for term in ['store', 'vault', 'boutique', 'shop']) else f"{user_name}'s Boutique"
    else:
        store_name = 'Sneaker Vault'

    store_initials = 'LS'
    if store_name:
        words = [w for w in store_name.replace('(', '').replace(')', '').split() if w]
        if len(words) >= 2:
            store_initials = f"{words[0][0]}{words[1][0]}".upper()
        elif len(words) == 1 and len(words[0]) >= 2:
            store_initials = words[0][:2].upper()
        elif len(words) == 1:
            store_initials = words[0][0].upper()

    # Store Profile & Subscription Plan details
    sub_plan = (seller_shop.subscription_plan if seller_shop and seller_shop.subscription_plan else 'free').lower()
    free_limit = 10
    free_used = min(total_count, free_limit)
    free_pct = min(100, int((total_count / free_limit) * 100)) if free_limit else 0
    is_free_limit_reached = (sub_plan == 'free' and total_count >= free_limit)
    
    # Live badges for sidebar navigation
    pending_inquiries_count = Inquiry.objects.filter(Q(seller=user) | Q(shop=seller_shop), status='Pending').distinct().count() if user else 0
    if user or seller_shop:
        item_q = Q()
        if user:
            item_q |= Q(seller=user) | Q(shoe__seller=user)
        if seller_shop:
            item_q |= Q(shoe__shop=seller_shop)
        pipeline_pack_count = Order.objects.filter(items__in=OrderItem.objects.filter(item_q), status__in=['Pending', 'Confirmed']).distinct().count()
    else:
        pipeline_pack_count = 0

    context = {
        'shoes': shoes,
        'shoes_count': shoes.count(),
        'total_count': total_count,
        'published_count': published_count,
        'drafts_count': drafts_count,
        'low_stock_count': low_stock_count,
        'total_valuation': total_val,
        'total_valuation_formatted': f"{total_val:,.0f}",
        'distinct_brands': distinct_brands,
        'distinct_categories': distinct_categories,
        'current_search': search_q,
        'current_brand': brand_q,
        'current_category': cat_q,
        'current_status': status_q,
        'current_sort': sort_q,
        'seller_user': user,
        'seller_shop': seller_shop,
        'subscription_plan': sub_plan,
        'free_plan_limit': free_limit,
        'free_plan_used': free_used,
        'free_plan_pct': free_pct,
        'is_free_plan_limit_reached': is_free_limit_reached,
        'pending_inquiries_count': pending_inquiries_count,
        'pipeline_pack_count': pipeline_pack_count,
        'store_name': store_name,
        'store_initials': store_initials,
        'is_verified_seller': True,
        'server_shoes_json': json.dumps([s.to_dict() for s in base_shoes]),
    }
    return render(request, 'seller-products.html', context)



@seller_required
def add_shoe_view(request):
    """Handle GET to render studio form and POST to save a new shoe listing."""
    seller_user = get_logged_in_user(request)

    brands = Brand.objects.filter(is_active=True).order_by('name')
    categories = Category.objects.filter(is_active=True).order_by('name')

    if request.method == 'POST':
        name = request.POST.get('name', '').strip()
        brand_name = request.POST.get('brand', '').strip()
        model = request.POST.get('model', '').strip() or name
        colorway = request.POST.get('colorway', '').strip()
        category_name = request.POST.get('category', 'Sneakers').strip()
        condition = request.POST.get('condition', 'New').strip()
        sizes = request.POST.get('sizes', '').strip() or 'UK 8, UK 9, UK 10'
        stock = request.POST.get('stock', 1)
        sku = request.POST.get('sku', '').strip()
        price = request.POST.get('price', 0)
        retail_price = request.POST.get('retail_price')
        image_url = request.POST.get('image_url', '').strip()
        description = request.POST.get('description', '').strip()

        # Validation
        if not name or not price:
            if request.headers.get('x-requested-with') == 'XMLHttpRequest':
                return JsonResponse({'status': 'error', 'message': 'Product title and price are required.'}, status=400)
            messages.error(request, 'Product title and price are required.')
            return render(request, 'add-shoe.html', {'brands': brands, 'categories': categories, 'is_edit': False, 'seller_user': seller_user})

        try:
            price_val = float(price)
        except ValueError:
            price_val = 0.0

        retail_val = None
        if retail_price:
            try:
                retail_val = float(retail_price)
            except ValueError:
                retail_val = None

        try:
            stock_val = int(stock)
        except ValueError:
            stock_val = 1

        # Resolve or create Brand safely
        brand_obj = None
        if brand_name:
            brand_obj = Brand.objects.filter(name__iexact=brand_name).first()
            if not brand_obj:
                b_slug = slugify(brand_name) or 'brand'
                brand_obj = Brand.objects.filter(slug=b_slug).first()
                if not brand_obj:
                    brand_obj = Brand.objects.create(name=brand_name, slug=b_slug)

        # Resolve Category
        cat_obj = Category.objects.filter(name__iexact=category_name).first()

        # Resolve or create Shop for seller
        shop_obj = None
        if seller_user:
            shop_obj = getattr(seller_user, 'shop', None)
            if not shop_obj:
                shop_name = f"{seller_user.name}'s Footwear Boutique"
                shop_obj, _ = Shop.objects.get_or_create(
                    owner=seller_user,
                    defaults={
                        'name': shop_name,
                        'description': f"Official boutique of {seller_user.name} on ListedShoes.",
                        'location': getattr(seller_user, 'address', '') or 'India'
                    }
                )

        # SaaS Subscription Plan Quota Check
        if shop_obj:
            quota = shop_obj.shoe_quota_limit
            if quota is not None:
                current_shoe_count = Shoe.objects.filter(shop=shop_obj).count()
                if current_shoe_count >= quota:
                    err_msg = f"Subscription Limit Reached: Your current '{shop_obj.subscription_plan.title()}' plan allows a maximum of {quota} active shoe listings. Please upgrade your subscription plan to list more inventory."
                    if request.headers.get('x-requested-with') == 'XMLHttpRequest':
                        return JsonResponse({'status': 'quota_exceeded', 'message': err_msg, 'upgrade_url': '/en/pricing/'}, status=403)
                    messages.warning(request, err_msg)
                    return redirect('pricing')

        shoe = Shoe.objects.create(
            seller=seller_user,
            shop=shop_obj,
            brand_ref=brand_obj,
            category_ref=cat_obj,
            name=name,
            brand=brand_name,
            model=model,
            colorway=colorway,
            category=category_name,
            condition=condition,
            sizes=sizes,
            stock=stock_val,
            sku=sku,
            price=price_val,
            retail_price=retail_val,
            image_url=image_url,
            description=description,
            is_published=True,
        )

        if 'image' in request.FILES:
            shoe.image = request.FILES['image']
            shoe.save()

        # Create ShoeVariants for sizes
        size_items = [s.strip() for s in sizes.split(',') if s.strip()]
        if not size_items:
            size_items = ['UK 8']
        per_size_stock = max(1, stock_val // len(size_items))
        for sz in size_items:
            clean_sz = sz if ('UK' in sz or 'US' in sz) else f"UK {sz}"
            ShoeVariant.objects.create(
                shoe=shoe,
                size=clean_sz,
                colour=colorway,
                sku=f"{sku or 'LS'}-{clean_sz}".replace(' ', ''),
                price=price_val,
                stock=per_size_stock,
                is_active=True
            )

        # Handle AJAX response if submitted via fetch
        if request.headers.get('x-requested-with') == 'XMLHttpRequest':
            return JsonResponse({
                'status': 'success',
                'message': f'Shoe "{name}" added successfully with {len(size_items)} variants!',
                'shoe_id': shoe.id,
                'shoe': shoe.to_dict(),
                'redirect_url': '/en/seller-products/'
            })

        messages.success(request, f'Listing for "{name}" was successfully published!')
        return redirect('seller_products')

    seller_shop = getattr(seller_user, 'shop', None) if seller_user else None
    if seller_user:
        shoes_qs = Shoe.objects.filter(Q(seller=seller_user) | Q(shop=seller_shop)).distinct()
        item_q = Q(seller=seller_user) | Q(shoe__seller=seller_user)
        if seller_shop:
            item_q |= Q(shoe__shop=seller_shop)
        seller_orders = Order.objects.filter(items__in=OrderItem.objects.filter(item_q)).distinct()
        inquiries_qs = Inquiry.objects.filter(Q(seller=seller_user) | Q(shop=seller_shop)).distinct()
    else:
        shoes_qs = Shoe.objects.none()
        seller_orders = Order.objects.none()
        inquiries_qs = Inquiry.objects.none()

    store_name = seller_shop.name if seller_shop else (seller_user.name if seller_user else 'Listed Boutique')
    store_initials = "LS"
    if store_name:
        words = store_name.split()
        if len(words) >= 2:
            store_initials = f"{words[0][0]}{words[1][0]}".upper()
        else:
            store_initials = store_name[:2].upper()

    context = {
        'brands': brands,
        'categories': categories,
        'is_edit': False,
        'seller_user': seller_user,
        'seller_shop': seller_shop,
        'store_name': store_name,
        'store_initials': store_initials,
        'active_catalog_count': shoes_qs.count(),
        'pipeline_pack_count': seller_orders.filter(status__in=['Pending', 'Confirmed']).count(),
        'pending_inquiries_count': inquiries_qs.filter(status='Pending').count(),
    }
    return render(request, 'add-shoe.html', context)


@seller_required
@require_POST
def delete_shoe_view(request, shoe_id):
    """Delete a shoe by ID (only owner seller or admin)."""
    user = get_logged_in_user(request)
    shoe = get_object_or_404(Shoe, id=shoe_id)
    if not seller_owns_shoe(user, shoe):
        if request.headers.get('x-requested-with') == 'XMLHttpRequest':
            return JsonResponse({'status': 'error', 'message': 'You can only delete your own shoes.'}, status=403)
        messages.error(request, 'Access denied: you do not own this shoe listing.')
        return redirect('seller_products')
    shoe_name = shoe.name
    shoe.delete()

    if request.headers.get('x-requested-with') == 'XMLHttpRequest':
        return JsonResponse({'status': 'success', 'message': f'"{shoe_name}" has been deleted.'})

    messages.success(request, f'"{shoe_name}" was successfully removed from inventory.')
    return redirect('seller_products')


@seller_required
@require_POST
def toggle_shoe_view(request, shoe_id):
    """Toggle is_published status of a shoe (only owner seller or admin)."""
    user = get_logged_in_user(request)
    shoe = get_object_or_404(Shoe, id=shoe_id)
    if not seller_owns_shoe(user, shoe):
        if request.headers.get('x-requested-with') == 'XMLHttpRequest':
            return JsonResponse({'status': 'error', 'message': 'You can only update your own shoes.'}, status=403)
        messages.error(request, 'Access denied: you do not own this shoe listing.')
        return redirect('seller_products')
    shoe.is_published = not shoe.is_published
    shoe.save()

    status_str = "published" if shoe.is_published else "unpublished (draft)"
    if request.headers.get('x-requested-with') == 'XMLHttpRequest':
        return JsonResponse({
            'status': 'success',
            'is_published': shoe.is_published,
            'message': f'"{shoe.name}" is now {status_str}.'
        })

    messages.success(request, f'"{shoe.name}" is now {status_str}.')
    return redirect('seller_products')


@seller_required
@require_POST
def update_stock_view(request, shoe_id):
    """Update shoe stock quantity (only owner seller or admin)."""
    user = get_logged_in_user(request)
    shoe = get_object_or_404(Shoe, id=shoe_id)
    if not seller_owns_shoe(user, shoe):
        return JsonResponse({'status': 'error', 'message': 'You can only update stock for your own shoes.'}, status=403)
    new_stock = request.POST.get('stock')
    if new_stock is not None:
        try:
            shoe.stock = max(0, int(new_stock))
            shoe.save()
            return JsonResponse({'status': 'success', 'new_stock': shoe.stock})
        except ValueError:
            return JsonResponse({'status': 'error', 'message': 'Invalid stock value.'}, status=400)
    return JsonResponse({'status': 'error', 'message': 'Stock parameter missing.'}, status=400)


@seller_required
@require_POST
def update_shoe_view(request, shoe_id):
    """AJAX quick update for shoe details from seller inventory modal (only owner seller or admin)."""
    user = get_logged_in_user(request)
    shoe = get_object_or_404(Shoe, id=shoe_id)
    if not seller_owns_shoe(user, shoe):
        return JsonResponse({'status': 'error', 'message': 'You can only edit your own shoes.'}, status=403)

    name = request.POST.get('name', '').strip()
    price = request.POST.get('price')
    retail_price = request.POST.get('retail_price')
    stock = request.POST.get('stock')
    colorway = request.POST.get('colorway', '').strip()
    category = request.POST.get('category', '').strip()
    condition = request.POST.get('condition', '').strip()
    is_published = request.POST.get('is_published')

    if name:
        shoe.name = name
    if price is not None:
        try:
            shoe.price = max(0.0, float(price))
        except ValueError:
            pass
    if retail_price:
        try:
            shoe.retail_price = max(0.0, float(retail_price))
        except ValueError:
            pass
    if stock is not None:
        try:
            shoe.stock = max(0, int(stock))
        except ValueError:
            pass
    if colorway:
        shoe.colorway = colorway
    if category:
        shoe.category = category
    if condition:
        shoe.condition = condition
    if is_published is not None:
        shoe.is_published = (str(is_published).lower() in ('true', '1', 'yes'))

    shoe.save()

    return JsonResponse({
        'status': 'success',
        'message': f'"{shoe.name}" was successfully updated.',
        'shoe': shoe.to_dict()
    })


@seller_required
@require_POST
def batch_shoe_action_view(request):
    """Handle batch actions (publish, unpublish, delete) on multiple shoes owned by the seller."""
    user = get_logged_in_user(request)
    try:
        data = json.loads(request.body.decode('utf-8'))
    except Exception:
        data = request.POST

    action = data.get('action', '').strip().lower()
    raw_ids = data.get('ids', [])
    if isinstance(raw_ids, str):
        try:
            raw_ids = json.loads(raw_ids)
        except Exception:
            raw_ids = [i.strip() for i in raw_ids.split(',') if i.strip()]

    shoe_ids = []
    for item in raw_ids:
        cleaned = str(item).replace('db-', '').strip()
        if cleaned.isdigit():
            shoe_ids.append(int(cleaned))

    if not shoe_ids:
        return JsonResponse({'status': 'error', 'message': 'No valid shoe listings selected.'}, status=400)

    # Restrict batch updates to the logged-in seller's own shoes (Admin can edit all)
    target_qs = Shoe.objects.filter(id__in=shoe_ids)
    if user and str(user.role).lower() != 'admin':
        seller_shop = getattr(user, 'shop', None)
        target_qs = target_qs.filter(Q(seller=user) | Q(shop=seller_shop)).distinct()
    affected_count = target_qs.count()

    if action == 'publish':
        target_qs.update(is_published=True)
        msg = f'Successfully published {affected_count} listings live to the marketplace.'
    elif action == 'unpublish':
        target_qs.update(is_published=False)
        msg = f'Successfully converted {affected_count} listings to drafts.'
    elif action == 'delete':
        target_qs.delete()
        msg = f'Permanently deleted {affected_count} listings from inventory.'
    else:
        return JsonResponse({'status': 'error', 'message': f'Invalid batch action: {action}'}, status=400)

    # Return refreshed catalog counts
    user_id = request.session.get('user_id')
    user = User.objects.filter(id=user_id).first() if user_id else None
    seller_shop = getattr(user, 'shop', None) if user else None
    base_qs = Shoe.objects.filter(Q(seller=user) | Q(shop=seller_shop)).distinct() if user else Shoe.objects.none()

    return JsonResponse({
        'status': 'success',
        'action': action,
        'message': msg,
        'affected_count': affected_count,
        'counts': {
            'total': base_qs.count(),
            'published': base_qs.filter(is_published=True).count(),
            'drafts': base_qs.filter(is_published=False).count(),
            'low_stock': base_qs.filter(stock__lte=3).count(),
        }
    })


@seller_required
def export_inventory_csv_view(request):
    """Export complete seller footwear inventory directly as a clean, downloadable CSV."""
    user_id = request.session.get('user_id')
    user = User.objects.filter(id=user_id).first() if user_id else None
    seller_shop = getattr(user, 'shop', None) if user else None
    if user:
        shoes = Shoe.objects.filter(Q(seller=user) | Q(shop=seller_shop)).distinct().order_by('-created_at')
    else:
        shoes = Shoe.objects.none()

    response = HttpResponse(content_type='text/csv; charset=utf-8')
    today_str = datetime.now().strftime('%Y-%m-%d')
    response['Content-Disposition'] = f'attachment; filename="listedshoes_inventory_{today_str}.csv"'

    writer = csv.writer(response)
    writer.writerow([
        'ID', 'SKU', 'Title', 'Brand', 'Model', 'Colorway',
        'Category', 'Condition', 'Sizes', 'Stock', 'Selling Price (INR)',
        'Retail Price (INR)', 'Status', 'Created Date'
    ])

    for s in shoes:
        writer.writerow([
            s.id,
            s.sku or f'LS-{s.id:04d}',
            s.name,
            s.brand,
            s.model,
            s.colorway,
            s.category,
            s.condition,
            s.sizes,
            s.stock,
            float(s.price),
            float(s.retail_price) if s.retail_price else '',
            'Published' if s.is_published else 'Draft',
            s.created_at.strftime('%Y-%m-%d %H:%M') if s.created_at else ''
        ])

    return response



@seller_required
def edit_shoe_view(request, shoe_id):
    """Render full edit studio form and handle POST update for existing shoe (owner/admin only)."""
    user = get_logged_in_user(request)
    shoe = get_object_or_404(Shoe, id=shoe_id)
    if not seller_owns_shoe(user, shoe):
        messages.error(request, 'Access denied: you can only edit your own shoe listings.')
        return redirect('seller_products')

    if request.method == 'POST':
        name = request.POST.get('name', '').strip()
        brand = request.POST.get('brand', '').strip()
        model = request.POST.get('model', '').strip() or name
        colorway = request.POST.get('colorway', '').strip()
        category = request.POST.get('category', 'Sneakers').strip()
        condition = request.POST.get('condition', 'New').strip()
        sizes = request.POST.get('sizes', '').strip() or shoe.sizes
        stock = request.POST.get('stock')
        sku = request.POST.get('sku', '').strip()
        price = request.POST.get('price')
        retail_price = request.POST.get('retail_price')
        image_url = request.POST.get('image_url', '').strip()
        description = request.POST.get('description', '').strip()

        if not name or not price:
            messages.error(request, 'Product title and price are required.')
            return render(request, 'add-shoe.html', {'shoe': shoe, 'is_edit': True})

        try:
            price_val = float(price)
        except ValueError:
            price_val = float(shoe.price)

        retail_val = None
        if retail_price:
            try:
                retail_val = float(retail_price)
            except ValueError:
                retail_val = None

        try:
            stock_val = int(stock)
        except (ValueError, TypeError):
            stock_val = shoe.stock

        shoe.name = name
        shoe.brand = brand
        shoe.model = model
        shoe.colorway = colorway
        shoe.category = category
        shoe.condition = condition
        shoe.sizes = sizes
        shoe.stock = stock_val
        shoe.sku = sku
        shoe.price = price_val
        shoe.retail_price = retail_val
        if image_url:
            shoe.image_url = image_url
        shoe.description = description

        if 'image' in request.FILES:
            shoe.image = request.FILES['image']

        shoe.save()

        if request.headers.get('x-requested-with') == 'XMLHttpRequest':
            return JsonResponse({
                'status': 'success',
                'message': f'Listing for "{shoe.name}" was successfully updated!',
                'shoe_id': shoe.id,
                'shoe': shoe.to_dict(),
                'redirect_url': '/en/seller-products/'
            })

        messages.success(request, f'Listing for "{shoe.name}" was successfully updated!')
        return redirect('seller_products')

    seller_user = shoe.seller or User.objects.filter(role='seller').first()
    seller_shop = getattr(seller_user, 'shop', None) if seller_user else None
    if seller_user:
        shoes_qs = Shoe.objects.filter(Q(seller=seller_user) | Q(shop=seller_shop)).distinct()
        item_q = Q(seller=seller_user) | Q(shoe__seller=seller_user)
        if seller_shop:
            item_q |= Q(shoe__shop=seller_shop)
        seller_orders = Order.objects.filter(items__in=OrderItem.objects.filter(item_q)).distinct()
        inquiries_qs = Inquiry.objects.filter(Q(seller=seller_user) | Q(shop=seller_shop)).distinct()
    else:
        shoes_qs = Shoe.objects.none()
        seller_orders = Order.objects.none()
        inquiries_qs = Inquiry.objects.none()

    store_name = seller_shop.name if seller_shop else (seller_user.name if seller_user else 'Listed Boutique')
    store_initials = "LS"
    if store_name:
        words = store_name.split()
        if len(words) >= 2:
            store_initials = f"{words[0][0]}{words[1][0]}".upper()
        else:
            store_initials = store_name[:2].upper()

    context = {
        'shoe': shoe,
        'brands': Brand.objects.filter(is_active=True).order_by('name'),
        'categories': Category.objects.filter(is_active=True).order_by('name'),
        'is_edit': True,
        'seller_user': seller_user,
        'seller_shop': seller_shop,
        'store_name': store_name,
        'store_initials': store_initials,
        'active_catalog_count': shoes_qs.count(),
        'pipeline_pack_count': seller_orders.filter(status__in=['Pending', 'Confirmed']).count(),
        'pending_inquiries_count': inquiries_qs.filter(status='Pending').count(),
    }
    return render(request, 'add-shoe.html', context)


@seller_required
@require_POST
def update_order_status_view(request, order_id):
    """API endpoint allowing seller/merchant to update order shipping/fulfillment status."""
    user = get_logged_in_user(request)
    try:
        data = json.loads(request.body.decode('utf-8'))
        new_status = data.get('status', '').strip()
    except Exception:
        data = request.POST
        new_status = request.POST.get('status', '').strip()

    valid_statuses = ['Confirmed', 'Processing', 'Dispatched', 'Delivered', 'Cancelled', 'Return Requested', 'Returned']
    if new_status not in valid_statuses:
        return JsonResponse({'status': 'error', 'message': f'Invalid status. Allowed: {valid_statuses}'}, status=400)

    order = Order.objects.filter(order_id=order_id).first()
    if not order:
        return JsonResponse({'status': 'error', 'message': 'Order not found.'}, status=404)

    if not seller_owns_order(user, order):
        return JsonResponse({'status': 'error', 'message': 'Access denied: this order does not belong to your store.'}, status=403)

    old_status = order.status
    if new_status != old_status:
        from django.utils import timezone
        from admin_site.views import _restore_order_inventory
        if new_status == 'Cancelled' and old_status not in ('Cancelled', 'Returned'):
            _restore_order_inventory(order)
            order.cancelled_at = timezone.now()
            order.cancellation_reason = data.get('cancellation_reason') or 'Cancelled by Merchant'
            if order.payment_status == 'Paid':
                order.payment_status = 'Refund Initiated'
        elif new_status == 'Returned' and old_status != 'Returned':
            if old_status != 'Cancelled':
                _restore_order_inventory(order)
            order.return_status = 'Completed'
            if order.payment_status in ('Paid', 'Refund Initiated'):
                order.payment_status = 'Refunded'

    order.status = new_status
    order.save()

    # Send status update email to customer with tracking link and invoice
    if old_status != new_status:
        try:
            from admin_site.emails import send_order_status_update_email_async
            send_order_status_update_email_async(order, new_status, domain=request.get_host())
        except Exception:
            pass

    return JsonResponse({
        'status': 'success',
        'message': f'Order #{order.order_id} status updated to {new_status}.',
        'order_id': order.order_id,
        'new_status': new_status,
        'payment_status': order.payment_status,
        'return_status': order.return_status,
    })


@seller_required
@require_POST
def update_shop_profile_view(request):
    """Allow the logged-in seller to create or update their OWN Shop / Boutique storefront profile."""
    seller_user = get_logged_in_user(request)
    if not seller_user:
        return JsonResponse({'status': 'error', 'message': 'Seller account not found.'}, status=401)

    is_json = 'application/json' in (request.content_type or '')
    if is_json and request.body:
        try:
            data = json.loads(request.body.decode('utf-8'))
        except Exception:
            data = request.POST
    else:
        data = request.POST

    shop, _ = Shop.objects.get_or_create(
        owner=seller_user,
        defaults={
            'name': f"{seller_user.name}'s Boutique",
            'location': getattr(seller_user, 'address', '') or 'Mumbai, India',
            'contact_email': seller_user.email or '',
            'contact_phone': getattr(seller_user, 'phone', '') or '',
        }
    )

    name = str(data.get('name', '')).strip()
    description = str(data.get('description', '')).strip()
    location = str(data.get('location', '')).strip()
    contact_email = str(data.get('contact_email', '')).strip()
    contact_phone = str(data.get('contact_phone', '')).strip()
    logo_url = str(data.get('logo_url', '')).strip()
    banner_url = str(data.get('banner_url', '')).strip()

    if name:
        shop.name = name
    if 'description' in data:
        shop.description = description
    if location:
        shop.location = location
    if 'contact_email' in data:
        shop.contact_email = contact_email
    if 'contact_phone' in data:
        if contact_phone:
            clean_cp = re.sub(r'[^0-9]', '', contact_phone)
            if len(clean_cp) != 10 or not re.match(r"^[0-9]{10}$", contact_phone):
                return JsonResponse({'status': 'error', 'message': 'Contact Phone must be exactly 10 digits (numbers only).'}, status=400)
            shop.contact_phone = clean_cp
        else:
            shop.contact_phone = ''
    if 'logo_url' in data:
        shop.logo_url = logo_url
    if 'banner_url' in data:
        shop.banner_url = banner_url

    if 'subscription_plan' in data:
        plan_val = str(data.get('subscription_plan', '')).strip().lower()
        if plan_val in ('free', 'premium', 'seller_shopping', 'seller_pro'):
            shop.subscription_plan = plan_val

    if 'visibility' in data:
        vis_val = str(data.get('visibility', '')).strip().lower()
        if vis_val in ('public', 'pin', 'private'):
            shop.visibility = vis_val

    if 'access_pin' in data:
        shop.access_pin = str(data.get('access_pin', '')).strip()

    if 'allow_counter_offers' in data:
        raw_co = data.get('allow_counter_offers')
        shop.allow_counter_offers = str(raw_co).lower() in ('true', '1', 'yes', 'on')

    if 'logo' in request.FILES:
        shop.logo = request.FILES['logo']
    if 'banner' in request.FILES:
        shop.banner = request.FILES['banner']

    shop.save()

    if request.headers.get('x-requested-with') == 'XMLHttpRequest' or is_json:
        return JsonResponse({
            'status': 'success',
            'message': f'Boutique "{shop.name}" settings updated successfully!',
            'shop': shop.to_dict(),
        })

    messages.success(request, f'Boutique "{shop.name}" profile updated successfully!')
    return redirect('seller_dashboard')


@login_required_custom
@require_POST
def reply_inquiry_view(request, inquiry_id):
    """Allow authorized buyer, seller, or admin to send a reply to an inquiry thread."""
    user = get_logged_in_user(request)
    inquiry = get_object_or_404(Inquiry, inquiry_id=inquiry_id)
    if not user_can_access_inquiry(user, inquiry):
        return JsonResponse({'status': 'error', 'message': 'You are not authorized to reply to this inquiry.'}, status=403)

    try:
        data = json.loads(request.body.decode('utf-8'))
    except Exception:
        data = request.POST

    reply_text = data.get('message', '').strip()
    sender_name = data.get('sender_name', '').strip()
    if not sender_name:
        sender_name = getattr(user, 'name', '') if user else (inquiry.buyer_name or 'You')

    if not reply_text:
        return JsonResponse({'status': 'error', 'message': 'Reply message cannot be empty.'}, status=400)

    msg = InquiryMessage.objects.create(
        inquiry=inquiry,
        sender=user,
        sender_name=sender_name,
        message=reply_text
    )

    new_status = data.get('status', '').strip()
    if new_status in ['Pending', 'Responded', 'Closed']:
        inquiry.status = new_status
    else:
        is_merchant = getattr(user, 'role', '') in ['admin', 'seller'] if user else False
        inquiry.status = 'Responded' if is_merchant else 'Pending'

    inquiry.save()

    # Dispatch official email notification to buyer
    is_merchant = getattr(user, 'role', '') in ['admin', 'seller'] if user else True
    if is_merchant and inquiry.buyer_email:
        try:
            from admin_site.emails import send_inquiry_reply_email_async
            send_inquiry_reply_email_async(
                inquiry=inquiry,
                reply_message=reply_text,
                domain=request.get_host() or '127.0.0.1:8000'
            )
        except Exception as mail_err:
            logger.warning(f"Could not queue inquiry reply email: {mail_err}")

    return JsonResponse({
        'status': 'success',
        'message': 'Reply message sent successfully!',
        'reply': msg.to_dict(),
        'inquiry': inquiry.to_dict()
    })


@login_required_custom
@require_POST
def edit_inquiry_view(request, inquiry_id):
    """Allow the inquiry owner or admin to edit an existing inquiry."""
    user = get_logged_in_user(request)
    inquiry = get_object_or_404(Inquiry, inquiry_id=inquiry_id)
    if not user_can_access_inquiry(user, inquiry):
        return JsonResponse({'status': 'error', 'message': 'You are not authorized to edit this inquiry.'}, status=403)

    try:
        data = json.loads(request.body.decode('utf-8'))
    except Exception:
        data = request.POST

    subject = data.get('subject', '').strip()
    message = data.get('message', '').strip()
    phone = data.get('phone', '').strip()

    if not message:
        return JsonResponse({'status': 'error', 'message': 'Inquiry message cannot be empty.'}, status=400)

    if subject:
        inquiry.subject = subject
    inquiry.message = message
    if phone:
        inquiry.buyer_phone = phone

    inquiry.save()

    return JsonResponse({
        'status': 'success',
        'message': f'Inquiry #{inquiry_id} has been updated successfully!',
        'inquiry': inquiry.to_dict()
    })


@login_required_custom
@require_POST
def delete_inquiry_view(request, inquiry_id):
    """Allow the inquiry owner or admin to delete an inquiry."""
    user = get_logged_in_user(request)
    inquiry = get_object_or_404(Inquiry, inquiry_id=inquiry_id)
    if not user_can_access_inquiry(user, inquiry):
        return JsonResponse({'status': 'error', 'message': 'You are not authorized to delete this inquiry.'}, status=403)
    inquiry.delete()

    return JsonResponse({
        'status': 'success',
        'message': f'Inquiry #{inquiry_id} has been permanently deleted.'
    })



# ====================================================================
# DEDICATED SELLER ORDER FULFILLMENT & COURIER DISPATCH HUB
# ====================================================================

@seller_required
def seller_orders_view(request):
    """
    Render the dedicated Seller Orders Fulfillment & Courier Dispatch Hub.
    Allows footwear merchants to:
    - View orders specifically containing their shoes
    - Track fulfillment stages (To Pack, Ready for Courier, In Transit, Delivered)
    - Assign Courier Partner (Delhivery, BlueDart, DTDC, FedEx) & Tracking AWB
    - Generate 1-click printable shipping labels & packing slips
    """
    user_id = request.session.get('user_id')
    user = None
    if user_id:
        user = User.objects.filter(id=user_id).first()

    # Session & User Profile Details
    user_name = request.session.get('user_name') or (user.name if user else '')
    user_email = request.session.get('user_email') or (user.email if user else '')
    user_role = str(request.session.get('role') or (user.role if user else 'seller')).upper()

    seller_shop = None
    if user:
        seller_shop = getattr(user, 'shop', None)
        if not seller_shop:
            seller_shop = Shop.objects.filter(owner=user).first()
        if not seller_shop and str(getattr(user, 'role', '')).lower() in ('seller', 'admin'):
            default_shop_name = user_name if (user_name and any(term in user_name.lower() for term in ['store', 'vault', 'boutique', 'shop'])) else (f"{user_name}'s Boutique" if user_name else "My ListedShoes Store")
            seller_shop, _ = Shop.objects.get_or_create(
                owner=user,
                defaults={
                    'name': default_shop_name,
                    'description': f"Verified authentic collectible footwear and curated sneaker archive by {default_shop_name}.",
                    'location': getattr(user, 'address', '') or 'Mumbai, India',
                    'contact_email': user_email,
                    'contact_phone': getattr(user, 'phone', '') or '',
                }
            )
    if not seller_shop:
        seller_shop = Shop.objects.first()

    store_name = seller_shop.name if seller_shop else (f"{user_name}'s Boutique" if user_name else "Merchant Suite")

    # Store avatar initials
    store_initials = "LS"
    if user_name:
        words = user_name.split()
        if len(words) >= 2:
            store_initials = f"{words[0][0]}{words[1][0]}".upper()
        elif len(words) == 1 and len(words[0]) >= 2:
            store_initials = words[0][:2].upper()
        elif len(words) == 1:
            store_initials = words[0][0].upper()

    # Query orders containing this seller's products
    if user:
        seller_order_items = OrderItem.objects.filter(Q(seller=user) | Q(shoe__seller=user) | Q(shoe__shop=seller_shop))
        orders_qs = Order.objects.filter(items__in=seller_order_items).distinct().order_by('-created_at')
    else:
        orders_qs = Order.objects.none()

    # Status counts for pipeline
    total_orders = orders_qs.count()
    to_pack_count = orders_qs.filter(status__in=['Confirmed', 'Pending']).count()
    ready_to_ship_count = orders_qs.filter(status='Processing').count()
    in_transit_count = orders_qs.filter(status='Dispatched').count()
    delivered_count = orders_qs.filter(status='Delivered').count()

    # Serialize orders for fast search & modal handling
    orders_serialized = []
    for o in orders_qs:
        items_list = []
        for it in o.items.all():
            it_img = it.image
            if not it_img and it.shoe:
                it_img = it.shoe.get_image_url
            if not it_img:
                it_img = 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=400&q=80'
            items_list.append({
                'id': it.id,
                'name': it.name,
                'brand': it.brand,
                'size': it.size,
                'quantity': it.quantity,
                'price': float(it.price or 0),
                'image': it_img,
            })
        orders_serialized.append({
            'id': o.id,
            'order_id': o.order_id,
            'full_name': o.full_name,
            'email': o.email,
            'phone': o.phone,
            'full_address': f"{o.address_line}, {o.city}, {o.state} - {o.pincode}",
            'address_line': o.address_line,
            'city': o.city,
            'state': o.state,
            'pincode': o.pincode,
            'status': o.status,
            'payment_method': o.payment_method,
            'payment_status': o.payment_status,
            'total': float(o.total or 0),
            'courier_partner': o.courier_partner or '',
            'tracking_number': o.tracking_number or '',
            'tracking_url': o.tracking_url or '',
            'created_at': o.created_at.strftime('%d %b %Y, %I:%M %p'),
            'date_short': o.created_at.strftime('%d %b %Y'),
            'items': items_list,
        })

    if user:
        active_catalog_count = Shoe.objects.filter(Q(seller=user) | Q(shop=seller_shop)).distinct().count()
        pending_inquiries_count = Inquiry.objects.filter(Q(seller=user) | Q(shop=seller_shop), status='Pending').distinct().count()
    elif seller_shop:
        active_catalog_count = Shoe.objects.filter(shop=seller_shop).count()
        pending_inquiries_count = Inquiry.objects.filter(shop=seller_shop, status='Pending').count()
    else:
        active_catalog_count = 0
        pending_inquiries_count = 0

    context = {
        'store_name': store_name,
        'store_initials': store_initials,
        'user_name': user_name,
        'user_email': user_email,
        'user_role': user_role,
        'seller_shop': seller_shop,
        'active_catalog_count': active_catalog_count,
        'pending_inquiries_count': pending_inquiries_count,
        'orders': orders_qs,
        'orders_serialized': orders_serialized,
        'server_orders_json': json.dumps(orders_serialized),
        'total_orders': total_orders,
        'to_pack_count': to_pack_count,
        'ready_to_ship_count': ready_to_ship_count,
        'in_transit_count': in_transit_count,
        'delivered_count': delivered_count,
    }
    return render(request, 'seller-orders.html', context)


@seller_required
@require_POST
def seller_fulfill_order_api(request):
    """
    API endpoint for merchant to update fulfillment stage and assign courier tracking details.
    """
    user = get_logged_in_user(request)
    try:
        data = json.loads(request.body.decode('utf-8'))
    except Exception:
        data = request.POST

    order_id = data.get('order_id', '').strip()
    new_status = data.get('status', '').strip()
    courier_partner = data.get('courier_partner', '').strip()
    tracking_number = data.get('tracking_number', '').strip()
    tracking_url = data.get('tracking_url', '').strip()

    if not order_id:
        return JsonResponse({'status': 'error', 'message': 'Order ID is required.'}, status=400)

    clean_id = order_id.replace('#', '').strip()
    order = Order.objects.filter(Q(order_id__iexact=clean_id) | Q(id__iexact=int(clean_id) if clean_id.isdigit() else 0)).first()
    if not order:
        return JsonResponse({'status': 'error', 'message': f'Order #{clean_id} not found.'}, status=404)

    if not seller_owns_order(user, order):
        return JsonResponse({'status': 'error', 'message': 'Access denied: this order does not belong to your store.'}, status=403)

    # Valid statuses
    valid_statuses = ['Confirmed', 'Processing', 'Dispatched', 'Delivered', 'Cancelled']
    if new_status and new_status in valid_statuses:
        old_status = order.status
        order.status = new_status
    else:
        old_status = order.status

    if courier_partner:
        order.courier_partner = courier_partner
    if tracking_number:
        order.tracking_number = tracking_number

    # Auto-generate tracking URL if partner & number provided but url empty
    if tracking_number and not tracking_url:
        cp_lower = courier_partner.lower()
        if 'blue' in cp_lower:
            tracking_url = f"https://www.bluedart.com/tracking?track={tracking_number}"
        elif 'delhivery' in cp_lower:
            tracking_url = f"https://www.delhivery.com/track/package/{tracking_number}"
        elif 'dtdc' in cp_lower:
            tracking_url = f"https://www.dtdc.in/tracking/shipment-tracking.asp?strCnno={tracking_number}"
        elif 'fedex' in cp_lower:
            tracking_url = f"https://www.fedex.com/fedextrack/?trknbr={tracking_number}"
        elif 'shadowfax' in cp_lower:
            tracking_url = f"https://tracker.shadowfax.in/#/track/{tracking_number}"
        elif 'post' in cp_lower:
            tracking_url = "https://www.indiapost.gov.in/_layouts/15/dpt.cpt.tracking/trackconsignment.aspx"
        else:
            tracking_url = f"https://www.google.com/search?q={courier_partner}+{tracking_number}"

    if tracking_url:
        order.tracking_url = tracking_url

    order.save()

    # Trigger customer email & in-app notification when order status changes
    if order.status != old_status and order.user:
        try:
            from admin_site.views import create_user_notification
            create_user_notification(
                user=order.user,
                title=f"Order #{order.order_id} {order.status}",
                message=f"Your order status is now {order.status}" + (f" via {order.courier_partner} ({order.tracking_number})." if order.tracking_number else "."),
                notification_type='order',
                link=f'/en/orders/?track={order.order_id}'
            )
        except Exception:
            pass

    if order.status == 'Dispatched' and old_status != 'Dispatched':
        try:
            from admin_site.emails import send_order_status_update_email_async
            send_order_status_update_email_async(order, 'Dispatched', domain=request.get_host())
        except Exception:
            pass

    return JsonResponse({
        'status': 'success',
        'message': f"Order #{order.order_id} fulfillment updated to {order.status} successfully!",
        'order': {
            'order_id': order.order_id,
            'status': order.status,
            'courier_partner': order.courier_partner,
            'tracking_number': order.tracking_number,
            'tracking_url': order.tracking_url,
        }
    })


@seller_required
def seller_shipping_label_view(request, order_id):
    """
    Render a clean, high-resolution printable Courier Shipping Label & Packing Slip.
    Standard 4x6 / A6 format with cut guidelines, barcode, addresses, items, and fragile handling.
    """
    from django.utils import timezone
    user = get_logged_in_user(request)
    clean_id = str(order_id).replace('#', '').strip()
    order = get_object_or_404(Order, Q(order_id__iexact=clean_id) | Q(id__iexact=int(clean_id) if clean_id.isdigit() else 0))
    if not seller_owns_order(user, order):
        return HttpResponse('Access denied: you do not own this order.', status=403)

    # Determine seller/boutique info
    first_item = order.items.first()
    seller = first_item.seller if first_item else None
    shop = None
    if seller:
        shop = getattr(seller, 'shop', None)
    if not shop:
        shop = Shop.objects.first()

    boutique_name = shop.name if shop else "Listed Shoes Vault"
    boutique_address = shop.location if (shop and shop.location) else "Vault Logistics Center, Mumbai, MH, India"
    boutique_phone = shop.contact_phone if (shop and shop.contact_phone) else "+91 98765 43210"

    context = {
        'order': order,
        'boutique_name': boutique_name,
        'boutique_address': boutique_address,
        'boutique_phone': boutique_phone,
        'print_date': timezone.now().strftime('%d %b %Y, %I:%M %p'),
    }
    return render(request, 'seller-shipping-label.html', context)



# ====================================================================
# SELLER INQUIRIES & PRICE COUNTER-OFFER DESK API
# ====================================================================

@seller_required
@require_POST
def seller_inquiry_action_api(request):
    """
    API endpoint for merchant to handle buyer price inquiries:
    - 'accept': Accepts the buyer's offered price and sets status to 'Accepted'
    - 'decline': Declines the buyer's offer
    - 'counter': Submits a revised counter-offer price with an attached message
    """
    user = get_logged_in_user(request)

    try:
        data = json.loads(request.body.decode('utf-8'))
    except Exception:
        data = request.POST

    inquiry_id = str(data.get('inquiry_id', '')).replace('#', '').strip()
    action = str(data.get('action', '')).strip().lower()
    counter_price = data.get('counter_price')
    reply_message = str(data.get('message', '')).strip()

    if not inquiry_id:
        return JsonResponse({'status': 'error', 'message': 'Inquiry ID is required.'}, status=400)

    inquiry = Inquiry.objects.filter(Q(inquiry_id__iexact=inquiry_id) | Q(id__iexact=int(inquiry_id) if inquiry_id.isdigit() else 0)).first()
    if not inquiry:
        return JsonResponse({'status': 'error', 'message': f'Inquiry #{inquiry_id} not found.'}, status=404)

    if not user_can_access_inquiry(user, inquiry, seller_only=True):
        return JsonResponse({'status': 'error', 'message': 'Access denied: this inquiry does not belong to your store.'}, status=403)

    sender_name = user.name if user else (inquiry.seller.name if inquiry.seller else 'Boutique Merchant')

    if action == 'accept':
        inquiry.status = 'Accepted'
        inquiry.save(update_fields=['status'])
        msg_text = f"Offer Accepted! We have agreed to your price of ₹{int(float(inquiry.offered_price)):,}." if inquiry.offered_price else "Inquiry Accepted! Thank you for reaching out."
        if reply_message:
            msg_text = f"{msg_text} {reply_message}"
        InquiryMessage.objects.create(
            inquiry=inquiry,
            sender=user,
            sender_name=sender_name,
            message=msg_text
        )
        if inquiry.buyer_email:
            try:
                from admin_site.emails import send_inquiry_reply_email_async
                send_inquiry_reply_email_async(
                    inquiry=inquiry,
                    reply_message=msg_text,
                    subject=f"Offer Accepted! [Ref #{inquiry.inquiry_id}] - Listed Shoes",
                    domain=request.get_host() or '127.0.0.1:8000'
                )
            except Exception as mail_err:
                logger.warning(f"Could not queue accept email: {mail_err}")
        return JsonResponse({
            'status': 'success',
            'inquiry_status': 'Accepted',
            'message': f"Offer for #{inquiry.inquiry_id} accepted successfully!",
            'inquiry': inquiry.to_dict()
        })

    elif action == 'decline':
        inquiry.status = 'Declined'
        inquiry.save(update_fields=['status'])
        reason = reply_message if reply_message else "Thank you for your interest, but we are unable to accept this offer at this time."
        InquiryMessage.objects.create(
            inquiry=inquiry,
            sender=user,
            sender_name=sender_name,
            message=reason
        )
        if inquiry.buyer_email:
            try:
                from admin_site.emails import send_inquiry_reply_email_async
                send_inquiry_reply_email_async(
                    inquiry=inquiry,
                    reply_message=reason,
                    subject=f"Inquiry Update [Ref #{inquiry.inquiry_id}] - Listed Shoes",
                    domain=request.get_host() or '127.0.0.1:8000'
                )
            except Exception as mail_err:
                logger.warning(f"Could not queue decline email: {mail_err}")
        return JsonResponse({
            'status': 'success',
            'inquiry_status': 'Declined',
            'message': f"Inquiry #{inquiry.inquiry_id} declined.",
            'inquiry': inquiry.to_dict()
        })

    elif action in ['counter', 'reply']:
        inquiry.status = 'Responded'
        if counter_price:
            try:
                c_val = float(counter_price)
                inquiry.offered_price = c_val
            except Exception:
                pass
        inquiry.save(update_fields=['status', 'offered_price'])

        msg_body = reply_message
        if counter_price and f"₹{counter_price}" not in msg_body:
            msg_body = f"[Counter Offer: ₹{int(float(counter_price)):,}] {msg_body}".strip()

        final_counter_msg = msg_body or "Thank you for your offer. Here is our counter-proposal."
        InquiryMessage.objects.create(
            inquiry=inquiry,
            sender=user,
            sender_name=sender_name,
            message=final_counter_msg
        )
        if inquiry.buyer_email:
            try:
                from admin_site.emails import send_inquiry_reply_email_async
                send_inquiry_reply_email_async(
                    inquiry=inquiry,
                    reply_message=final_counter_msg,
                    subject=f"Counter-Proposal [Ref #{inquiry.inquiry_id}] - Listed Shoes",
                    domain=request.get_host() or '127.0.0.1:8000'
                )
            except Exception as mail_err:
                logger.warning(f"Could not queue counter email: {mail_err}")
        return JsonResponse({
            'status': 'success',
            'inquiry_status': 'Responded',
            'message': f"Counter-offer sent to {inquiry.buyer_name} successfully!",
            'inquiry': inquiry.to_dict()
        })

    else:
        return JsonResponse({'status': 'error', 'message': f'Invalid action: {action}. Allowed: accept, decline, counter.'}, status=400)


# ====================================================================
# SELLER FLASH SALE & PROMOTIONAL PRICING API
# ====================================================================

@seller_required
@require_POST
def seller_apply_discount_api(request):
    """
    API endpoint for seller to set a promotional discount or flash sale price on their own sneaker.
    Automatically maintains retail_price as strikethrough price.
    """
    user = get_logged_in_user(request)
    try:
        data = json.loads(request.body.decode('utf-8'))
    except Exception:
        data = request.POST

    shoe_id = data.get('shoe_id')
    discount_pct = data.get('discount_percent')
    custom_sale_price = data.get('sale_price')

    if not shoe_id:
        return JsonResponse({'status': 'error', 'message': 'Shoe ID is required.'}, status=400)

    clean_id = str(shoe_id).replace('db-', '').strip()
    shoe = Shoe.objects.filter(id=clean_id).first()
    if not shoe:
        return JsonResponse({'status': 'error', 'message': f'Sneaker #{clean_id} not found.'}, status=404)

    if not seller_owns_shoe(user, shoe):
        return JsonResponse({'status': 'error', 'message': 'Access denied: you can only discount your own sneakers.'}, status=403)

    # Original retail price baseline
    orig_price = float(shoe.retail_price) if shoe.retail_price and shoe.retail_price > shoe.price else float(shoe.price)
    shoe.retail_price = orig_price

    if custom_sale_price:
        new_price = float(custom_sale_price)
    elif discount_pct:
        pct = float(discount_pct)
        new_price = round(orig_price * (1.0 - (pct / 100.0)), 2)
    else:
        return JsonResponse({'status': 'error', 'message': 'Either discount_percent or sale_price is required.'}, status=400)

    if new_price <= 0:
        return JsonResponse({'status': 'error', 'message': 'Sale price must be greater than 0.'}, status=400)

    shoe.price = new_price
    shoe.save(update_fields=['price', 'retail_price'])

    pct_off = round(((orig_price - new_price) / orig_price) * 100) if orig_price > new_price else 0

    return JsonResponse({
        'status': 'success',
        'shoe_id': shoe.id,
        'shoe_name': shoe.name,
        'original_price': orig_price,
        'new_price': shoe.price,
        'discount_percent': pct_off,
        'message': f"Promotional sale price ₹{int(shoe.price):,} ({pct_off}% OFF) activated for '{shoe.name}'!"
    })


@seller_required
def seller_inquiries_view(request):
    """
    Render dedicated Seller Price Inquiries & Negotiation Desk.
    Allows merchants to:
    - View all customer price negotiation offers and inquiries
    - Filter by status (Pending, Accepted, Declined) or search by buyer/sneaker
    - Accept offers, issue counter-offers with custom pricing/notes, or decline
    """
    user_id = request.session.get('user_id')
    user = None
    if user_id:
        user = User.objects.filter(id=user_id).first()

    user_name = request.session.get('user_name') or (user.name if user else '')
    user_email = request.session.get('user_email') or (user.email if user else '')
    user_role = str(request.session.get('role') or (user.role if user else 'seller')).upper()

    seller_shop = None
    if user:
        seller_shop = getattr(user, 'shop', None)
        if not seller_shop:
            seller_shop = Shop.objects.filter(owner=user).first()
        if not seller_shop and str(getattr(user, 'role', '')).lower() in ('seller', 'admin'):
            default_shop_name = user_name if (user_name and any(term in user_name.lower() for term in ['store', 'vault', 'boutique', 'shop'])) else (f"{user_name}'s Boutique" if user_name else "My ListedShoes Store")
            seller_shop, _ = Shop.objects.get_or_create(
                owner=user,
                defaults={
                    'name': default_shop_name,
                    'description': f"Verified authentic collectible footwear and curated sneaker archive by {default_shop_name}.",
                    'location': getattr(user, 'address', '') or 'Mumbai, India',
                    'contact_email': user_email,
                    'contact_phone': getattr(user, 'phone', '') or '',
                }
            )
    if not seller_shop:
        seller_shop = Shop.objects.first()

    store_name = seller_shop.name if seller_shop else (f"{user_name}'s Boutique" if user_name else "My ListedShoes Store")

    store_initials = "LS"
    if user_name:
        words = user_name.split()
        if len(words) >= 2:
            store_initials = f"{words[0][0]}{words[1][0]}".upper()
        elif len(words) == 1 and len(words[0]) >= 2:
            store_initials = words[0][:2].upper()
        elif len(words) == 1:
            store_initials = words[0][0].upper()

    is_verified_seller = (user_role == 'SELLER' and bool(user_id))

    # Sidebar Badge counts
    if user:
        shoes_qs = Shoe.objects.filter(Q(seller=user) | Q(shop=seller_shop)).distinct()
    else:
        shoes_qs = Shoe.objects.filter(shop=seller_shop) if seller_shop else Shoe.objects.none()
    active_catalog_count = shoes_qs.count()

    if user or seller_shop:
        item_q = Q()
        if user:
            item_q |= Q(seller=user) | Q(shoe__seller=user)
        if seller_shop:
            item_q |= Q(shoe__shop=seller_shop)
        seller_order_items = OrderItem.objects.filter(item_q)
        seller_orders = Order.objects.filter(items__in=seller_order_items).distinct()
    else:
        seller_orders = Order.objects.none()
    pipeline_pack_count = seller_orders.filter(status__in=['Pending', 'Confirmed']).count()

    # Inquiries queries
    if user:
        inquiries_base = Inquiry.objects.filter(Q(seller=user) | Q(shop=seller_shop)).distinct().order_by('-created_at')
    elif seller_shop:
        inquiries_base = Inquiry.objects.filter(shop=seller_shop).order_by('-created_at')
    else:
        inquiries_base = Inquiry.objects.all().order_by('-created_at')

    total_inquiries_count = inquiries_base.count()
    pending_inquiries_count = inquiries_base.filter(status='Pending').count()
    accepted_inquiries_count = inquiries_base.filter(status='Accepted').count()
    declined_inquiries_count = inquiries_base.filter(status='Declined').count()

    # Search & Filter
    status_filter = request.GET.get('status', 'all').strip()
    search_query = request.GET.get('q', '').strip()

    inquiries_list = inquiries_base
    if status_filter and status_filter.lower() != 'all':
        inquiries_list = inquiries_list.filter(status__iexact=status_filter)

    if search_query:
        inquiries_list = inquiries_list.filter(
            Q(inquiry_id__icontains=search_query) |
            Q(buyer_name__icontains=search_query) |
            Q(buyer_email__icontains=search_query) |
            Q(buyer_phone__icontains=search_query) |
            Q(shoe__name__icontains=search_query) |
            Q(message__icontains=search_query)
        )

    context = {
        'seller_user': user,
        'seller_shop': seller_shop,
        'user_name': user_name or 'Seller',
        'user_email': user_email or '',
        'user_role': user_role,
        'store_name': store_name,
        'store_initials': store_initials,
        'is_verified_seller': is_verified_seller,
        'active_catalog_count': active_catalog_count,
        'pipeline_pack_count': pipeline_pack_count,
        'inquiries_count': total_inquiries_count,
        'pending_inquiries_count': pending_inquiries_count,
        'accepted_inquiries_count': accepted_inquiries_count,
        'declined_inquiries_count': declined_inquiries_count,
        'inquiries': inquiries_list,
        'status_filter': status_filter,
        'search_query': search_query,
    }
    return render(request, 'seller-inquiries.html', context)


@seller_required
def seller_payouts_view(request):
    """
    Render dedicated Seller Financials & Payout Analytics Hub.
    Allows merchants to:
    - Track net earnings, withdrawal balances, and commission deductions
    - Configure Bank Account and UPI details
    - Request direct withdrawal payouts with real-time balance validation
    - View full settlement audit ledger
    """
    from decimal import Decimal
    from seller.models import VendorPayout

    user_id = request.session.get('user_id')
    user = None
    if user_id:
        user = User.objects.filter(id=user_id).first()

    user_name = request.session.get('user_name') or (user.name if user else '')
    user_email = request.session.get('user_email') or (user.email if user else '')
    user_role = str(request.session.get('role') or (user.role if user else 'seller')).upper()

    seller_shop = None
    if user:
        seller_shop = getattr(user, 'shop', None)
        if not seller_shop:
            seller_shop = Shop.objects.filter(owner=user).first()
        if not seller_shop and str(getattr(user, 'role', '')).lower() in ('seller', 'admin'):
            default_shop_name = user_name if (user_name and any(term in user_name.lower() for term in ['store', 'vault', 'boutique', 'shop'])) else (f"{user_name}'s Boutique" if user_name else "My ListedShoes Store")
            seller_shop, _ = Shop.objects.get_or_create(
                owner=user,
                defaults={
                    'name': default_shop_name,
                    'description': f"Verified authentic collectible footwear and curated sneaker archive by {default_shop_name}.",
                    'location': getattr(user, 'address', '') or 'Mumbai, India',
                    'contact_email': user_email,
                    'contact_phone': getattr(user, 'phone', '') or '',
                }
            )
    if not seller_shop:
        seller_shop = Shop.objects.first()

    store_name = seller_shop.name if seller_shop else (f"{user_name}'s Boutique" if user_name else "My ListedShoes Store")

    store_initials = "LS"
    if user_name:
        words = user_name.split()
        if len(words) >= 2:
            store_initials = f"{words[0][0]}{words[1][0]}".upper()
        elif len(words) == 1 and len(words[0]) >= 2:
            store_initials = words[0][:2].upper()
        elif len(words) == 1:
            store_initials = words[0][0].upper()

    is_verified_seller = (user_role == 'SELLER' and bool(user_id))

    # Sidebar Badge counts
    if user:
        shoes_qs = Shoe.objects.filter(Q(seller=user) | Q(shop=seller_shop)).distinct()
    else:
        shoes_qs = Shoe.objects.filter(shop=seller_shop) if seller_shop else Shoe.objects.none()
    active_catalog_count = shoes_qs.count()

    if user or seller_shop:
        item_q = Q()
        if user:
            item_q |= Q(seller=user) | Q(shoe__seller=user)
        if seller_shop:
            item_q |= Q(shoe__shop=seller_shop)
        seller_order_items = OrderItem.objects.filter(item_q)
        seller_orders = Order.objects.filter(items__in=seller_order_items).distinct()
    else:
        seller_order_items = OrderItem.objects.none()
        seller_orders = Order.objects.none()
    pipeline_pack_count = seller_orders.filter(status__in=['Pending', 'Confirmed']).count()

    if user:
        inquiries_base = Inquiry.objects.filter(Q(seller=user) | Q(shop=seller_shop)).distinct()
    elif seller_shop:
        inquiries_base = Inquiry.objects.filter(shop=seller_shop)
    else:
        inquiries_base = Inquiry.objects.none()
    pending_inquiries_count = inquiries_base.filter(status='Pending').count()

    sub_plan = (seller_shop.subscription_plan if seller_shop and seller_shop.subscription_plan else 'free').lower()

    # Payouts calculation
    payouts_qs = VendorPayout.objects.filter(shop=seller_shop).order_by('-requested_at') if seller_shop else VendorPayout.objects.none()
    total_paid_out = float(sum(p.net_payout for p in payouts_qs if p.status == 'Completed')) if payouts_qs else 0.0
    pending_payouts = float(sum(p.net_payout for p in payouts_qs if p.status in ('Pending', 'Processing'))) if payouts_qs else 0.0

    comm_rate = 8.0
    if sub_plan in ('premium', 'growth', 'growth_pro'):
        comm_rate = 5.0
    elif sub_plan in ('seller_pro', 'enterprise', 'elite'):
        comm_rate = 2.0
    active_sub = seller_shop.subscriptions.filter(status='active').first() if seller_shop and hasattr(seller_shop, 'subscriptions') else None
    if active_sub and active_sub.plan:
        comm_rate = float(active_sub.plan.commission_rate)

    gross_item_sales = 0.0
    if seller_shop:
        valid_sold_items = seller_order_items.exclude(order__status='Cancelled')
        gross_item_sales = float(sum((it.price * it.quantity) for it in valid_sold_items))
        net_calc = round(gross_item_sales * (1.0 - (comm_rate / 100.0)), 2)
        total_earnings = max(float(seller_shop.total_earnings or 0), net_calc)
        available_balance = max(0.0, round(total_earnings - total_paid_out - pending_payouts, 2))
        if float(seller_shop.available_balance or 0) != available_balance or float(seller_shop.total_earnings or 0) != total_earnings:
            seller_shop.available_balance = Decimal(str(available_balance))
            seller_shop.total_earnings = Decimal(str(total_earnings))
            seller_shop.save(update_fields=['available_balance', 'total_earnings'])
    else:
        available_balance = 0.0
        total_earnings = 0.0

    status_filter = request.GET.get('status', 'all').strip()
    filtered_payouts = payouts_qs
    if status_filter and status_filter.lower() != 'all':
        filtered_payouts = filtered_payouts.filter(status__iexact=status_filter)

    context = {
        'seller_user': user,
        'seller_shop': seller_shop,
        'subscription_plan': sub_plan,
        'commission_rate': comm_rate,
        'available_balance': available_balance,
        'total_earnings': total_earnings,
        'gross_item_sales': gross_item_sales,
        'total_paid_out': total_paid_out,
        'pending_payouts': pending_payouts,
        'has_bank_details': bool(seller_shop and (seller_shop.payout_upi_id or seller_shop.payout_account_number)),
        'vendor_payouts': filtered_payouts,
        'status_filter': status_filter,
        'user_name': user_name or 'Seller',
        'user_email': user_email or '',
        'user_role': user_role,
        'store_name': store_name,
        'store_initials': store_initials,
        'is_verified_seller': is_verified_seller,
        'active_catalog_count': active_catalog_count,
        'pipeline_pack_count': pipeline_pack_count,
        'pending_inquiries_count': pending_inquiries_count,
    }
    return render(request, 'seller-payouts.html', context)


@seller_required
def seller_plan_view(request):
    """
    Render dedicated Seller SaaS Subscription & Tier Upgrade Hub.
    Allows merchants to:
    - View active subscription tier and quota meter (e.g. 1/10 free shoes)
    - Review commission rates (8% for Starter, 4% for Growth Pro, 1.5% for Enterprise Elite)
    - Switch/Upgrade plans instantly with monthly or annual billing
    - Review tier features and limits breakdown
    """
    from seller.models import SubscriptionPlan, SellerSubscription

    user_id = request.session.get('user_id')
    user = None
    if user_id:
        user = User.objects.filter(id=user_id).first()

    user_name = request.session.get('user_name') or (user.name if user else '')
    user_email = request.session.get('user_email') or (user.email if user else '')
    user_role = str(request.session.get('role') or (user.role if user else 'seller')).upper()

    seller_shop = None
    if user:
        seller_shop = getattr(user, 'shop', None)
        if not seller_shop:
            seller_shop = Shop.objects.filter(owner=user).first()
        if not seller_shop and str(getattr(user, 'role', '')).lower() in ('seller', 'admin'):
            default_shop_name = user_name if (user_name and any(term in user_name.lower() for term in ['store', 'vault', 'boutique', 'shop'])) else (f"{user_name}'s Boutique" if user_name else "My ListedShoes Store")
            seller_shop, _ = Shop.objects.get_or_create(
                owner=user,
                defaults={
                    'name': default_shop_name,
                    'description': f"Verified authentic collectible footwear and curated sneaker archive by {default_shop_name}.",
                    'location': getattr(user, 'address', '') or 'Mumbai, India',
                    'contact_email': user_email,
                    'contact_phone': getattr(user, 'phone', '') or '',
                }
            )
    if not seller_shop:
        seller_shop = Shop.objects.first()

    store_name = seller_shop.name if seller_shop else (f"{user_name}'s Boutique" if user_name else "My ListedShoes Store")

    store_initials = "LS"
    if user_name:
        words = user_name.split()
        if len(words) >= 2:
            store_initials = f"{words[0][0]}{words[1][0]}".upper()
        elif len(words) == 1 and len(words[0]) >= 2:
            store_initials = words[0][:2].upper()
        elif len(words) == 1:
            store_initials = words[0][0].upper()

    is_verified_seller = (user_role == 'SELLER' and bool(user_id))

    # Sidebar Badge counts
    if user:
        shoes_qs = Shoe.objects.filter(Q(seller=user) | Q(shop=seller_shop)).distinct()
    else:
        shoes_qs = Shoe.objects.filter(shop=seller_shop) if seller_shop else Shoe.objects.none()
    active_catalog_count = shoes_qs.count()

    if user or seller_shop:
        item_q = Q()
        if user:
            item_q |= Q(seller=user) | Q(shoe__seller=user)
        if seller_shop:
            item_q |= Q(shoe__shop=seller_shop)
        seller_order_items = OrderItem.objects.filter(item_q)
        seller_orders = Order.objects.filter(items__in=seller_order_items).distinct()
    else:
        seller_order_items = OrderItem.objects.none()
        seller_orders = Order.objects.none()
    pipeline_pack_count = seller_orders.filter(status__in=['Pending', 'Confirmed']).count()

    if user:
        inquiries_base = Inquiry.objects.filter(Q(seller=user) | Q(shop=seller_shop)).distinct()
    elif seller_shop:
        inquiries_base = Inquiry.objects.filter(shop=seller_shop)
    else:
        inquiries_base = Inquiry.objects.none()
    pending_inquiries_count = inquiries_base.filter(status='Pending').count()

    sub_plan = (seller_shop.subscription_plan if seller_shop and seller_shop.subscription_plan else 'starter').lower()
    if sub_plan == 'free':
        sub_plan = 'starter'

    active_sub = None
    if seller_shop and hasattr(seller_shop, 'subscriptions'):
        active_sub = seller_shop.subscriptions.filter(status='active').order_by('-started_at').first()

    # Quota calculations
    quota_limit = seller_shop.shoe_quota_limit if seller_shop else 10
    is_unlimited = (quota_limit is None or quota_limit <= 0)
    quota_used = active_catalog_count
    quota_max = 9999 if is_unlimited else quota_limit
    quota_pct = 100 if is_unlimited else min(100, round((quota_used / quota_max) * 100))
    quota_remaining = "Unlimited" if is_unlimited else max(0, quota_max - quota_used)
    is_quota_full = (not is_unlimited) and (quota_used >= quota_max)

    # Commission rate
    comm_rate = 8.0
    if sub_plan in ('premium', 'growth', 'growth_pro', 'pro'):
        comm_rate = 4.0
    elif sub_plan in ('seller_pro', 'enterprise', 'elite'):
        comm_rate = 1.5
    if active_sub and active_sub.plan:
        comm_rate = float(active_sub.plan.commission_rate)

    # Plans list
    plans = list(SubscriptionPlan.objects.filter(is_active=True).order_by('sort_order', 'monthly_price'))

    context = {
        'seller_user': user,
        'seller_shop': seller_shop,
        'user_name': user_name or 'Seller',
        'user_email': user_email or '',
        'user_role': user_role,
        'store_name': store_name,
        'store_initials': store_initials,
        'is_verified_seller': is_verified_seller,
        'active_catalog_count': active_catalog_count,
        'pipeline_pack_count': pipeline_pack_count,
        'pending_inquiries_count': pending_inquiries_count,
        'sub_plan': sub_plan,
        'active_sub': active_sub,
        'quota_limit': quota_limit,
        'is_unlimited': is_unlimited,
        'quota_used': quota_used,
        'quota_max': quota_max,
        'quota_pct': quota_pct,
        'quota_remaining': quota_remaining,
        'is_quota_full': is_quota_full,
        'commission_rate': comm_rate,
        'plans': plans,
    }
    return render(request, 'seller-plan.html', context)


@seller_required
def seller_settings_view(request):
    """
    Render dedicated Boutique Settings & Storefront Configuration Hub.
    Allows merchants to:
    - Edit shop name, subdomain handle, custom domain, and boutique bio
    - Manage business location, contact email, and phone
    - Upload boutique logo & banner artwork
    - Configure privacy/visibility (Public vs VIP PIN-protected)
    - Toggle buyer counter-offers & negotiations
    """
    user = get_logged_in_user(request)
    user_id = user.id if user else request.session.get('user_id')

    user_name = request.session.get('user_name') or (user.name if user else '')
    user_email = request.session.get('user_email') or (user.email if user else '')
    user_role = str(request.session.get('role') or (user.role if user else 'seller')).upper()

    seller_shop = None
    if user:
        seller_shop = getattr(user, 'shop', None)
        if not seller_shop:
            seller_shop = Shop.objects.filter(owner=user).first()
        if not seller_shop and str(getattr(user, 'role', '')).lower() in ('seller', 'admin'):
            default_shop_name = user_name if (user_name and any(term in user_name.lower() for term in ['store', 'vault', 'boutique', 'shop'])) else (f"{user_name}'s Boutique" if user_name else "My ListedShoes Store")
            seller_shop, _ = Shop.objects.get_or_create(
                owner=user,
                defaults={
                    'name': default_shop_name,
                    'description': f"Verified authentic collectible footwear and curated sneaker archive by {default_shop_name}.",
                    'location': getattr(user, 'address', '') or 'Mumbai, India',
                    'contact_email': user_email,
                    'contact_phone': getattr(user, 'phone', '') or '',
                }
            )

    if request.method == 'POST':
        if not seller_shop and user:
            seller_shop, _ = Shop.objects.get_or_create(
                owner=user,
                defaults={'name': f"{user_name}'s Boutique", 'contact_email': user_email}
            )

        if seller_shop:
            name = request.POST.get('name', '').strip()
            subdomain = request.POST.get('subdomain', '').strip().lower()
            custom_domain = request.POST.get('custom_domain', '').strip()
            description = request.POST.get('description', '').strip()
            location = request.POST.get('location', '').strip()
            contact_email = request.POST.get('contact_email', '').strip()
            contact_phone = request.POST.get('contact_phone', '').strip()
            logo_url = request.POST.get('logo_url', '').strip()
            banner_url = request.POST.get('banner_url', '').strip()
            visibility = request.POST.get('visibility', 'public').strip().lower()
            access_pin = request.POST.get('access_pin', '').strip()
            allow_counter_offers = 'allow_counter_offers' in request.POST

            # Simple validation: VIP PIN mode needs a PIN code
            if visibility in ('pin', 'private') and not access_pin:
                messages.error(request, 'Please enter a VIP Access PIN when selecting Private / VIP PIN Access mode.')
                return redirect('seller_settings')

            if name:
                seller_shop.name = name
            if subdomain:
                cand = re.sub(r'[^a-z0-9\-]', '', subdomain)[:60]
                if not cand:
                    messages.warning(request, 'Subdomain can only contain letters, numbers, and hyphens.')
                elif Shop.objects.filter(subdomain=cand).exclude(pk=seller_shop.pk).exists():
                    messages.warning(request, f'Subdomain "{cand}" is already taken by another boutique.')
                else:
                    seller_shop.subdomain = cand

            seller_shop.custom_domain = custom_domain
            seller_shop.description = description
            if location:
                seller_shop.location = location
            seller_shop.contact_email = contact_email
            if contact_phone:
                clean_cp = re.sub(r'[^0-9]', '', contact_phone)
                if len(clean_cp) != 10 or not re.match(r"^[0-9]{10}$", contact_phone):
                    messages.error(request, 'Support Phone must be exactly 10 digits (numbers only).')
                    return redirect('seller_settings')
                seller_shop.contact_phone = clean_cp
            else:
                seller_shop.contact_phone = ''

            # Handle logo file upload vs logo URL cleanly
            if 'logo' in request.FILES:
                seller_shop.logo = request.FILES['logo']
            elif logo_url != (seller_shop.logo_url or ''):
                seller_shop.logo_url = logo_url
                if logo_url:
                    seller_shop.logo = None

            # Handle banner file upload vs banner URL cleanly
            if 'banner' in request.FILES:
                seller_shop.banner = request.FILES['banner']
            elif banner_url != (seller_shop.banner_url or ''):
                seller_shop.banner_url = banner_url
                if banner_url:
                    seller_shop.banner = None

            if visibility in ('public', 'pin', 'private'):
                seller_shop.visibility = visibility
            seller_shop.access_pin = access_pin
            seller_shop.allow_counter_offers = allow_counter_offers

            seller_shop.save()
            messages.success(request, f'Boutique "{seller_shop.name}" settings updated successfully!')
            return redirect('seller_settings')

    store_name = seller_shop.name if seller_shop else (f"{user_name}'s Boutique" if user_name else "My ListedShoes Store")

    store_initials = "LS"
    if user_name:
        words = user_name.split()
        if len(words) >= 2:
            store_initials = f"{words[0][0]}{words[1][0]}".upper()
        elif len(words) == 1 and len(words[0]) >= 2:
            store_initials = words[0][:2].upper()
        elif len(words) == 1:
            store_initials = words[0][0].upper()

    is_verified_seller = (user_role == 'SELLER' and bool(user_id))

    # Sidebar Badge counts
    if user:
        shoes_qs = Shoe.objects.filter(Q(seller=user) | Q(shop=seller_shop)).distinct()
    else:
        shoes_qs = Shoe.objects.filter(shop=seller_shop) if seller_shop else Shoe.objects.none()
    active_catalog_count = shoes_qs.count()

    if user or seller_shop:
        item_q = Q()
        if user:
            item_q |= Q(seller=user) | Q(shoe__seller=user)
        if seller_shop:
            item_q |= Q(shoe__shop=seller_shop)
        seller_order_items = OrderItem.objects.filter(item_q)
        seller_orders = Order.objects.filter(items__in=seller_order_items).distinct()
    else:
        seller_order_items = OrderItem.objects.none()
        seller_orders = Order.objects.none()
    pipeline_pack_count = seller_orders.filter(status__in=['Pending', 'Confirmed']).count()

    if user:
        inquiries_base = Inquiry.objects.filter(Q(seller=user) | Q(shop=seller_shop)).distinct()
    elif seller_shop:
        inquiries_base = Inquiry.objects.filter(shop=seller_shop)
    else:
        inquiries_base = Inquiry.objects.none()
    pending_inquiries_count = inquiries_base.filter(status='Pending').count()

    sub_plan = (seller_shop.subscription_plan if seller_shop and seller_shop.subscription_plan else 'starter').lower()

    context = {
        'seller_user': user,
        'seller_shop': seller_shop,
        'user_name': user_name or 'Seller',
        'user_email': user_email or '',
        'user_role': user_role,
        'store_name': store_name,
        'store_initials': store_initials,
        'is_verified_seller': is_verified_seller,
        'active_catalog_count': active_catalog_count,
        'pipeline_pack_count': pipeline_pack_count,
        'pending_inquiries_count': pending_inquiries_count,
        'sub_plan': sub_plan,
    }
    return render(request, 'seller-settings.html', context)
