import json
import uuid
from decimal import Decimal
from django.shortcuts import render, redirect, get_object_or_404
from django.http import JsonResponse
from django.views.decorators.http import require_POST, require_GET
from django.views.decorators.csrf import csrf_exempt
from django.utils import timezone
from django.db.models import Q, Sum

from User.models import User
from seller.models import (
    Shop, Shoe, Brand, Category, Order, OrderItem,
    SubscriptionPlan, SellerSubscription, VendorPayout, VendorEarningRecord
)

# --------------------------------------------------------------------------
# Helper function for resolving authenticated seller
# --------------------------------------------------------------------------
def get_authenticated_seller(request):
    user_id = request.session.get('user_id')
    if not user_id:
        return None
    user = User.objects.filter(id=user_id).first()
    if not user or user.role not in ('seller', 'admin'):
        return None
    return user


# --------------------------------------------------------------------------
# 1. SaaS Subscription Plans & Purchase Flow
# --------------------------------------------------------------------------
@require_GET
def get_subscription_plans_api(request):
    """Return all active SaaS subscription plans with feature details."""
    plans = SubscriptionPlan.objects.filter(is_active=True).order_by('sort_order', 'monthly_price')
    return JsonResponse({
        'status': 'success',
        'plans': [p.to_dict() for p in plans]
    })


@require_POST
def subscribe_plan_api(request):
    """
    Subscribes or upgrades a boutique seller to a selected SaaS plan.
    Supports instant activation or checkout flow.
    """
    seller = get_authenticated_seller(request)
    if not seller:
        return JsonResponse({'status': 'error', 'message': 'Authentication required. Please sign in as a seller.'}, status=401)

    shop = getattr(seller, 'shop', None)
    if not shop:
        shop, _ = Shop.objects.get_or_create(
            owner=seller,
            defaults={'name': f"{seller.name}'s Boutique", 'contact_email': seller.email}
        )

    try:
        data = json.loads(request.body.decode('utf-8')) if request.body else request.POST
    except Exception:
        data = request.POST

    plan_code = (data.get('plan_code') or data.get('plan') or 'starter').strip().lower()
    if plan_code == 'growth_pro':
        plan_code = 'pro'
    elif plan_code == 'free':
        plan_code = 'starter'
    elif plan_code in ('elite', 'seller_pro'):
        plan_code = 'enterprise'
    billing_cycle = (data.get('billing_cycle') or 'monthly').strip().lower()

    plan = SubscriptionPlan.objects.filter(code=plan_code, is_active=True).first()
    if not plan:
        return JsonResponse({'status': 'error', 'message': f'Subscription plan "{plan_code}" not found.'}, status=404)

    price = plan.yearly_price if billing_cycle == 'yearly' else plan.monthly_price

    # Compute expiration
    started_at = timezone.now()
    if billing_cycle == 'yearly':
        from datetime import timedelta
        expires_at = started_at + timedelta(days=365)
    elif float(price) > 0:
        from datetime import timedelta
        expires_at = started_at + timedelta(days=30)
    else:
        expires_at = None

    # Deactivate previous active subscriptions
    SellerSubscription.objects.filter(shop=shop, status='active').update(status='expired')

    # Create new active subscription
    sub = SellerSubscription.objects.create(
        shop=shop,
        seller=seller,
        plan=plan,
        billing_cycle=billing_cycle,
        amount_paid=price,
        status='active',
        expires_at=expires_at,
        payment_reference=f"SUB-{uuid.uuid4().hex[:10].upper()}",
        auto_renew=True
    )

    # Update shop
    shop.subscription_plan = plan.code
    shop.save(update_fields=['subscription_plan', 'updated_at'])

    # Dispatch SaaS subscription activation / upgrade confirmation email
    try:
        from admin_site.emails import send_saas_subscription_email_async
        send_saas_subscription_email_async(sub, domain=request.get_host())
    except Exception as e:
        import logging
        logging.getLogger(__name__).warning(f"Could not trigger SaaS upgrade email: {e}")

    return JsonResponse({
        'status': 'success',
        'message': f'Successfully upgraded to {plan.name} ({billing_cycle.capitalize()})!',
        'subscription': sub.to_dict(),
        'shop': shop.to_dict()
    })


# --------------------------------------------------------------------------
# 2. Multi-Vendor Financial Ledger & Payout Management
# --------------------------------------------------------------------------
@require_GET
def get_vendor_financials_api(request):
    """
    Returns boutique earnings, commission deductions, available balance,
    and payout history for the authenticated seller.
    """
    seller = get_authenticated_seller(request)
    if not seller:
        return JsonResponse({'status': 'error', 'message': 'Authentication required.'}, status=401)

    shop = getattr(seller, 'shop', None)
    if not shop:
        return JsonResponse({'status': 'error', 'message': 'Boutique shop profile not found.'}, status=404)

    # Calculate real-time totals from OrderItems belonging to this seller/shop.
    # Only count paid or delivered orders, and exclude Cancelled / Returned orders.
    sold_items = OrderItem.objects.filter(
        Q(seller=seller) | Q(shoe__shop=shop) | Q(shoe__seller=seller)
    ).exclude(
        order__status__in=['Cancelled', 'Returned', 'Return Requested']
    ).filter(
        Q(order__payment_status__iexact='Paid') | Q(order__status='Delivered')
    ).distinct()

    gross_sales = float(sum((item.price * item.quantity) for item in sold_items))

    # Commission rate from active plan or default 8%
    commission_rate = 8.0
    active_sub = shop.subscriptions.filter(status='active').first()
    if active_sub and active_sub.plan:
        commission_rate = float(active_sub.plan.commission_rate)

    commission_deducted = round(gross_sales * (commission_rate / 100.0), 2)
    net_earnings = round(gross_sales - commission_deducted, 2)

    # Payouts
    payouts = VendorPayout.objects.filter(shop=shop).order_by('-requested_at')
    total_paid_out = float(sum(p.net_payout for p in payouts if p.status == 'Completed'))
    pending_payout = float(sum(p.net_payout for p in payouts if p.status in ('Pending', 'Processing')))

    calculated_available = max(0.0, round(net_earnings - total_paid_out - pending_payout, 2))
    shop.available_balance = Decimal(str(calculated_available))
    shop.total_earnings = Decimal(str(net_earnings))
    shop.save(update_fields=['available_balance', 'total_earnings'])

    return JsonResponse({
        'status': 'success',
        'financials': {
            'grossSales': gross_sales,
            'commissionRate': commission_rate,
            'commissionDeducted': commission_deducted,
            'netEarnings': net_earnings,
            'totalPaidOut': total_paid_out,
            'pendingPayout': pending_payout,
            'availableBalance': calculated_available,
            'minPayoutAmount': 1000.0,
            'canRequestPayout': calculated_available >= 1000.0,
            'bankDetails': {
                'accountHolder': shop.payout_account_holder,
                'accountNumber': shop.payout_account_number,
                'ifscCode': shop.payout_ifsc_code,
                'bankName': shop.payout_bank_name,
                'upiId': shop.payout_upi_id,
                'isConfigured': bool(shop.payout_upi_id or shop.payout_account_number),
            },
            'payouts': [p.to_dict() for p in payouts[:15]]
        }
    })


@require_POST
def request_payout_api(request):
    """Vendor requests a balance withdrawal to their bank or UPI."""
    seller = get_authenticated_seller(request)
    if not seller:
        return JsonResponse({'status': 'error', 'message': 'Authentication required.'}, status=401)

    shop = getattr(seller, 'shop', None)
    if not shop:
        return JsonResponse({'status': 'error', 'message': 'Boutique shop not found.'}, status=404)

    try:
        data = json.loads(request.body.decode('utf-8')) if request.body else request.POST
    except Exception:
        data = request.POST

    try:
        amount = float(data.get('amount') or shop.available_balance)
    except ValueError:
        return JsonResponse({'status': 'error', 'message': 'Invalid withdrawal amount.'}, status=400)

    if amount < 1000.0:
        return JsonResponse({'status': 'error', 'message': 'Minimum withdrawal amount is ₹1,000.'}, status=400)

    if amount > float(shop.available_balance):
        return JsonResponse({'status': 'error', 'message': f'Requested amount exceeds available balance (₹{float(shop.available_balance):,}).'}, status=400)

    # Check bank or UPI details
    destination = ''
    method = 'UPI' if shop.payout_upi_id and not shop.payout_account_number else 'Bank Transfer'
    if shop.payout_account_number:
        destination = f"A/C: {shop.payout_account_number} | IFSC: {shop.payout_ifsc_code} | Holder: {shop.payout_account_holder}"
    elif shop.payout_upi_id:
        destination = f"UPI ID: {shop.payout_upi_id}"
    else:
        return JsonResponse({
            'status': 'error',
            'message': 'Please configure your Bank Account or UPI ID before requesting a payout.'
        }, status=400)

    payout = VendorPayout.objects.create(
        payout_id=f"PO-{uuid.uuid4().hex[:8].upper()}",
        shop=shop,
        seller=seller,
        amount=Decimal(str(amount)),
        platform_fee=Decimal('0.00'),
        net_payout=Decimal(str(amount)),
        status='Pending',
        payout_method=method,
        destination_details=destination,
        notes=data.get('notes', '').strip()
    )

    # Deduct from available balance immediately
    shop.available_balance = shop.available_balance - Decimal(str(amount))
    shop.save(update_fields=['available_balance'])

    return JsonResponse({
        'status': 'success',
        'message': f'Payout request of ₹{amount:,.2f} submitted successfully! Ref: #{payout.payout_id}',
        'payout': payout.to_dict()
    })


@require_POST
def update_bank_details_api(request):
    """Updates boutique bank account and UPI details for automated payouts."""
    seller = get_authenticated_seller(request)
    if not seller:
        return JsonResponse({'status': 'error', 'message': 'Authentication required.'}, status=401)

    shop = getattr(seller, 'shop', None)
    if not shop:
        return JsonResponse({'status': 'error', 'message': 'Boutique not found.'}, status=404)

    try:
        data = json.loads(request.body.decode('utf-8')) if request.body else request.POST
    except Exception:
        data = request.POST

    shop.payout_account_holder = data.get('account_holder', '').strip()
    shop.payout_account_number = data.get('account_number', '').strip()
    shop.payout_ifsc_code = data.get('ifsc_code', '').strip().upper()
    shop.payout_bank_name = data.get('bank_name', '').strip()
    shop.payout_upi_id = data.get('upi_id', '').strip()
    shop.save(update_fields=[
        'payout_account_holder', 'payout_account_number',
        'payout_ifsc_code', 'payout_bank_name', 'payout_upi_id'
    ])

    return JsonResponse({
        'status': 'success',
        'message': 'Payout settlement details updated successfully.',
        'bankDetails': {
            'accountHolder': shop.payout_account_holder,
            'accountNumber': shop.payout_account_number,
            'ifscCode': shop.payout_ifsc_code,
            'bankName': shop.payout_bank_name,
            'upiId': shop.payout_upi_id,
        }
    })


# --------------------------------------------------------------------------
# 3. Master Admin Payout Approval API
# --------------------------------------------------------------------------
@require_POST
def admin_process_payout_api(request):
    """Admin endpoint to approve, process, or reject a vendor payout request."""
    user_id = request.session.get('user_id')
    user = User.objects.filter(id=user_id).first() if user_id else None
    if not user or user.role != 'admin':
        return JsonResponse({'status': 'error', 'message': 'Admin privilege required.'}, status=403)

    try:
        data = json.loads(request.body.decode('utf-8')) if request.body else request.POST
    except Exception:
        data = request.POST

    payout_id = data.get('payout_id', '').strip()
    new_status = data.get('status', 'Completed').strip()
    txn_ref = data.get('transaction_ref', '').strip()
    notes = data.get('notes', '').strip()

    payout = VendorPayout.objects.filter(payout_id=payout_id).first()
    if not payout:
        return JsonResponse({'status': 'error', 'message': f'Payout #{payout_id} not found.'}, status=404)

    old_status = payout.status
    payout.status = new_status
    if txn_ref:
        payout.transaction_reference = txn_ref
    if notes:
        payout.notes = notes

    if new_status == 'Completed':
        payout.processed_at = timezone.now()
    elif new_status == 'Rejected' and old_status != 'Rejected':
        # Refund amount back to available balance
        payout.shop.available_balance += payout.net_payout
        payout.shop.save(update_fields=['available_balance'])

    payout.save()

    return JsonResponse({
        'status': 'success',
        'message': f'Payout #{payout_id} marked as {new_status}.',
        'payout': payout.to_dict()
    })


# --------------------------------------------------------------------------
# 4. REST API v1 for Mobile Apps & Developer Integrations
# --------------------------------------------------------------------------
@require_GET
def api_v1_products(request):
    """
    Public REST API: Browse, filter, search products.
    Params: q, brand, category, min_price, max_price, sort, page
    """
    qs = Shoe.objects.filter(is_published=True).select_related('shop', 'brand_ref', 'category_ref')

    q = request.GET.get('q', '').strip()
    if q:
        qs = qs.filter(Q(name__icontains=q) | Q(brand__icontains=q) | Q(model__icontains=q) | Q(sku__icontains=q))

    brand = request.GET.get('brand', '').strip()
    if brand:
        qs = qs.filter(brand__iexact=brand)

    category = request.GET.get('category', '').strip()
    if category:
        qs = qs.filter(category__iexact=category)

    min_p = request.GET.get('min_price')
    if min_p:
        try:
            qs = qs.filter(price__gte=float(min_p))
        except ValueError:
            pass

    max_p = request.GET.get('max_price')
    if max_p:
        try:
            qs = qs.filter(price__lte=float(max_p))
        except ValueError:
            pass

    sort = request.GET.get('sort', 'newest').lower()
    if sort == 'price_low':
        qs = qs.order_by('price')
    elif sort == 'price_high':
        qs = qs.order_by('-price')
    elif sort == 'popular':
        qs = qs.order_by('-stock', '-created_at')
    else:
        qs = qs.order_by('-created_at')

    total = qs.count()
    limit = min(int(request.GET.get('limit', 24)), 100)
    offset = int(request.GET.get('offset', 0))

    products = [s.to_dict() for s in qs[offset:offset + limit]]

    return JsonResponse({
        'status': 'success',
        'count': total,
        'limit': limit,
        'offset': offset,
        'products': products
    })


@require_GET
def api_v1_product_detail(request, shoe_id):
    """Public REST API: Get single product details by id or slug."""
    shoe = None
    clean_id = str(shoe_id).replace('db-', '').strip()
    if clean_id.isdigit():
        shoe = Shoe.objects.filter(id=int(clean_id)).first()
    if not shoe:
        shoe = Shoe.objects.filter(Q(slug=shoe_id) | Q(sku__iexact=shoe_id)).first()

    if not shoe:
        return JsonResponse({'status': 'error', 'message': 'Shoe not found.'}, status=404)

    return JsonResponse({
        'status': 'success',
        'product': shoe.to_dict()
    })


@require_GET
def api_v1_shops(request):
    """Public REST API: List curated footwear boutiques."""
    shops = Shop.objects.filter(status='Active').order_by('-rating', '-created_at')
    return JsonResponse({
        'status': 'success',
        'count': shops.count(),
        'shops': [s.to_dict() for s in shops]
    })


@require_GET
def api_v1_shop_detail(request, shop_slug):
    """Public REST API: Boutique storefront detail and its shoe catalog."""
    shop = get_object_or_404(Shop, Q(slug=shop_slug) | Q(subdomain=shop_slug))
    shoes = Shoe.objects.filter(shop=shop, is_published=True).order_by('-created_at')

    return JsonResponse({
        'status': 'success',
        'shop': shop.to_dict(),
        'shoeCount': shoes.count(),
        'shoes': [s.to_dict() for s in shoes]
    })
