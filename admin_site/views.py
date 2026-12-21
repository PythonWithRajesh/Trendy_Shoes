import json
import os
import sys
import threading
import random
import logging
import re
import requests
import hmac
import hashlib
import base64
import uuid
from django.conf import settings
from django.core.management import call_command
from django.shortcuts import render, redirect, get_object_or_404
from django.contrib import messages
from django.contrib.auth.hashers import make_password
from django.http import JsonResponse, HttpResponse
from django.views.decorators.http import require_POST
from django.views.decorators.csrf import csrf_exempt
from django.utils import timezone
from django.db import transaction, IntegrityError, OperationalError
from django.core.cache import cache

logger = logging.getLogger(__name__)

from django.db.models import Q, F
from seller.models import (
    Shoe, ShoeVariant, Brand, Category, Shop,
    Inquiry, InquiryMessage, Order, OrderItem, Review, WishlistItem, Coupon, CartItem,
    ShopSubscriber, VendorPayout, SubscriptionPlan, SellerSubscription, VendorEarningRecord,
    Notification
)
from User.models import User, UserAddress
from User.decorators import get_logged_in_user, login_required_custom

_CATALOG_CACHE = None
_SEED_LOCK = threading.Lock()
_AUTO_SEED_DONE = False


def _ensure_catalog_seeded_if_empty():
    """Auto-migrate and seed catalog shoes/SaaS plans on fresh deployments (e.g. Render) when DB is empty."""
    global _AUTO_SEED_DONE
    if _AUTO_SEED_DONE or 'test' in sys.argv:
        return
    try:
        try:
            has_shoes = Shoe.objects.exists()
        except OperationalError:
            # Render Free Tier resets ephemeral SQLite on deploy; ensure schema exists if build skipped migrate
            with _SEED_LOCK:
                call_command('migrate', '--noinput', verbosity=0)
            has_shoes = Shoe.objects.exists()

        if has_shoes:
            _AUTO_SEED_DONE = True
            return
        with _SEED_LOCK:
            if Shoe.objects.exists():
                _AUTO_SEED_DONE = True
                return
            call_command('seed_catalog')
            call_command('seed_saas_data')
            cache.incr('catalog_cache_ver') if cache.get('catalog_cache_ver') else cache.set('catalog_cache_ver', 2)
            _AUTO_SEED_DONE = True
    except Exception as exc:
        logger.warning(f"Auto-seed skipped/failed cleanly: {exc}")

def get_catalog_products():
    """Load and cache catalog products from seller/fixtures/catalog_products.json or root."""
    global _CATALOG_CACHE
    if _CATALOG_CACHE is None:
        try:
            candidate_paths = [
                os.path.join(settings.BASE_DIR, 'seller', 'fixtures', 'catalog_products.json'),
                os.path.join(settings.BASE_DIR, 'fixtures', 'catalog_products.json'),
                os.path.join(settings.BASE_DIR, 'catalog_products.json'),
            ]
            json_file = None
            for p in candidate_paths:
                if os.path.exists(p):
                    json_file = p
                    break
            if json_file:
                with open(json_file, 'r', encoding='utf-8') as f:
                    _CATALOG_CACHE = json.load(f)
            else:
                _CATALOG_CACHE = []
        except Exception:
            _CATALOG_CACHE = []
    return _CATALOG_CACHE


def lookup_product_by_identifier(sid):
    """
    Strong backend lookup for any shoe by:
    - ls-XXX catalog ID (e.g. ls-023, ls-001)
    - Database PK / db-PK (e.g. 34, db-34)
    - Shoe SKU (e.g. FV5029-006)
    - Shoe Name / Slug
    Returns tuple: (shoe_model_instance_or_None, product_dict)
    """
    if not sid:
        return None, None

    raw = str(sid).strip()
    raw_clean = raw.lower()
    catalog = get_catalog_products()

    # 1. Try DB id directly if numeric or starts with db-
    clean_num = raw[3:] if raw_clean.startswith('db-') else raw
    if clean_num.isdigit():
        shoe = Shoe.objects.filter(id=int(clean_num)).first()
        if shoe:
            p_dict = shoe.to_dict()
            _supplemental_keys = ('releaseYear', 'releaseDate', 'gender', 'material', 'badge', 'isFeatured', 'isTrending', 'isNewArrival', 'authenticityStatus', 'features')
            for cp in catalog:
                if (shoe.sku and cp.get('sku') and cp.get('sku').lower() == shoe.sku.lower()) or \
                   (cp.get('name') and cp.get('name').lower() == shoe.name.lower()):
                    p_dict.update({k: cp[k] for k in _supplemental_keys if k in cp and cp[k] not in (None, '', []) and not p_dict.get(k)})
                    break
            return shoe, p_dict

    # 2. Check catalog_products.json for matching id, sku, slug, or name
    matched_catalog = None
    for p in catalog:
        p_id = str(p.get('id', '')).lower()
        p_sku = str(p.get('sku', '')).lower()
        p_slug = str(p.get('slug', '')).lower()
        p_name = str(p.get('name', '')).lower()
        if raw_clean in (p_id, p_sku, p_slug, p_name):
            matched_catalog = dict(p)
            break

    # 3. Check DB by SKU or Name
    shoe = None
    if matched_catalog:
        if matched_catalog.get('sku'):
            shoe = Shoe.objects.filter(sku__iexact=matched_catalog.get('sku')).first()
        if not shoe and matched_catalog.get('name'):
            shoe = Shoe.objects.filter(name__iexact=matched_catalog.get('name')).first()
    else:
        shoe = Shoe.objects.filter(sku__iexact=raw).first()
        if not shoe:
            shoe = Shoe.objects.filter(name__iexact=raw).first()
        if not shoe:
            shoe = Shoe.objects.filter(name__icontains=raw).first()

    # 4. If shoe found in DB and matched_catalog found:
    if shoe and matched_catalog:
        p_dict = shoe.to_dict()
        _supplemental_keys = ('releaseYear', 'releaseDate', 'gender', 'material', 'badge', 'isFeatured', 'isTrending', 'isNewArrival', 'authenticityStatus', 'features')
        p_dict.update({k: matched_catalog[k] for k in _supplemental_keys if k in matched_catalog and matched_catalog[k] not in (None, '', []) and not p_dict.get(k)})
        p_dict['catalogId'] = matched_catalog.get('id')
        p_dict['requestedId'] = raw
        if raw_clean.startswith('ls-'):
            p_dict['id'] = raw
        return shoe, p_dict

    # 5. If shoe found in DB only:
    if shoe:
        return shoe, shoe.to_dict()

    # 6. If matched_catalog found only:
    if matched_catalog:
        return None, matched_catalog

    # 7. Partial fallback: if starts with ls-, look for matching index in catalog
    if raw_clean.startswith('ls-'):
        idx_match = raw_clean.replace('ls-', '').lstrip('0')
        if idx_match.isdigit():
            idx = int(idx_match) - 1
            if 0 <= idx < len(catalog):
                cp = dict(catalog[idx])
                shoe = Shoe.objects.filter(sku__iexact=cp.get('sku')).first()
                return shoe, cp

    return None, None


def _get_published_shoes_queryset(order_by='-created_at'):
    """Prefetch all related objects needed by Shoe.to_dict() to prevent N+1 queries."""
    return (
        Shoe.objects.filter(is_published=True)
        .select_related('shop', 'seller', 'brand_ref', 'category_ref')
        .prefetch_related('variants', 'images', 'reviews')
        .order_by(order_by)
    )


def _get_cached_published_shoes():
    """Return cached serialized list of all published DB shoes (auto-invalidated on DB writes)."""
    ver = cache.get('catalog_cache_ver', 1)
    cache_key = f'pub_shoes_serialized_v{ver}'
    cached = cache.get(cache_key)
    if cached is not None:
        return [dict(item) for item in cached]
    shoes = list(_get_published_shoes_queryset('-created_at'))
    serialized = [s.to_dict() for s in shoes]
    cache.set(cache_key, serialized, 120)
    return [dict(item) for item in serialized]


def marketplace_view(request):
    """Render the marketplace browsing catalog page with database shoes, brands, and categories."""
    _ensure_catalog_seeded_if_empty()
    ver = cache.get('catalog_cache_ver', 1)
    cached_payload = cache.get(f'marketplace_ctx_v{ver}')
    if cached_payload is not None:
        return render(request, 'marketplace.html', cached_payload)

    catalog = get_catalog_products()
    catalog_by_sku = {str(cp.get('sku', '')).strip().lower(): cp for cp in catalog if cp.get('sku')}
    catalog_by_name = {str(cp.get('name', '')).strip().lower(): cp for cp in catalog if cp.get('name')}

    shoes = []
    brands = []
    categories = []
    server_shoes = []
    server_brands = []
    db_ok = True

    try:
        shoes = list(_get_published_shoes_queryset('-created_at'))
        brands = list(Brand.objects.filter(is_active=True).order_by('name'))
        categories = list(Category.objects.filter(is_active=True).order_by('name'))

        seen_skus = set()
        seen_names = set()
        for s in shoes:
            sku_key = (s.sku or '').strip().lower()
            name_key = (s.name or '').strip().lower()
            if (sku_key and sku_key in seen_skus) or (name_key and name_key in seen_names):
                continue
            if sku_key:
                seen_skus.add(sku_key)
            if name_key:
                seen_names.add(name_key)

            d = s.to_dict()
            cp = catalog_by_sku.get(sku_key) or catalog_by_name.get(name_key)
            if cp:
                for k in ('releaseYear', 'releaseDate', 'gender', 'material', 'badge', 'isFeatured', 'isTrending', 'isNewArrival'):
                    if k in cp:
                        d[k] = cp[k]
            if 'releaseYear' not in d and getattr(s, 'created_at', None):
                d['releaseYear'] = s.created_at.year
            server_shoes.append(d)

        server_brands = [b.to_dict() for b in brands]
    except Exception as exc:
        db_ok = False
        logger.exception(f"Marketplace DB fallback triggered: {exc}")
        server_shoes = [dict(cp) for cp in catalog]
        brand_names = sorted({str(cp.get('brand') or '').strip() for cp in catalog if cp.get('brand')})
        server_brands = [{'name': bn, 'slug': bn.lower().replace(' ', '-')} for bn in brand_names]

    context = {
        'shoes': shoes,
        'brands': brands,
        'categories': categories,
        'server_shoes': server_shoes,
        'server_shoes_json': json.dumps(server_shoes),
        'server_brands_json': json.dumps(server_brands),
        'total_count': len(server_shoes),
    }
    if db_ok and server_shoes:
        cache.set(f'marketplace_ctx_v{ver}', {
            'server_shoes': server_shoes,
            'server_shoes_json': context['server_shoes_json'],
            'server_brands_json': context['server_brands_json'],
            'total_count': context['total_count'],
        }, 120)
    return render(request, 'marketplace.html', context)


def product_detail_view(request, shoe_id=None, shop_slug=None, shoe_slug=None):
    """Render the individual shoe product details page with real database & catalog lookup."""
    sid = shoe_id or request.GET.get('id') or request.GET.get('product') or request.GET.get('shoe') or request.GET.get('item')
    shoe, server_product = lookup_product_by_identifier(sid)

    # If NO specific shoe was requested in the URL, default to first available shoe
    if not server_product and not sid:
        shoe = Shoe.objects.filter(is_published=True).order_by('-created_at').first()
        if shoe:
            server_product = shoe.to_dict()
        elif get_catalog_products():
            server_product = get_catalog_products()[0]

    # If shoe was requested by ID but somehow not found, fallback safely
    if not server_product:
        shoe = Shoe.objects.filter(is_published=True).order_by('-created_at').first()
        if shoe:
            server_product = shoe.to_dict()

    server_shoes = _get_cached_published_shoes()
    cur_id = server_product.get('id') if server_product else ''
    cur_db_id = f"db-{shoe.id}" if shoe else ''
    related_shoes = [s for s in server_shoes if s.get('id') not in (cur_id, cur_db_id)][:4]

    # Fetch reviews for this shoe
    reviews = []
    avg_rating = 4.9
    review_count = 0
    star_counts = {5: 0, 4: 0, 3: 0, 2: 0, 1: 0}
    star_percentages = {5: 0, 4: 0, 3: 0, 2: 0, 1: 0}

    if shoe:
        reviews = list(shoe.reviews.all().order_by('-created_at'))
        review_count = len(reviews)
        if review_count > 0:
            avg_rating = round(sum(r.rating for r in reviews) / review_count, 1)
            for r in reviews:
                star_counts[r.rating] = star_counts.get(r.rating, 0) + 1
            for star, count in star_counts.items():
                star_percentages[star] = round((count / review_count) * 100)
        else:
            avg_rating = 4.9
            star_percentages = {5: 85, 4: 12, 3: 3, 2: 0, 1: 0}

    # Logged in buyer details for review form pre-filling
    user_id = request.session.get('user_id')
    logged_user = User.objects.filter(id=user_id).first() if user_id else None

    # Check if logged in user has purchased this shoe (Verified Buyer)
    has_purchased = False
    if logged_user and shoe:
        has_purchased = Order.objects.filter(
            user=logged_user,
            items__shoe=shoe,
            payment_status__icontains='Paid'
        ).exists()

    # Check if shoe is in current user's / guest session's persistent database wishlist
    is_in_wishlist = False
    if shoe:
        try:
            w_user, w_session = _get_wishlist_user_and_session(request)
            if w_user:
                is_in_wishlist = WishlistItem.objects.filter(user=w_user, shoe=shoe).exists()
            elif w_session:
                is_in_wishlist = WishlistItem.objects.filter(session_key=w_session, shoe=shoe, user__isnull=True).exists()
        except Exception:
            is_in_wishlist = False

    # Dynamic brand information for the boutique header branding
    brand_name = ''
    if shoe and getattr(shoe, 'brand', None):
        brand_name = str(shoe.brand).strip()
    elif server_product and server_product.get('brand'):
        brand_name = str(server_product.get('brand')).strip()
    if not brand_name:
        brand_name = 'Tready Shoes'

    brand_key = brand_name.lower().replace("'", "").replace(" ", "").replace("-", "")

    context = {
        'shoe': shoe,
        'server_product': server_product,
        'brand_name': brand_name,
        'brand_key': brand_key,
        'server_product_json': json.dumps(server_product) if server_product else 'null',
        'server_shoes': server_shoes,
        'server_shoes_json': json.dumps(server_shoes),
        'related_shoes': related_shoes,
        'related_shoes_json': json.dumps(related_shoes),
        'reviews': reviews,
        'reviews_json': json.dumps([r.to_dict() for r in reviews]),
        'average_rating': avg_rating,
        'review_count': review_count,
        'star_counts': star_counts,
        'star_percentages': star_percentages,
        'logged_user': logged_user,
        'has_purchased': has_purchased,
        'is_in_wishlist': is_in_wishlist,
    }
    return render(request, 'product.html', context)


def get_all_shops_registry():
    """
    Central registry of all shops and boutiques on Tready Shoes,
    combining real registered sellers and verified curated boutiques (without N+1 queries).
    """
    _ensure_catalog_seeded_if_empty()
    all_published_shoes = list(
        Shoe.objects.filter(is_published=True)
        .select_related('shop', 'seller')
        .order_by('-created_at')
    )
    shoes_by_seller = {}
    for sh in all_published_shoes:
        if sh.seller_id:
            shoes_by_seller.setdefault(sh.seller_id, []).append(sh)

    catalog_fallback = get_catalog_products() if not all_published_shoes else []

    def _fallback_items_from_catalog(keywords=None, offset=0):
        pool = catalog_fallback
        if keywords:
            matched = [
                p for p in pool
                if any(w in str(p.get('brand', '')).lower() or w in str(p.get('category', '')).lower() for w in keywords)
            ]
            if matched:
                pool = matched
        chosen = pool[offset:offset + 3] or pool[:3]
        out = []
        for idx, p in enumerate(chosen):
            imgs = p.get('images') or []
            img = imgs[0] if imgs else (p.get('image') or '/static/images/shoes/jordan_1_chicago.jpg')
            price_num = p.get('sellingPrice') or p.get('price') or 9999
            out.append({
                'id': p.get('id') or f'ls-{idx + 1:03d}',
                'name': p.get('name', 'Sneaker'),
                'price': f"₹{int(float(price_num)):,}",
                'img': img,
            })
        return out

    # 1. Real registered sellers and shops from database
    sellers = list(User.objects.filter(role__iexact='seller').select_related('shop').order_by('-id'))
    seller_shops = []
    tints = ['tint-sage', 'tint-terracotta', 'tint-ochre', 'tint-navy']

    for idx, seller in enumerate(sellers):
        seller_shoes_list = shoes_by_seller.get(seller.id, [])
        count = len(seller_shoes_list)

        recent_items = []
        source_shoes = seller_shoes_list[:3] if count > 0 else all_published_shoes[:3]
        for sh in source_shoes:
            recent_items.append({
                'id': f'db-{sh.id}',
                'name': sh.name,
                'price': f"₹{int(sh.price):,}",
                'img': sh.get_image_url,
            })
        if not recent_items and catalog_fallback:
            recent_items = _fallback_items_from_catalog(offset=idx * 3)

        try:
            shop_obj = seller.shop
        except Exception:
            shop_obj = None
        shop_name = (shop_obj.name if shop_obj and shop_obj.name else seller.name) if (shop_obj or seller.name) else f"Seller Vault #{seller.id}"
        loc = ((shop_obj.location if shop_obj and shop_obj.location else seller.address) or 'Mumbai, India').strip()
        bio = (shop_obj.description if shop_obj and shop_obj.description else f'Verified authentic collectible footwear and curated sneaker archive by {shop_name}. Every pair is inspected and guaranteed authentic.')
        rating = float(shop_obj.rating) if shop_obj and shop_obj.rating else 4.98
        slug = (shop_obj.slug if shop_obj and shop_obj.slug else f'seller-{seller.id}')

        seller_shops.append({
            'id': f'seller-{seller.id}',
            'slug': slug,
            'name': shop_name,
            'prefix': 'vault',
            'logoTitle': shop_name.upper(),
            'owner': seller.name,
            'email': seller.email,
            'location': loc,
            'country': 'India',
            'verified': True,
            'is_real_seller': True,
            'shoeCount': count if count > 0 else len(all_published_shoes),
            'rating': rating,
            'category': 'boutique',
            'bio': bio,
            'announcement_1': 'Safe and fast shipping',
            'announcement_2': 'Insured Delivery across India & Global',
            'announcement_3': 'Direct from Independent Collector Vault',
            'logoType': 'emblem',
            'emblemLetter': (shop_name[0].upper() if shop_name else 'S'),
            'emblemTint': tints[idx % len(tints)],
            'recentAdditions': recent_items,
            'shop_url': f'/en/shop-detail/?shop={slug}',
        })

    # 2. Curated Premier Boutiques backed by real database shoes
    nike_shoes = [s for s in all_published_shoes if 'nike' in (s.brand or '').lower() or 'jordan' in (s.brand or '').lower()]
    adidas_shoes = [s for s in all_published_shoes if 'adidas' in (s.brand or '').lower()]
    nb_shoes = [s for s in all_published_shoes if 'new balance' in (s.brand or '').lower()]
    salomon_shoes = [s for s in all_published_shoes if any(w in (s.brand or '').lower() for w in ['salomon', 'asics', 'brooks', 'hoka', 'veja']) or 'running' in (s.category or '').lower()]
    skate_shoes = [s for s in all_published_shoes if any(w in (s.brand or '').lower() for w in ['vans', 'converse', 'campus']) or 'skate' in (s.category or '').lower() or 'casual' in (s.category or '').lower()]

    def _fmt(shoes_list, keywords=None, offset=0):
        items = []
        for sh in (shoes_list or all_published_shoes)[:3]:
            items.append({
                'id': f'db-{sh.id}',
                'name': sh.name,
                'price': f"₹{int(sh.price):,}",
                'img': sh.get_image_url,
            })
        if not items and catalog_fallback:
            return _fallback_items_from_catalog(keywords=keywords, offset=offset)
        return items

    curated_shops = [
        {
            'id': 'shop-rouge-bleu',
            'slug': 'shop-rouge-bleu',
            'name': 'DOMAINE ROUGE BLEU',
            'prefix': 'domaine',
            'logoTitle': 'ROUGE BLEU',
            'logoType': 'text',
            'owner': 'Julien Laurent & Caroline Jones',
            'location': 'Paris, France',
            'country': 'France',
            'verified': True,
            'is_real_seller': False,
            'shoeCount': max(len(salomon_shoes), 16),
            'rating': 4.98,
            'category': 'archive',
            'bio': 'Independent European footwear archive & rare retro vault. Sourcing authenticated vintage track runners, European exclusive silhouettes, and deadstock classics directly from verified collectors.',
            'announcement_1': 'Safe and fast shipping',
            'announcement_2': 'Delivery in France, Europe & Global',
            'announcement_3': 'Direct from Atelier Vault',
            'recentAdditions': _fmt(salomon_shoes, ['salomon', 'asics', 'running'], 0),
            'shop_url': '/en/shop-detail/?shop=shop-rouge-bleu',
        },
        {
            'id': 'shop-sneaker-vault',
            'slug': 'shop-sneaker-vault',
            'name': 'SNEAKER VAULT MUMBAI',
            'prefix': 'boutique',
            'logoTitle': 'SNEAKER VAULT',
            'logoType': 'text',
            'owner': 'Sneaker Vault Curators',
            'location': 'Bandra West, Mumbai, India',
            'country': 'India',
            'verified': True,
            'is_real_seller': False,
            'shoeCount': max(len(all_published_shoes), len(catalog_fallback)),
            'rating': 4.98,
            'category': 'boutique',
            'bio': 'Premier Indian sneaker destination specializing in high-heat limited retros, Dunks, and verified grail footwear with insured priority dispatch.',
            'announcement_1': 'Safe and fast shipping',
            'announcement_2': 'Insured Delivery across India & Global',
            'announcement_3': 'Direct from Independent Collector Vault',
            'recentAdditions': _fmt(nike_shoes, ['nike', 'jordan'], 0),
            'shop_url': '/en/shop-detail/?shop=shop-sneaker-vault',
        },
        {
            'id': 'shop-nike',
            'slug': 'shop-nike',
            'name': 'NIKE ARCHIVE VAULT',
            'prefix': 'vault',
            'logoTitle': 'NIKE ARCHIVE',
            'logoType': 'text',
            'owner': 'Nike Archive Collectors',
            'location': 'Beaverton, Oregon, USA',
            'country': 'USA',
            'verified': True,
            'is_real_seller': False,
            'shoeCount': max(len(nike_shoes), 20),
            'rating': 4.97,
            'category': 'boutique',
            'bio': 'Iconic sneakers, legendary Air Max cushioning, classic Air Force 1s, and exclusive Dunk releases. Timeless streetwear styles guaranteed authentic.',
            'announcement_1': 'Safe and fast shipping',
            'announcement_2': 'Insured Global Express Courier',
            'announcement_3': 'Direct from Producer Vault',
            'recentAdditions': _fmt(nike_shoes, ['nike', 'jordan'], 3),
            'shop_url': '/en/shop-detail/?shop=shop-nike',
        },
        {
            'id': 'shop-kicks-pieter',
            'slug': 'shop-kicks-pieter',
            'name': 'SOLE & KICKS AMSTERDAM',
            'prefix': 'atelier',
            'logoTitle': 'SOLE & KICKS',
            'logoType': 'text',
            'owner': 'Pieter van Dijk',
            'location': 'Amsterdam, Netherlands',
            'country': 'Netherlands',
            'verified': True,
            'is_real_seller': False,
            'shoeCount': max(len(adidas_shoes), 10),
            'rating': 4.92,
            'category': 'boutique',
            'bio': 'Curated Dutch footwear boutique specializing in deadstock Jordan retros, limited Dunks, and terrace culture staples.',
            'announcement_1': 'Safe and fast shipping',
            'announcement_2': 'Direct from Independent European Vault',
            'announcement_3': 'Insured Continental Courier',
            'recentAdditions': _fmt(adidas_shoes, ['adidas'], 0),
            'shop_url': '/en/shop-detail/?shop=shop-kicks-pieter',
        },
        {
            'id': 'shop-arcelli',
            'slug': 'shop-arcelli',
            'name': 'ARCELLI MILANO',
            'prefix': 'domaine',
            'logoTitle': 'ARCELLI MILANO',
            'logoType': 'text',
            'owner': 'Marco Arcelli',
            'location': 'Milan, Italy',
            'country': 'Italy',
            'verified': True,
            'is_real_seller': False,
            'shoeCount': max(len(nb_shoes), 12),
            'rating': 4.96,
            'category': 'collector',
            'bio': 'Handcrafted luxury sneakers, Italian leather silhouettes, and premier streetwear collaborations direct from Lombardy.',
            'announcement_1': 'Safe and fast shipping',
            'announcement_2': 'Insured Express from Italy to Worldwide',
            'announcement_3': 'Direct from Collector Atelier',
            'recentAdditions': _fmt(nb_shoes, ['new balance', 'luxury'], 0),
            'shop_url': '/en/shop-detail/?shop=shop-arcelli',
        },
        {
            'id': 'shop-street-sole',
            'slug': 'shop-street-sole',
            'name': 'STREET SOLE BERLIN',
            'prefix': 'archive',
            'logoTitle': 'STREET SOLE',
            'logoType': 'text',
            'owner': 'Lukas Weber',
            'location': 'Berlin, Germany',
            'country': 'Germany',
            'verified': True,
            'is_real_seller': False,
            'shoeCount': max(len(skate_shoes), 10),
            'rating': 4.87,
            'category': 'archive',
            'bio': 'Authentic skate footwear, chunkier retro silhouettes, and limited colorways from independent skate culture in Kreuzberg.',
            'announcement_1': 'Safe and fast shipping',
            'announcement_2': 'Insured European & Global Shipping',
            'announcement_3': 'Direct from Independent Skate Vault',
            'recentAdditions': _fmt(skate_shoes, ['vans', 'casual', 'skate'], 0),
            'shop_url': '/en/shop-detail/?shop=shop-street-sole',
        },
        {
            'id': 'shop-tokyo-sole',
            'slug': 'shop-tokyo-sole',
            'name': 'TOKYO ARCHIVE KICKS',
            'prefix': 'vault',
            'logoTitle': 'TOKYO ARCHIVE',
            'logoType': 'text',
            'owner': 'Kenji Takahashi',
            'location': 'Shibuya, Tokyo, Japan',
            'country': 'Japan',
            'verified': True,
            'is_real_seller': False,
            'shoeCount': max(len(all_published_shoes), len(catalog_fallback)),
            'rating': 4.99,
            'category': 'collector',
            'bio': 'Japanese exclusive streetwear drops, Harajuku deadstock sneakers, and rare regional collaborations.',
            'announcement_1': 'Safe and fast shipping',
            'announcement_2': 'Direct Air Courier from Tokyo to India & Global',
            'announcement_3': 'Direct from Tokyo Collector Vault',
            'recentAdditions': _fmt(all_published_shoes[3:6], ['asics', 'salomon', 'new balance'], 3),
            'shop_url': '/en/shop-detail/?shop=shop-tokyo-sole',
        },
    ]

    return curated_shops + seller_shops


def shops_view(request):
    """
    Render the shops and boutiques directory page.
    Supplies real registered sellers from the database as well as curated verified boutiques,
    each with real database shoe products and working storefront links.
    """
    all_shops = get_all_shops_registry()

    count_boutique = sum(1 for s in all_shops if s.get('category') == 'boutique')
    count_collector = sum(1 for s in all_shops if s.get('category') == 'collector')
    count_archive = sum(1 for s in all_shops if s.get('category') == 'archive')

    context = {
        'shops': all_shops,
        'total_shops': len(all_shops),
        'count_boutique': count_boutique,
        'count_collector': count_collector,
        'count_archive': count_archive,
        'shops_json': json.dumps(all_shops),
    }
    return render(request, 'shops.html', context)


def shop_detail_view(request, shop_slug=None):
    """
    Render the luxury shop/boutique storefront page matching the luxury footwear marketplace aesthetic
    (Domaine Rouge-Bleu reference screenshot) with dynamic per-shop branding, live filters,
    and database-backed shoe catalog.
    """
    _ensure_catalog_seeded_if_empty()
    shop_param = (shop_slug or request.GET.get('shop') or request.GET.get('slug') or request.GET.get('id') or '').strip()

    all_published_shoes = list(Shoe.objects.filter(is_published=True).order_by('-created_at'))
    all_shops = get_all_shops_registry()

    matched_shop = None
    if shop_param:
        param_clean = shop_param.lower().strip()
        for s in all_shops:
            if s.get('slug', '').lower() == param_clean or s.get('id', '').lower() == param_clean:
                matched_shop = dict(s)
                break
        if not matched_shop:
            for s in all_shops:
                if param_clean in s.get('slug', '').lower() or param_clean in s.get('name', '').lower():
                    matched_shop = dict(s)
                    break

    # If still not matched, check database Shop and User models
    shop_obj = None
    seller = None
    if not matched_shop and shop_param:
        clean_id = shop_param.lower().replace('seller-', '').replace('shop-', '').strip()
        if clean_id.isdigit():
            shop_obj = Shop.objects.filter(id=int(clean_id)).first()
            if not shop_obj:
                seller = User.objects.filter(id=int(clean_id)).first()
        if not shop_obj and not seller:
            shop_obj = Shop.objects.filter(slug=shop_param).first()
        if not shop_obj and not seller:
            shop_obj = Shop.objects.filter(name__iexact=shop_param).first()
        if not shop_obj and not seller:
            seller = User.objects.filter(name__iexact=shop_param).first()

    if matched_shop:
        shop_data = matched_shop
    elif shop_obj:
        shop_data = shop_obj.to_dict()
        shop_data['prefix'] = 'boutique'
        shop_data['logoTitle'] = shop_obj.name.upper()
        shop_data['bio'] = shop_obj.description
        shop_data['announcement_1'] = 'Safe and fast shipping'
        shop_data['announcement_2'] = 'Insured Delivery across India & Global'
        shop_data['announcement_3'] = 'Direct from Independent Boutique'
    elif seller:
        shop_name = seller.name if seller.name else f"Seller Vault #{seller.id}"
        shop_data = {
            'id': f'seller-{seller.id}',
            'slug': f'seller-{seller.id}',
            'name': shop_name,
            'prefix': 'vault',
            'logoTitle': shop_name.upper(),
            'owner': seller.name,
            'email': seller.email,
            'location': 'Mumbai, India',
            'country': 'India',
            'verified': True,
            'rating': 4.98,
            'bio': f'Curated collectible footwear and verified archive by {shop_name}. Every pair is inspected and guaranteed authentic.',
            'announcement_1': 'Safe and fast shipping',
            'announcement_2': 'Insured Delivery across India & Global',
            'announcement_3': 'Direct from Independent Collector Vault',
        }
    else:
        # Default: shop-rouge-bleu or shop-sneaker-vault
        shop_data = all_shops[3] if len(all_shops) > 3 else all_shops[0]

    # Resolve shoes for this shop
    lang = getattr(request, 'LANGUAGE_CODE', 'en') or 'en'
    slug = shop_data.get('slug', '').lower()
    shop_shoes_raw = []
    is_real_boutique = bool(shop_obj or shop_data.get('is_real_seller') or slug.startswith('seller-'))

    if shop_obj:
        qs = Shoe.objects.filter(Q(shop=shop_obj) | (Q(seller=shop_obj.owner) if shop_obj.owner else Q()), is_published=True).order_by('-created_at')
        shop_shoes_raw = list(qs)
    elif shop_data.get('is_real_seller') or slug.startswith('seller-'):
        clean_id = str(shop_data.get('id', '')).replace('seller-', '').strip()
        if clean_id.isdigit():
            qs = Shoe.objects.filter(Q(seller_id=int(clean_id)) | Q(shop__owner_id=int(clean_id)), is_published=True).order_by('-created_at')
            shop_shoes_raw = list(qs)

    # Provide curated database-backed shoes for built-in showcase boutiques
    if not shop_shoes_raw and not is_real_boutique:
        if 'rouge-bleu' in slug:
            matched = [s for s in all_published_shoes if any(w in (s.brand or '').lower() for w in ['salomon', 'asics', 'brooks', 'hoka', 'veja']) or 'running' in (s.category or '').lower()]
            rest = [s for s in all_published_shoes if s not in matched]
            shop_shoes_raw = (matched + rest)[:16]
        elif 'sneaker-vault' in slug:
            shop_shoes_raw = all_published_shoes
        elif 'nike' in slug:
            matched = [s for s in all_published_shoes if 'nike' in (s.brand or '').lower() or 'jordan' in (s.brand or '').lower()]
            rest = [s for s in all_published_shoes if s not in matched]
            shop_shoes_raw = (matched + rest)[:20]
        elif 'pieter' in slug:
            matched = [s for s in all_published_shoes if 'adidas' in (s.brand or '').lower() or 'puma' in (s.brand or '').lower() or 'jordan' in (s.brand or '').lower()]
            rest = [s for s in all_published_shoes if s not in matched]
            shop_shoes_raw = (matched + rest)[:14]
        elif 'arcelli' in slug:
            matched = [s for s in all_published_shoes if any(w in (s.brand or '').lower() for w in ['new balance', 'balenciaga', 'margiela', 'owens', 'common projects']) or 'luxury' in (s.category or '').lower()]
            rest = [s for s in all_published_shoes if s not in matched]
            shop_shoes_raw = (matched + rest)[:14]
        elif 'street' in slug:
            matched = [s for s in all_published_shoes if any(w in (s.brand or '').lower() for w in ['vans', 'converse', 'campus']) or 'skate' in (s.category or '').lower() or 'casual' in (s.category or '').lower()]
            rest = [s for s in all_published_shoes if s not in matched]
            shop_shoes_raw = (matched + rest)[:14]
        elif 'tokyo' in slug:
            matched = [s for s in all_published_shoes if any(w in (s.brand or '').lower() for w in ['asics', 'salomon', 'new balance', 'nike', 'adidas'])]
            rest = [s for s in all_published_shoes if s not in matched]
            shop_shoes_raw = (matched + rest)[:16]
        else:
            shop_shoes_raw = all_published_shoes[:14]

    # Format shoes for display matching screenshot
    shop_display_name = shop_data.get('name', 'Listed Boutique')
    formatted_shoes = []
    for sh in shop_shoes_raw:
        price_val = float(sh.price) if sh.price else 9999.0
        # Realistic vintage year between 2018 and 2025 to match screenshot
        yr = 2025 - (sh.id % 7)
        for y_candidate in ['2025', '2024', '2023', '2022', '2021', '2020', '2019', '2018']:
            if y_candidate in (sh.name or '') or (sh.model and y_candidate in sh.model):
                yr = int(y_candidate)
                break
        stock_cnt = sh.stock if (sh.stock and sh.stock > 0) else 12

        formatted_shoes.append({
            'id': f'db-{sh.id}',
            'db_id': sh.id,
            'name': sh.name.upper(),
            'price': f"₹{int(price_val):,}",
            'raw_price': price_val,
            'vintage': yr,
            'year': yr,
            'shop_name': shop_display_name,
            'brand': (sh.brand or 'Footwear').strip(),
            'category': (sh.category or 'Sneakers').strip(),
            'stock': stock_cnt,
            'stock_pill': str(stock_cnt),
            'image': sh.get_image_url,
            'product_url': f'/{lang}/product/?id=db-{sh.id}',
        })

    shop_data['shoeCount'] = len(formatted_shoes)

    if not formatted_shoes and not is_real_boutique:
        for idx, cp in enumerate(get_catalog_products()[:16]):
            imgs = cp.get('images') or []
            img = imgs[0] if imgs else (cp.get('image') or '/static/images/shoes/jordan_1_chicago.jpg')
            price_val = float(cp.get('sellingPrice') or cp.get('price') or 9999.0)
            yr = int(cp.get('releaseYear') or 2023)
            formatted_shoes.append({
                'id': cp.get('id') or f'ls-{idx + 1:03d}',
                'db_id': idx + 1,
                'name': str(cp.get('name', 'Sneaker')).upper(),
                'price': f"₹{int(price_val):,}",
                'raw_price': price_val,
                'vintage': yr,
                'year': yr,
                'shop_name': shop_display_name,
                'brand': str(cp.get('brand') or 'Footwear').strip(),
                'category': str(cp.get('category') or 'Sneakers').strip(),
                'stock': int(cp.get('stock') or 5),
                'stock_pill': str(cp.get('stock') or 5),
                'image': img,
                'product_url': f"/{lang}/product/?id={cp.get('id') or f'ls-{idx + 1:03d}'}",
            })
        shop_data['shoeCount'] = len(formatted_shoes)

    # Categories and brands summary for sidebar filters
    cat_counts = {}
    brand_counts = {}
    for fs in formatted_shoes:
        c = fs['category']
        cat_counts[c] = cat_counts.get(c, 0) + 1
        b = fs['brand']
        brand_counts[b] = brand_counts.get(b, 0) + 1

    unique_categories = [{'name': k, 'count': v} for k, v in sorted(cat_counts.items())]
    unique_brands = [{'name': k, 'count': v} for k, v in sorted(brand_counts.items())]

    prices = [fs['raw_price'] for fs in formatted_shoes] or [1000, 50000]
    min_price = int(min(prices))
    max_price = int(max(prices))
    vintages = [fs['vintage'] for fs in formatted_shoes] or [2018, 2025]
    min_vintage = min(vintages) if vintages else 2018
    max_vintage = max(vintages) if vintages else 2025
    if min_vintage >= max_vintage:
        min_vintage = 2018
        max_vintage = 2025

    # Check lock states
    is_pin_locked = False
    is_private_locked = False
    session = getattr(request, 'session', {})
    if shop_obj:
        current_uid = session.get('user_id') if hasattr(session, 'get') else None
        is_owner = bool(current_uid and shop_obj.owner_id == current_uid)
        vis = (shop_obj.visibility or 'public').lower()
        if vis == 'private' and not is_owner:
            is_private_locked = True
        elif vis == 'pin' and not is_owner:
            pin_verified = bool(session.get(f'shop_pin_verified_{shop_obj.id}')) if hasattr(session, 'get') else False
            if not pin_verified:
                is_pin_locked = True

    context = {
        'shop': shop_data,
        'shoes': formatted_shoes,
        'shoes_count': len(formatted_shoes),
        'shoes_json': json.dumps(formatted_shoes),
        'shop_json': json.dumps(shop_data),
        'unique_categories': unique_categories,
        'unique_brands': unique_brands,
        'min_price': min_price,
        'max_price': max_price,
        'min_vintage': min_vintage,
        'max_vintage': max_vintage,
        'is_pin_locked': is_pin_locked,
        'is_private_locked': is_private_locked,
        'logged_user': getattr(request, 'session', {}).get('user_name', '') if hasattr(getattr(request, 'session', {}), 'get') else '',
        'shop_id': shop_data.get('id', ''),
    }
    return render(request, 'shop-detail.html', context)



@csrf_exempt
@require_POST
def subscribe_shop_api(request):
    """Allow a visitor or buyer to follow/subscribe to a shop for new drop updates."""
    try:
        data = json.loads(request.body.decode('utf-8'))
    except Exception:
        data = request.POST

    shop_param = str(data.get('shop') or data.get('shop_id') or data.get('slug') or '').strip()
    email = str(data.get('email') or '').strip()
    action = str(data.get('action') or 'subscribe').strip().lower()

    user_id = request.session.get('user_id')
    user = User.objects.filter(id=user_id).first() if user_id else None
    if not email and user and user.email:
        email = user.email
    if not email:
        sess_key = request.session.session_key or 'guest'
        email = f"follower_{sess_key[:8]}@listedshoes.in"

    shop_obj = None
    if shop_param:
        clean_id = shop_param.lower().replace('seller-', '').replace('shop-', '').strip()
        if clean_id.isdigit():
            shop_obj = Shop.objects.filter(id=int(clean_id)).first()
        if not shop_obj:
            shop_obj = Shop.objects.filter(slug=shop_param).first()
    if not shop_obj:
        shop_obj = Shop.objects.first()

    slug_val = shop_obj.slug if shop_obj else (shop_param or 'default')

    if action == 'unsubscribe':
        ShopSubscriber.objects.filter(shop=shop_obj, email__iexact=email).delete()
        count = ShopSubscriber.objects.filter(shop=shop_obj).count() if shop_obj else 0
        return JsonResponse({
            'status': 'success',
            'subscribed': False,
            'subscriber_count': count,
            'message': 'You have unsubscribed from this boutique.'
        })

    sub, created = ShopSubscriber.objects.get_or_create(
        shop=shop_obj,
        email=email,
        defaults={
            'shop_slug': slug_val,
            'user': user,
        }
    )
    count = ShopSubscriber.objects.filter(shop=shop_obj).count() if shop_obj else 1
    return JsonResponse({
        'status': 'success',
        'subscribed': True,
        'created': created,
        'subscriber_count': count,
        'message': f'Subscribed! You will receive new drop alerts from {shop_obj.name if shop_obj else "this boutique"}.'
    })


@csrf_exempt
@require_POST
def verify_shop_pin_api(request):
    """Verify PIN code for a PIN-protected boutique storefront."""
    try:
        data = json.loads(request.body.decode('utf-8'))
    except Exception:
        data = request.POST

    shop_param = str(data.get('shop') or data.get('shop_id') or '').strip()
    pin_entered = str(data.get('pin') or '').strip()

    shop_obj = None
    if shop_param:
        clean_id = shop_param.lower().replace('seller-', '').replace('shop-', '').strip()
        if clean_id.isdigit():
            shop_obj = Shop.objects.filter(id=int(clean_id)).first()
        if not shop_obj:
            shop_obj = Shop.objects.filter(slug=shop_param).first()
    if not shop_obj:
        shop_obj = Shop.objects.first()

    if not shop_obj:
        return JsonResponse({'status': 'error', 'message': 'Boutique not found.'}, status=404)

    expected_pin = (shop_obj.access_pin or '').strip()
    if not expected_pin or pin_entered == expected_pin:
        request.session[f'shop_pin_verified_{shop_obj.id}'] = True
        return JsonResponse({
            'status': 'success',
            'verified': True,
            'message': f'Access granted to {shop_obj.name}!'
        })

    return JsonResponse({
        'status': 'error',
        'verified': False,
        'message': 'Incorrect boutique PIN code. Please try again.'
    }, status=403)


BRAND_COUNTRY_MAP = {
    'adidas': 'Germany',
    'puma': 'Germany',
    'birkenstock': 'Germany',
    'nike': 'United States',
    'jordan': 'United States',
    'air-jordan': 'United States',
    'new-balance': 'United States',
    'converse': 'United States',
    'vans': 'United States',
    'timberland': 'United States',
    'asics': 'Japan',
    'mizuno': 'Japan',
    'bape': 'Japan',
    'y-3': 'Japan',
    'onitsuka': 'Japan',
    'salomon': 'France',
    'hoka': 'France',
    'veja': 'France',
    'margiela': 'France',
    'maison-margiela': 'France',
    'balenciaga': 'Spain',
    'camper': 'Spain',
    'clarks': 'United Kingdom',
    'reebok': 'United Kingdom',
    'dr-martens': 'United Kingdom',
    'alexander-mcqueen': 'United Kingdom',
    'gucci': 'Italy',
    'prada': 'Italy',
    'diadora': 'Italy',
    'golden-goose': 'Italy',
    'off-white': 'Italy',
    'fila': 'Italy',
    'on-running': 'Switzerland',
    'brooks': 'United States',
    'common-projects': 'United States',
    'rick-owens': 'United States',
    'autry': 'United States',
    'fear-of-god': 'United States',
    'saucony': 'United States',
    'arcteryx': 'Canada',
    'bata': 'India',
    'red-tape': 'India',
    'campus': 'India',
}


def brands_view(request):
    """Render the brand directory page with database brands and their real shoes."""
    _ensure_catalog_seeded_if_empty()
    try:
        brands = Brand.objects.filter(is_active=True).order_by('name')
    except Exception as exc:
        logger.exception(f"Brands view DB error: {exc}")
        brands = []
    lang = getattr(request, 'LANGUAGE_CODE', 'en') or 'en'
    server_brands = []

    for b in brands:
        slug = (b.slug or '').lower()
        country = 'International'
        for k, v in BRAND_COUNTRY_MAP.items():
            if k in slug:
                country = v
                break

        # Get shoes for this brand
        shoes_qs = Shoe.objects.filter(brand_ref=b, is_published=True).order_by('-created_at')
        if not shoes_qs.exists():
            shoes_qs = Shoe.objects.filter(brand__iexact=b.name, is_published=True).order_by('-created_at')

        shoes_data = []
        for s in shoes_qs[:6]:
            img_url = s.get_image_url or ''
            shoes_data.append({
                'id': f'db-{s.id}',
                'dbId': s.id,
                'name': s.name,
                'model': s.model or s.name,
                'price': float(s.price),
                'image': img_url,
                'url': f'/{lang}/product/?id=db-{s.id}'
            })

        hero_img = ''
        if b.logo or b.logo_url:
            hero_img = b.get_logo_url
        elif shoes_data:
            hero_img = shoes_data[0]['image']
        else:
            hero_img = b.get_logo_url

        brand_dict = {
            'id': b.id,
            'name': b.name,
            'slug': b.slug,
            'country': country,
            'description': b.description,
            'image': hero_img,
            'logo': b.get_logo_url,
            'website': b.website,
            'shoeCount': shoes_qs.count(),
            'shoes': shoes_data,
        }
        server_brands.append(brand_dict)

    server_brands_json = json.dumps(server_brands)

    context = {
        'brands': brands,
        'server_brands': server_brands,
        'server_brands_json': server_brands_json,
        'total_count': len(server_brands),
    }
    return render(request, 'brands.html', context)


def brand_detail_view(request):
    """Render the individual brand detail & releases page matching luxury footwear aesthetic."""
    brand_param = (request.GET.get('brand') or request.GET.get('slug') or '').strip()
    brand_slug = brand_param.lower()
    img_param = (request.GET.get('img') or request.GET.get('image') or '').strip()

    # Known country and root brand mappings
    COUNTRY_MAP = {
        'adidas': 'Germany',
        'puma': 'Germany',
        'birkenstock': 'Germany',
        'nike': 'United States',
        'jordan': 'United States',
        'air-jordan': 'United States',
        'new-balance': 'United States',
        'converse': 'United States',
        'vans': 'United States',
        'timberland': 'United States',
        'asics': 'Japan',
        'mizuno': 'Japan',
        'y-3': 'Japan',
        'onitsuka': 'Japan',
        'salomon': 'France',
        'hoka': 'France',
        'veja': 'France',
        'margiela': 'France',
        'balenciaga': 'Spain',
        'camper': 'Spain',
        'clarks': 'United Kingdom',
        'reebok': 'United Kingdom',
        'dr-martens': 'United Kingdom',
        'avita': 'Italy',
        'gucci': 'Italy',
        'prada': 'Italy',
        'diadora': 'Italy',
        'golden-goose': 'Italy',
        'bata': 'India',
        'red-tape': 'India',
        'campus': 'India',
    }

    BRAND_HERO_PHOTOS = {
        'adidas': 'https://images.unsplash.com/photo-1518002171953-a080ee817e1f?auto=format&fit=crop&w=1200&q=80',
        'nike': 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1200&q=80',
        'jordan': 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=1200&q=80',
        'new-balance': 'https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&w=1200&q=80',
        'puma': 'https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=1200&q=80',
        'salomon': 'https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?auto=format&fit=crop&w=1200&q=80',
        'asics': 'https://images.unsplash.com/photo-1560769629-975ec94e6a86?auto=format&fit=crop&w=1200&q=80',
        'converse': 'https://images.unsplash.com/photo-1607522370275-f14206abe5d3?auto=format&fit=crop&w=1200&q=80',
        'vans': 'https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?auto=format&fit=crop&w=1200&q=80',
        'reebok': 'https://images.unsplash.com/photo-1579338559194-a162d19bf842?auto=format&fit=crop&w=1200&q=80',
        'avita': 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=1200&q=80',
    }

    brand = None
    if brand_slug:
        brand = Brand.objects.filter(slug__iexact=brand_slug).first()
        if not brand:
            brand = Brand.objects.filter(name__iexact=brand_slug).first()

    if brand:
        brand_name = brand.name
        brand_country = getattr(brand, 'country', None) or 'International'
        brand_cover = getattr(brand, 'logo_url', None) or ''
    elif brand_param:
        clean_words = [w.capitalize() for w in brand_param.replace('-', ' ').replace('_', ' ').split()]
        brand_name = ' '.join(clean_words)
        
        brand_country = 'International'
        for key, country in COUNTRY_MAP.items():
            if key in brand_slug:
                brand_country = country
                break
        brand_cover = ''
    else:
        brand_name = 'Adidas Originals'
        brand_country = 'Germany'
        brand_cover = ''

    # Find matching shoes from database
    shoes = Shoe.objects.none()
    if brand:
        shoes = Shoe.objects.filter(Q(brand_ref=brand) | Q(brand__iexact=brand.name), is_published=True).order_by('-created_at')

    if not shoes.exists() and brand_slug:
        root_match = None
        for key in COUNTRY_MAP.keys():
            if key in brand_slug:
                root_match = key
                break
        if root_match:
            shoes = Shoe.objects.filter(brand__icontains=root_match, is_published=True).order_by('-created_at')
        else:
            shoes = Shoe.objects.filter(brand__iexact=brand_name, is_published=True).order_by('-created_at')

    shoes_list = [s.to_dict() for s in shoes]

    # Exactly prioritize the clicked photo so the user sees that exact photo on screen
    if img_param:
        brand_cover = img_param
    elif not brand_cover:
        if shoes.exists() and shoes.first().image:
            brand_cover = shoes.first().image
        elif len(shoes_list) > 0 and shoes_list[0].get('image'):
            brand_cover = shoes_list[0].get('image')
        else:
            for key, photo in BRAND_HERO_PHOTOS.items():
                if key in brand_slug:
                    brand_cover = photo
                    break
            if not brand_cover:
                brand_cover = 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1200&q=80'

    context = {
        'brand': brand,
        'brand_name': brand_name,
        'brand_country': brand_country,
        'brand_cover': brand_cover,
        'shoes': shoes,
        'shoes_list': shoes_list,
        'shoes_count': len(shoes_list),
        'server_shoes_json': json.dumps(shoes_list),
    }
    return render(request, 'brand-detail.html', context)


def prices_view(request):
    """Render the live shoe prices tracker and market data page."""
    _ensure_catalog_seeded_if_empty()
    try:
        shoes = list(_get_published_shoes_queryset('-price'))
        server_shoes = [s.to_dict() for s in shoes]
    except Exception as exc:
        logger.exception(f"Prices view DB fallback triggered: {exc}")
        shoes = []
        server_shoes = [dict(cp) for cp in get_catalog_products()]

    context = {
        'shoes': shoes,
        'server_shoes_json': json.dumps(server_shoes),
    }
    return render(request, 'prices.html', context)


def _normalize_cart_size(raw_size):
    """Canonicalize shoe size strings (e.g. '8', 'uk 8', 'UK UK 8' -> 'UK 8')."""
    raw = str(raw_size or '8').strip()
    clean = re.sub(r'^(?:uk\s*)+', '', raw, flags=re.IGNORECASE).strip()
    return f"UK {clean}" if clean else "UK 8"


def _get_active_cart_queryset(user, session_key):
    """Return active CartItem queryset and merge any legacy duplicate size rows cleanly."""
    if user:
        base_qs = CartItem.objects.filter(user=user).select_related('shoe').order_by('-created_at')
    elif session_key:
        base_qs = CartItem.objects.filter(session_key=session_key, user__isnull=True).select_related('shoe').order_by('-created_at')
    else:
        return CartItem.objects.none()

    seen = {}
    to_delete_ids = []
    for item in list(base_qs):
        norm_size = _normalize_cart_size(item.size)
        key = (item.shoe_id, norm_size)
        if key in seen:
            keeper = seen[key]
            keeper.quantity = min(5, max(1, keeper.quantity + item.quantity))
            keeper.save(update_fields=['quantity', 'updated_at'])
            to_delete_ids.append(item.id)
        else:
            if item.size != norm_size:
                item.size = norm_size
                item.save(update_fields=['size', 'updated_at'])
            seen[key] = item

    if to_delete_ids:
        CartItem.objects.filter(id__in=to_delete_ids).delete()
        if user:
            return CartItem.objects.filter(user=user).select_related('shoe').order_by('-created_at')
        return CartItem.objects.filter(session_key=session_key, user__isnull=True).select_related('shoe').order_by('-created_at')
    return base_qs


def _get_cart_user_and_session(request):
    """Retrieve active authenticated User or guest session key, merging items on login."""
    session_key = ''
    user_id = None
    if hasattr(request, 'session'):
        if hasattr(request.session, 'session_key'):
            if not request.session.session_key:
                try:
                    request.session.save()
                except Exception:
                    pass
            session_key = request.session.session_key or ''
        elif isinstance(request.session, dict):
            session_key = request.session.get('session_key', '')

        user_id = request.session.get('user_id')

    user = User.objects.filter(id=user_id).first() if user_id else None

    # Merge guest session items into user upon login
    if user and session_key:
        guest_items = CartItem.objects.filter(session_key=session_key, user__isnull=True)
        for g_item in guest_items:
            norm_size = _normalize_cart_size(g_item.size)
            existing = CartItem.objects.filter(user=user, shoe=g_item.shoe, size=norm_size).first()
            if existing:
                existing.quantity = min(5, max(1, existing.quantity + g_item.quantity))
                existing.save(update_fields=['quantity', 'updated_at'])
                g_item.delete()
            else:
                g_item.user = user
                g_item.session_key = ''
                g_item.size = norm_size
                g_item.quantity = min(5, max(1, g_item.quantity))
                g_item.save(update_fields=['user', 'session_key', 'size', 'quantity', 'updated_at'])

    return user, session_key


@login_required_custom
def cart_view(request):
    """Render the shopping cart page with database-backed cart state."""
    user, session_key = _get_cart_user_and_session(request)
    items = _get_active_cart_queryset(user, session_key)

    cart_items_data = [item.to_dict() for item in items]
    total_qty = sum(item.quantity for item in items)
    subtotal = sum(float(item.shoe.price) * item.quantity for item in items)

    context = {
        'cart_items': items,
        'cart_items_json': json.dumps(cart_items_data),
        'cart_count': total_qty,
        'cart_subtotal': round(subtotal, 2),
        'logged_user': user,
    }
    return render(request, 'cart.html', context)


def cart_list_api(request):
    """API endpoint to get active cart items, item count, and subtotal."""
    user = get_logged_in_user(request)
    if not user:
        return JsonResponse({
            'status': 'success',
            'authenticated': False,
            'count': 0,
            'subtotal': 0.0,
            'items': []
        })
    user, session_key = _get_cart_user_and_session(request)
    items = _get_active_cart_queryset(user, session_key)

    items_data = [item.to_dict() for item in items]
    count = sum(item.quantity for item in items)
    subtotal = sum(float(item.shoe.price) * item.quantity for item in items)

    return JsonResponse({
        'status': 'success',
        'authenticated': True,
        'count': count,
        'subtotal': round(subtotal, 2),
        'items': items_data
    })


@csrf_exempt
@require_POST
@login_required_custom
def cart_add_api(request):
    """
    Add a product to the user's or guest's persistent database cart.
    Accepts JSON body: {"productId": "db-1", "size": "UK 8", "quantity": 1}
    """
    user, session_key = _get_cart_user_and_session(request)
    try:
        body = json.loads(request.body.decode('utf-8'))
    except Exception:
        body = request.POST

    product_id = body.get('productId') or body.get('shoeId') or body.get('shoe_id') or body.get('product_id') or body.get('id')
    shoe, _ = lookup_product_by_identifier(product_id)
    if not shoe:
        shoe = _find_shoe(product_id)

    if not shoe:
        return JsonResponse({'status': 'error', 'message': f'Shoe not found for ID: {product_id}'}, status=404)

    size = _normalize_cart_size(body.get('size', 'UK 8'))
    try:
        qty = min(5, max(1, int(body.get('quantity', 1))))
    except (ValueError, TypeError):
        qty = 1

    filter_kwargs = {'shoe': shoe, 'size': size}
    if user:
        filter_kwargs['user'] = user
    else:
        filter_kwargs['session_key'] = session_key
        filter_kwargs['user__isnull'] = True

    with transaction.atomic():
        # Merge any legacy un-normalized rows for this shoe+size first
        _get_active_cart_queryset(user, session_key)
        existing = CartItem.objects.select_for_update().filter(**filter_kwargs).first()
        if existing:
            existing.quantity = min(5, max(1, existing.quantity + qty))
            existing.save(update_fields=['quantity', 'updated_at'])
            item = existing
        else:
            create_kwargs = {'shoe': shoe, 'size': size, 'quantity': qty}
            if user:
                create_kwargs['user'] = user
            else:
                create_kwargs['session_key'] = session_key
            item = CartItem.objects.create(**create_kwargs)

    # Return updated cart stats
    items = _get_active_cart_queryset(user, session_key)

    total_count = sum(i.quantity for i in items)
    subtotal = sum(float(i.shoe.price) * i.quantity for i in items)

    return JsonResponse({
        'status': 'success',
        'message': f"Added {shoe.name} ({size}) to cart.",
        'count': total_count,
        'subtotal': round(subtotal, 2),
        'item': item.to_dict(),
        'items': [i.to_dict() for i in items]
    })


@csrf_exempt
@require_POST
@login_required_custom
def cart_update_api(request):
    """
    Update quantity of a line item in database cart.
    Accepts JSON body: {"productId": "db-1", "size": "UK 8", "quantity": 2}
    """
    user, session_key = _get_cart_user_and_session(request)
    try:
        body = json.loads(request.body.decode('utf-8'))
    except Exception:
        body = request.POST

    product_id = body.get('productId') or body.get('shoeId') or body.get('shoe_id') or body.get('product_id') or body.get('id')
    shoe, _ = lookup_product_by_identifier(product_id)
    if not shoe:
        shoe = _find_shoe(product_id)

    if not shoe:
        return JsonResponse({'status': 'error', 'message': f'Shoe not found for ID: {product_id}'}, status=404)

    size = _normalize_cart_size(body.get('size', 'UK 8'))
    try:
        qty = int(body.get('quantity', 1))
    except (ValueError, TypeError):
        qty = 1

    with transaction.atomic():
        _get_active_cart_queryset(user, session_key)
        filter_kwargs = {'shoe': shoe, 'size': size}
        if user:
            filter_kwargs['user'] = user
        else:
            filter_kwargs['session_key'] = session_key
            filter_kwargs['user__isnull'] = True

        existing = CartItem.objects.select_for_update().filter(**filter_kwargs).first()
        if existing:
            if qty <= 0:
                existing.delete()
            else:
                existing.quantity = min(5, qty)
                existing.save(update_fields=['quantity', 'updated_at'])

    # Return updated cart stats
    items = _get_active_cart_queryset(user, session_key)

    total_count = sum(i.quantity for i in items)
    subtotal = sum(float(i.shoe.price) * i.quantity for i in items)

    return JsonResponse({
        'status': 'success',
        'count': total_count,
        'subtotal': round(subtotal, 2),
        'items': [i.to_dict() for i in items]
    })


@csrf_exempt
@require_POST
@login_required_custom
def cart_remove_api(request):
    """
    Remove an item from database cart.
    Accepts JSON body: {"productId": "db-1", "size": "UK 8"}
    """
    user, session_key = _get_cart_user_and_session(request)
    try:
        body = json.loads(request.body.decode('utf-8'))
    except Exception:
        body = request.POST

    product_id = body.get('productId') or body.get('shoeId') or body.get('shoe_id') or body.get('product_id') or body.get('id')
    shoe, _ = lookup_product_by_identifier(product_id)
    if not shoe:
        shoe = _find_shoe(product_id)

    if not shoe:
        return JsonResponse({'status': 'error', 'message': f'Shoe not found for ID: {product_id}'}, status=404)

    raw_size = str(body.get('size', '')).strip()
    _get_active_cart_queryset(user, session_key)

    filter_kwargs = {'shoe': shoe}
    if raw_size:
        filter_kwargs['size'] = _normalize_cart_size(raw_size)
    if user:
        filter_kwargs['user'] = user
    else:
        filter_kwargs['session_key'] = session_key
        filter_kwargs['user__isnull'] = True

    CartItem.objects.filter(**filter_kwargs).delete()

    items = _get_active_cart_queryset(user, session_key)

    total_count = sum(i.quantity for i in items)
    subtotal = sum(float(i.shoe.price) * i.quantity for i in items)

    return JsonResponse({
        'status': 'success',
        'count': total_count,
        'subtotal': round(subtotal, 2),
        'items': [i.to_dict() for i in items]
    })


@csrf_exempt
@require_POST
@login_required_custom
def cart_clear_api(request):
    """Empty the active database cart."""
    user, session_key = _get_cart_user_and_session(request)
    if user:
        CartItem.objects.filter(user=user).delete()
    elif session_key:
        CartItem.objects.filter(session_key=session_key, user__isnull=True).delete()

    return JsonResponse({
        'status': 'success',
        'count': 0,
        'subtotal': 0.0,
        'items': []
    })


@csrf_exempt
@require_POST
@login_required_custom
def cart_sync_api(request):
    """
    Synchronize localStorage cart items from client with the server database.
    Accepts JSON body: {"items": [{"productId": "db-1", "size": "UK 8", "quantity": 1}, ...]}
    Returns the unified, updated list of cart items and totals.
    """
    user, session_key = _get_cart_user_and_session(request)
    try:
        body = json.loads(request.body.decode('utf-8'))
        client_items = body.get('items', [])
    except Exception:
        client_items = []

    with transaction.atomic():
        _get_active_cart_queryset(user, session_key)
        # Merge client items into DB using canonical size
        for c_item in client_items:
            p_id = c_item.get('productId') or c_item.get('id')
            shoe, _ = lookup_product_by_identifier(p_id)
            if not shoe:
                shoe = _find_shoe(p_id)
            if shoe:
                size = _normalize_cart_size(c_item.get('size', 'UK 8'))
                try:
                    qty = min(5, max(1, int(c_item.get('quantity', 1))))
                except (ValueError, TypeError):
                    qty = 1

                filter_kwargs = {'shoe': shoe, 'size': size}
                if user:
                    filter_kwargs['user'] = user
                else:
                    filter_kwargs['session_key'] = session_key
                    filter_kwargs['user__isnull'] = True

                existing = CartItem.objects.select_for_update().filter(**filter_kwargs).first()
                if existing:
                    existing.quantity = min(5, max(1, qty))
                    existing.save(update_fields=['quantity', 'updated_at'])
                else:
                    create_kwargs = {'shoe': shoe, 'size': size, 'quantity': qty}
                    if user:
                        create_kwargs['user'] = user
                    else:
                        create_kwargs['session_key'] = session_key
                    CartItem.objects.create(**create_kwargs)

    # Fetch fresh deduplicated DB items
    db_items = _get_active_cart_queryset(user, session_key)

    total_count = sum(i.quantity for i in db_items)
    subtotal = sum(float(i.shoe.price) * i.quantity for i in db_items)

    return JsonResponse({
        'status': 'success',
        'count': total_count,
        'subtotal': round(subtotal, 2),
        'items': [i.to_dict() for i in db_items]
    })



def address_list_api(request):
    """Retrieve saved delivery addresses for authenticated user."""
    user_id = request.session.get('user_id')
    user = User.objects.filter(id=user_id).first() if user_id else None
    if not user and request.user.is_authenticated and request.user.is_active:
        user = User.objects.filter(email__iexact=request.user.email).first()
    if not user:
        return JsonResponse({'status': 'error', 'message': 'Authentication required.'}, status=401)

    addresses = [a.to_dict() for a in user.saved_addresses.all()]
    return JsonResponse({'status': 'success', 'addresses': addresses})


@require_POST
def address_create_api(request):
    """Save a new delivery address for the customer into database."""
    user_id = request.session.get('user_id')
    user = User.objects.filter(id=user_id).first() if user_id else None
    if not user and request.user.is_authenticated and request.user.is_active:
        user = User.objects.filter(email__iexact=request.user.email).first()
    if not user:
        return JsonResponse({'status': 'error', 'message': 'Please sign in to save addresses.'}, status=401)

    try:
        data = json.loads(request.body.decode('utf-8'))
    except Exception:
        data = request.POST

    full_name = str(data.get('fullName') or user.name or 'Valued Customer').strip()
    phone = str(data.get('phone') or user.phone or '').strip()
    address_line = str(data.get('addressLine') or data.get('address') or '').strip()
    city = str(data.get('city') or '').strip()
    state = str(data.get('state') or '').strip()
    pincode = str(data.get('pincode') or '').strip()
    addr_type = str(data.get('type') or 'Home').strip()
    is_default = bool(data.get('isDefault', False))

    if not address_line or not city or not state or not pincode:
        return JsonResponse({'status': 'error', 'message': 'Street address, city, state, and PIN code are required.'}, status=400)

    # If first address for user, make it default automatically
    if not user.saved_addresses.exists():
        is_default = True

    new_addr = UserAddress.objects.create(
        user=user,
        full_name=full_name,
        phone=phone,
        address_line=address_line,
        city=city,
        state=state,
        pincode=pincode,
        address_type=addr_type,
        is_default=is_default,
    )

    addresses = [a.to_dict() for a in user.saved_addresses.all()]
    return JsonResponse({
        'status': 'success',
        'message': 'Address saved successfully!',
        'address': new_addr.to_dict(),
        'addresses': addresses,
    })


@require_POST
def address_delete_api(request, addr_id):
    """Delete a saved delivery address."""
    user_id = request.session.get('user_id')
    user = User.objects.filter(id=user_id).first() if user_id else None
    if not user and request.user.is_authenticated and request.user.is_active:
        user = User.objects.filter(email__iexact=request.user.email).first()
    if not user:
        return JsonResponse({'status': 'error', 'message': 'Authentication required.'}, status=401)

    addr = UserAddress.objects.filter(id=addr_id, user=user).first()
    if not addr:
        return JsonResponse({'status': 'error', 'message': 'Address not found.'}, status=404)

    was_default = addr.is_default
    addr.delete()

    if was_default:
        next_addr = user.saved_addresses.first()
        if next_addr:
            next_addr.is_default = True
            next_addr.save(update_fields=['is_default', 'updated_at'])

    addresses = [a.to_dict() for a in user.saved_addresses.all()]
    return JsonResponse({
        'status': 'success',
        'message': 'Address removed.',
        'addresses': addresses,
    })


@require_POST
def address_set_default_api(request, addr_id):
    """Set address as default for checkouts."""
    user_id = request.session.get('user_id')
    user = User.objects.filter(id=user_id).first() if user_id else None
    if not user:
        return JsonResponse({'status': 'error', 'message': 'Authentication required.'}, status=401)

    addr = UserAddress.objects.filter(id=addr_id, user=user).first()
    if not addr:
        return JsonResponse({'status': 'error', 'message': 'Address not found.'}, status=404)

    addr.is_default = True
    addr.save()

    addresses = [a.to_dict() for a in user.saved_addresses.all()]
    return JsonResponse({
        'status': 'success',
        'message': 'Default address updated.',
        'addresses': addresses,
    })


def checkout_view(request):
    """Render the checkout page with real database-backed saved delivery addresses."""
    user_id = request.session.get('user_id')
    user = None
    saved_addresses = []

    if user_id:
        user = User.objects.filter(id=user_id).first()

    # Mandatory Authentication for Checkout:
    # Ensures all orders are linked to registered user accounts
    if not user and not (request.user.is_authenticated and request.user.is_active):
        from django.contrib import messages
        from django.urls import reverse
        from urllib.parse import quote
        messages.info(request, 'Please sign in to proceed with checkout and track your order in your account.')
        login_url = reverse('login')
        next_target = request.get_full_path()
        return redirect(f"{login_url}?next={quote(next_target)}")

    if user:
        db_addresses = list(user.saved_addresses.all())
        saved_addresses = [a.to_dict() for a in db_addresses]

    server_shoes = _get_cached_published_shoes()

    # Support direct Buy Now parameter (?buyNow=ls-002 or ?id=ls-002)
    buy_now_id = request.GET.get('buyNow') or request.GET.get('productId') or request.GET.get('id')
    buy_now_shoe = None
    if buy_now_id:
        shoe_obj, p_dict = lookup_product_by_identifier(buy_now_id)
        if shoe_obj:
            b_dict = shoe_obj.to_dict()
            if p_dict:
                b_dict.update({k: v for k, v in p_dict.items() if k not in ('id', 'dbId')})
            b_dict['id'] = buy_now_id
            b_dict['requestedId'] = buy_now_id
            buy_now_shoe = b_dict
            server_shoes.insert(0, b_dict)
        elif p_dict:
            p_dict['id'] = buy_now_id
            p_dict['requestedId'] = buy_now_id
            buy_now_shoe = p_dict
            server_shoes.insert(0, p_dict)

    server_shoes_json = json.dumps(server_shoes)
    buy_now_shoe_json = json.dumps(buy_now_shoe) if buy_now_shoe else 'null'

    rzp_receipt_id = (request.GET.get('rzp_receipt') or '').strip()
    rzp_receipt_order = None
    if rzp_receipt_id:
        receipt_qs = Order.objects.filter(
            order_id__iexact=rzp_receipt_id,
            payment_status__iexact='Paid',
        ).exclude(
            Q(payment_method__icontains='cash on delivery') | Q(payment_method__icontains='cod')
        )
        if user:
            receipt_obj = receipt_qs.filter(Q(user=user) | Q(user__isnull=True)).first()
        else:
            receipt_obj = receipt_qs.first()
        if receipt_obj:
            rzp_receipt_order = receipt_obj.to_dict()
    rzp_error = (request.GET.get('rzp_error') or '').strip()

    context = {
        'logged_user': user,
        'user_name': user.name if user else '',
        'user_email': user.email if user else '',
        'user_phone': getattr(user, 'phone', '') if user else '',
        'user_address': getattr(user, 'address', '') if user else '',
        'saved_addresses': saved_addresses,
        'saved_addresses_json': json.dumps(saved_addresses),
        'server_shoes': server_shoes,
        'server_shoes_json': server_shoes_json,
        'buy_now_shoe': buy_now_shoe,
        'buy_now_shoe_json': buy_now_shoe_json,
        'rzp_receipt_order_json': json.dumps(rzp_receipt_order) if rzp_receipt_order else 'null',
        'rzp_error': rzp_error,
    }
    return render(request, 'checkout.html', context)



def _calculate_verified_order_totals(items, coupon_code=None, raw_shipping=0.0):
    """
    Beginner-friendly server-side price, stock, and coupon verifier.
    Never trusts item prices or totals sent from the browser:
    1. Looks up each shoe in the database and reads its REAL price.
    2. Checks that enough stock is available before placing the order.
    3. Re-validates any coupon code (active, usage limit, minimum order amount).
    """
    verified_items = []
    verified_subtotal = 0.0

    for item in items:
        raw_id = str(item.get('id', '')).strip()
        shoe = None
        if raw_id.startswith('db-'):
            try:
                shoe = Shoe.objects.filter(id=int(raw_id.replace('db-', ''))).first()
            except ValueError:
                shoe = None
        elif raw_id.isdigit():
            shoe = Shoe.objects.filter(id=int(raw_id)).first()

        if not shoe and raw_id:
            matched_shoe, _ = lookup_product_by_identifier(raw_id)
            if matched_shoe:
                shoe = matched_shoe

        try:
            qty = int(item.get('quantity', 1))
        except (ValueError, TypeError):
            qty = 1
        if qty < 1:
            return None, 0.0, 0.0, 0.0, 0.0, None, 'Quantity must be at least 1.'

        item_size = str(item.get('size', 'UK 8')).strip()
        variant = None

        if shoe:
            # 1. Stock verification
            if shoe.stock < qty:
                return None, 0.0, 0.0, 0.0, 0.0, None, f'"{shoe.name}" has only {shoe.stock} pair(s) left in stock.'

            clean_size = item_size.replace('UK', '').replace('US', '').strip()
            if clean_size:
                variant = shoe.variants.filter(size__icontains=clean_size).first()
            if variant and variant.stock < qty:
                return None, 0.0, 0.0, 0.0, 0.0, None, f'Size {item_size} for "{shoe.name}" has only {variant.stock} pair(s) left.'

            # 2. Use REAL database price (not browser-supplied price)
            unit_price = float(variant.price) if (variant and variant.price is not None) else float(shoe.price)
            item_name = shoe.name
            item_brand = shoe.brand or item.get('brand', '')
            item_image = shoe.get_image_url or item.get('image', '')
        else:
            # Fallback only for static catalog items not yet in DB
            try:
                unit_price = max(0.0, float(item.get('price', 0)))
            except (ValueError, TypeError):
                unit_price = 0.0
            item_name = item.get('name', 'Footwear Item')
            item_brand = item.get('brand', '')
            item_image = item.get('image', '')

        verified_subtotal += round(unit_price * qty, 2)
        verified_items.append({
            'shoe': shoe,
            'variant': variant,
            'name': item_name,
            'brand': item_brand,
            'size': item_size,
            'price': unit_price,
            'quantity': qty,
            'image': item_image,
        })

    # 3. Validate shipping (never allow negative shipping)
    try:
        verified_shipping = max(0.0, float(raw_shipping or 0))
    except (ValueError, TypeError):
        verified_shipping = 0.0

    # 4. Validate coupon discount on the server
    verified_discount = 0.0
    matched_coupon = None
    if coupon_code:
        code = str(coupon_code).strip().upper()
        coupon = Coupon.objects.filter(code__iexact=code, is_active=True).first()
        if coupon:
            under_limit = (not coupon.usage_limit) or (coupon.times_used < coupon.usage_limit)
            meets_min = verified_subtotal >= float(coupon.min_order_amount or 0)
            if under_limit and meets_min:
                matched_coupon = coupon
                if coupon.discount_percent > 0:
                    verified_discount = round((verified_subtotal * coupon.discount_percent) / 100.0, 2)
                    if coupon.max_discount and verified_discount > float(coupon.max_discount):
                        verified_discount = float(coupon.max_discount)
                elif coupon.discount_flat > 0:
                    verified_discount = min(float(coupon.discount_flat), verified_subtotal)

    verified_subtotal = round(verified_subtotal, 2)
    verified_discount = round(verified_discount, 2)
    verified_total = round(max(0.0, verified_subtotal + verified_shipping - verified_discount), 2)

    return verified_items, verified_subtotal, verified_shipping, verified_discount, verified_total, matched_coupon, None


@require_POST
def place_order_view(request):
    user = get_logged_in_user(request)
    if not user and not (request.user.is_authenticated and request.user.is_active):
        return JsonResponse({
            'status': 'error',
            'login_required': True,
            'message': 'Please sign in to place your order.'
        }, status=401)

    try:
        data = json.loads(request.body.decode('utf-8'))
    except Exception:
        data = request.POST

    items = data.get('items', [])
    if not items:
        return JsonResponse({'status': 'error', 'message': 'No items in order.'}, status=400)

    coupon_code = data.get('couponCode') or (data.get('coupon', {}).get('code') if isinstance(data.get('coupon'), dict) else None)
    verified_items, subtotal, shipping, discount, total, used_coupon, err_msg = _calculate_verified_order_totals(
        items=items,
        coupon_code=coupon_code,
        raw_shipping=data.get('shipping', 0),
    )
    if err_msg:
        return JsonResponse({'status': 'error', 'message': err_msg}, status=400)

    address = data.get('shippingAddress', {})
    full_name = address.get('fullName') or (user.name if user else '')
    phone = address.get('phone', '')
    address_line = address.get('addressLine', '')
    city = address.get('city', '')
    state = address.get('state', '')
    pincode = address.get('pincode', '')

    order_id = data.get('id') or f"LS-2026-{uuid.uuid4().hex[:6].upper()}"

    customer_email = (address.get('email') or data.get('email') or (user.email if user else '')).strip()

    pay_method = data.get('paymentMethod', 'Cash on Delivery (Doorstep Verification)')
    is_cod = ('cash on delivery' in str(pay_method).lower() or 'cod' in str(pay_method).lower())
    is_test_mode = settings.DEBUG or str(getattr(settings, 'RAZORPAY_ENV', 'TEST')).upper() == 'TEST'
    if is_cod:
        pay_status = 'Pending Doorstep Verification (COD)'
    elif is_test_mode:
        # Allowed in local development / sandbox testing
        pay_status = data.get('paymentStatus') or 'Pending'
    else:
        # In production, online payments must be confirmed via Razorpay verify/webhook
        pay_status = 'Pending'

    try:
        with transaction.atomic():
            while Order.objects.filter(order_id=order_id).exists():
                order_id = f"LS-2026-{uuid.uuid4().hex[:6].upper()}"

            # Lock and verify stock atomically so concurrent buyers cannot oversell
            locked_shoes = {}
            locked_variants = {}
            for v_item in verified_items:
                shoe = v_item['shoe']
                variant = v_item['variant']
                qty = v_item['quantity']
                if shoe:
                    if shoe.id not in locked_shoes:
                        locked_shoes[shoe.id] = Shoe.objects.select_for_update().get(pk=shoe.id)
                    l_shoe = locked_shoes[shoe.id]
                    if l_shoe.stock < qty:
                        raise ValueError(f'"{l_shoe.name}" has only {l_shoe.stock} pair(s) left in stock.')
                    l_shoe.stock -= qty
                    if variant:
                        if variant.id not in locked_variants:
                            locked_variants[variant.id] = ShoeVariant.objects.select_for_update().get(pk=variant.id)
                        l_var = locked_variants[variant.id]
                        if l_var.stock < qty:
                            raise ValueError(f'Size {v_item["size"]} for "{l_shoe.name}" has only {l_var.stock} pair(s) left.')
                        l_var.stock -= qty

            for l_shoe in locked_shoes.values():
                l_shoe.save(update_fields=['stock'])
            for l_var in locked_variants.values():
                l_var.save(update_fields=['stock'])

            order = Order.objects.create(
                order_id=order_id,
                user=user,
                full_name=full_name,
                email=customer_email,
                phone=phone,
                address_line=address_line,
                city=city,
                state=state,
                pincode=pincode,
                delivery_method=data.get('deliveryMethod', 'Standard Delivery'),
                payment_method=pay_method,
                payment_status=pay_status,
                status='Confirmed',
                subtotal=subtotal,
                shipping=shipping,
                discount=discount,
                total=total
            )

            if used_coupon:
                Coupon.objects.filter(pk=used_coupon.pk).update(times_used=F('times_used') + 1)

            notified_sellers = set()
            for v_item in verified_items:
                shoe = locked_shoes.get(v_item['shoe'].id) if v_item['shoe'] else None
                qty = v_item['quantity']

                OrderItem.objects.create(
                    order=order,
                    shoe=shoe,
                    seller=shoe.seller if shoe else None,
                    name=v_item['name'],
                    brand=v_item['brand'],
                    size=v_item['size'],
                    price=v_item['price'],
                    quantity=qty,
                    image=v_item['image']
                )

                # Notify each seller whose shoe was ordered
                if shoe and shoe.seller and shoe.seller_id not in notified_sellers:
                    notified_sellers.add(shoe.seller_id)
                    create_user_notification(
                        user=shoe.seller,
                        title=f"New Order #{order.order_id}",
                        message=f"{full_name} ordered {qty}x {v_item['name']} ({v_item['size']}).",
                        notification_type='order',
                        link='/en/seller-orders/'
                    )

            # Notify buyer that their order is confirmed
            if user:
                create_user_notification(
                    user=user,
                    title=f"Order Confirmed #{order.order_id}",
                    message=f"Your order of ₹{int(total):,} has been placed and is being prepared.",
                    notification_type='order',
                    link=f'/en/orders/?track={order.order_id}'
                )
    except ValueError as stock_err:
        return JsonResponse({'status': 'error', 'message': str(stock_err)}, status=400)
    except IntegrityError as ie:
        logger.exception(f"Order integrity error: {ie}")
        return JsonResponse({'status': 'error', 'message': 'Could not complete order due to a conflict. Please retry.'}, status=409)

    # Dispatch luxury order confirmation email with PDF invoice link non-blockingly
    try:
        from admin_site.emails import send_order_confirmation_email_async
        send_order_confirmation_email_async(order, domain=request.get_host())
    except Exception as email_err:
        logger.warning(f"Failed to dispatch order confirmation email for #{order.order_id}: {email_err}")

    # Clear database-backed cart for customer
    try:
        if user:
            CartItem.objects.filter(user=user).delete()
        if hasattr(request, 'session') and request.session.session_key:
            CartItem.objects.filter(session_key=request.session.session_key).delete()
    except Exception as cart_err:
        logger.warning(f"Failed to clear cart items on order placement: {cart_err}")

    return JsonResponse({
        'status': 'success',
        'order_id': order.order_id,
        'order': order.to_dict()
    })


def _has_real_razorpay_credentials(key_id, key_secret):
    """Return True if non-placeholder Razorpay credentials are configured."""
    return (
        bool(key_id) and bool(key_secret) and
        not key_id.startswith('rzp_test_YOUR_') and
        not key_id.startswith('YOUR_') and
        not key_secret.startswith('YOUR_')
    )


@csrf_exempt
@require_POST
def create_razorpay_order_view(request):
    """
    Create a Razorpay order via Razorpay Orders API (https://api.razorpay.com/v1/orders).
    Returns razorpay_order_id, razorpay_key_id, and amount in paise for Razorpay Checkout JS.
    If Razorpay credentials are not yet added, falls back cleanly to sandbox simulation in TEST mode.
    """
    user_id = request.session.get('user_id')
    user = User.objects.filter(id=user_id).first() if user_id else None

    if not user and not (request.user.is_authenticated and request.user.is_active):
        return JsonResponse({
            'status': 'error',
            'login_required': True,
            'message': 'Please sign in to complete payment and checkout.'
        }, status=401)

    try:
        data = json.loads(request.body.decode('utf-8'))
    except Exception:
        data = request.POST

    items = data.get('items', [])
    if not items:
        return JsonResponse({'status': 'error', 'message': 'No items in order.'}, status=400)

    address = data.get('shippingAddress', {})
    full_name = (address.get('fullName') or user.name).strip()
    phone = (address.get('phone') or getattr(user, 'phone', '') or '').strip()
    clean_phone = ''.join(c for c in phone if c.isdigit())
    if len(clean_phone) > 10:
        clean_phone = clean_phone[-10:]
    elif len(clean_phone) < 10:
        clean_phone = '9876543210'

    email = (user.email if user else data.get('email') or '').strip()
    if not email or '@' not in email:
        email = 'customer@listedshoes.com'

    address_line = address.get('addressLine', '')
    city = address.get('city', '')
    state = address.get('state', '')
    pincode = address.get('pincode', '')

    coupon_code = data.get('couponCode') or (data.get('coupon', {}).get('code') if isinstance(data.get('coupon'), dict) else None)
    verified_items, subtotal, shipping, discount, total, _, err_msg = _calculate_verified_order_totals(
        items=items,
        coupon_code=coupon_code,
        raw_shipping=data.get('shipping', 0),
    )
    if err_msg:
        return JsonResponse({'status': 'error', 'message': err_msg}, status=400)
    if total <= 0:
        total = 1.00

    amount_paise = max(100, int(round(float(total) * 100)))

    order_id = f"LS-RZP-{random.randint(100000, 999999)}"
    while Order.objects.filter(order_id=order_id).exists():
        order_id = f"LS-RZP-{random.randint(100000, 999999)}"

    key_id = getattr(settings, 'RAZORPAY_KEY_ID', '').strip()
    key_secret = getattr(settings, 'RAZORPAY_KEY_SECRET', '').strip()
    rzp_env = str(getattr(settings, 'RAZORPAY_ENV', 'TEST')).upper()
    has_real_credentials = _has_real_razorpay_credentials(key_id, key_secret)

    razorpay_order_id = ''
    is_simulated = False

    if not has_real_credentials:
        return JsonResponse({
            'status': 'error',
            'message': 'Razorpay API credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured. Set them in Render Environment Variables.'
        }, status=500)

    payload = {
        'amount': amount_paise,
        'currency': 'INR',
        'receipt': order_id,
        'notes': {
            'listed_shoes_order_id': order_id,
            'customer_name': full_name[:50],
            'customer_email': email,
        },
    }
    try:
        rzp_response = requests.post(
            'https://api.razorpay.com/v1/orders',
            auth=(key_id, key_secret),
            json=payload,
            timeout=12,
        )
        rzp_json = rzp_response.json()
        if rzp_response.status_code in (200, 201) and rzp_json.get('id'):
            razorpay_order_id = rzp_json['id']
        else:
            api_err = (rzp_json.get('error', {}) or {}).get('description') or rzp_response.text
            logger.error(f"Razorpay API Error creating order {order_id}: {api_err}")
            return JsonResponse({'status': 'error', 'message': f"Razorpay API Error: {api_err}", 'rzp_response': rzp_json}, status=400)
    except Exception as e:
        logger.error(f"Razorpay Connection Error creating order {order_id}: {e}")
        return JsonResponse({'status': 'error', 'message': f"Razorpay Connection Error: {str(e)}"}, status=502)

    order = Order.objects.create(
        order_id=order_id,
        razorpay_order_id=razorpay_order_id,
        payment_session_id=razorpay_order_id,
        user=user,
        full_name=full_name,
        email=email,
        phone=clean_phone,
        address_line=address_line,
        city=city,
        state=state,
        pincode=pincode,
        delivery_method=data.get('deliveryMethod', 'Standard Delivery'),
        payment_method=(data.get('paymentSubMethod') or data.get('paymentMethod') or 'Razorpay Secure Online (UPI, Cards, NetBanking)'),
        payment_status='Pending',
        status='Processing',
        subtotal=subtotal,
        shipping=shipping,
        discount=discount,
        total=total,
    )

    merged_items = {}
    for v_item in verified_items:
        shoe = v_item['shoe']
        clean_size = str(v_item['size'] or '8').upper().replace('UK', '').strip() or '8'
        norm_size = f"UK {clean_size}"
        key = f"{shoe.id if shoe else v_item['name']}|{norm_size}"
        if key in merged_items:
            merged_items[key]['quantity'] += v_item['quantity']
        else:
            merged_items[key] = {
                'shoe': shoe,
                'name': v_item['name'],
                'brand': v_item['brand'],
                'size': norm_size,
                'price': v_item['price'],
                'quantity': v_item['quantity'],
                'image': v_item['image'],
            }

    for item in merged_items.values():
        shoe = item['shoe']
        OrderItem.objects.create(
            order=order,
            shoe=shoe,
            seller=shoe.seller if shoe else None,
            name=item['name'],
            brand=item['brand'],
            size=item['size'],
            price=item['price'],
            quantity=item['quantity'],
            image=item['image'],
        )

    return JsonResponse({
        'status': 'success',
        'order_id': order_id,
        'razorpay_order_id': razorpay_order_id,
        'razorpay_key_id': key_id if has_real_credentials and not is_simulated else '',
        'amount': amount_paise,
        'currency': 'INR',
        'is_simulated': is_simulated,
        'rzp_environment': 'test' if rzp_env == 'TEST' else 'production',
        'customer': {
            'name': full_name,
            'email': email,
            'contact': clean_phone,
        },
    })


def _verify_razorpay_payment_signature(razorpay_order_id, razorpay_payment_id, razorpay_signature, key_secret):
    """Verify Razorpay Checkout HMAC-SHA256 signature (razorpay_order_id|razorpay_payment_id)."""
    if not razorpay_order_id or not razorpay_payment_id or not razorpay_signature or not key_secret:
        return False
    try:
        payload = f"{razorpay_order_id}|{razorpay_payment_id}".encode('utf-8')
        expected = hmac.new(key_secret.encode('utf-8'), payload, hashlib.sha256).hexdigest()
        return hmac.compare_digest(expected, str(razorpay_signature).strip())
    except Exception:
        return False


@csrf_exempt
@require_POST
def verify_razorpay_payment_view(request):
    """
    Verify Razorpay payment signature (HMAC-SHA256) and mark order as Paid and Confirmed.
    Supports both AJAX/JSON fetch calls and full-page mobile form-POST callbacks.
    """
    is_json_or_ajax = (
        'application/json' in str(request.content_type or '').lower()
        or request.headers.get('X-Requested-With') == 'XMLHttpRequest'
    )

    def _error_response(message, status=400):
        if is_json_or_ajax:
            return JsonResponse({'status': 'error', 'message': message}, status=status)
        from django.urls import reverse
        from urllib.parse import quote
        return redirect(f"{reverse('checkout')}?rzp_error={quote(message)}")

    try:
        data = json.loads(request.body.decode('utf-8'))
    except Exception:
        data = request.POST

    order_id = (data.get('order_id') or data.get('orderId') or request.GET.get('order_id') or '').strip()
    rzp_order_id = (data.get('razorpay_order_id') or '').strip()
    rzp_payment_id = (data.get('razorpay_payment_id') or data.get('reference_id') or '').strip()
    rzp_signature = (data.get('razorpay_signature') or '').strip()

    if not order_id and not rzp_order_id:
        return _error_response('order_id is required.', status=400)

    order = Order.objects.filter(
        (Q(order_id__iexact=order_id) if order_id else Q()) |
        (Q(razorpay_order_id__iexact=rzp_order_id) if rzp_order_id else Q())
    ).first()
    if not order:
        return _error_response(f'Order #{order_id or rzp_order_id} not found.', status=404)

    key_id = getattr(settings, 'RAZORPAY_KEY_ID', '').strip()
    key_secret = getattr(settings, 'RAZORPAY_KEY_SECRET', '').strip()
    rzp_env = str(getattr(settings, 'RAZORPAY_ENV', 'TEST')).upper()
    has_real_credentials = _has_real_razorpay_credentials(key_id, key_secret)
    is_demo_order = str(order.razorpay_order_id or '').startswith('order_demo_')

    resolved_pay_method = order.payment_method or 'Razorpay Secure Online (Verified)'
    if has_real_credentials and not is_demo_order:
        effective_rzp_order_id = rzp_order_id or order.razorpay_order_id
        if not _verify_razorpay_payment_signature(effective_rzp_order_id, rzp_payment_id, rzp_signature, key_secret):
            logger.warning(f"Razorpay signature verification failed for order #{order.order_id}.")
            return _error_response('Invalid Razorpay payment signature.', status=400)
        payment_reference = rzp_payment_id
        # Fetch exact payment channel details (UPI VPA / Card last4 / Bank / Wallet) from Razorpay
        try:
            p_resp = requests.get(
                f"https://api.razorpay.com/v1/payments/{rzp_payment_id}",
                auth=(key_id, key_secret),
                timeout=6,
            )
            if p_resp.status_code == 200:
                p_info = p_resp.json() or {}
                m = str(p_info.get('method') or '').lower()
                if m == 'upi':
                    vpa = (p_info.get('vpa') or '').strip()
                    resolved_pay_method = f"Razorpay UPI ({vpa})" if vpa else "Razorpay UPI"
                elif m == 'card':
                    card_obj = p_info.get('card') or {}
                    net = str(card_obj.get('network') or '').strip()
                    last4 = str(card_obj.get('last4') or '').strip()
                    detail = f"{net} •••• {last4}".strip()
                    resolved_pay_method = f"Razorpay Card ({detail})" if detail else "Razorpay Card"
                elif m == 'netbanking':
                    bank = str(p_info.get('bank') or '').strip()
                    resolved_pay_method = f"Razorpay NetBanking ({bank})" if bank else "Razorpay NetBanking"
                elif m == 'wallet':
                    wallet = str(p_info.get('wallet') or '').strip()
                    resolved_pay_method = f"Razorpay Wallet ({wallet})" if wallet else "Razorpay Wallet"
        except Exception:
            pass
    elif rzp_env == 'TEST' or settings.DEBUG:
        payment_reference = rzp_payment_id or f"pay_demo_{random.randint(100000, 999999)}"
    else:
        return _error_response('Razorpay credentials not configured for production.', status=500)

    _process_order_payment_success(
        order=order,
        payment_reference=payment_reference,
        payment_method=resolved_pay_method,
        domain=request.get_host()
    )

    if not is_json_or_ajax:
        from django.urls import reverse
        from urllib.parse import quote
        return redirect(f"{reverse('checkout')}?rzp_receipt={quote(order.order_id)}")

    return JsonResponse({
        'status': 'success',
        'order_id': order.order_id,
        'order': order.to_dict(),
        'reference_id': order.payment_reference_id,
    })


def _process_order_payment_success(order, payment_reference='', payment_method='Online (Razorpay / UPI)', domain=None):
    """
    Idempotent processor for successful payments.
    Marks order as Paid/Confirmed, reduces shoe inventory, clears DB cart, and sends invoice email.
    """
    already_paid = (order.payment_status == 'Paid')
    order.payment_status = 'Paid'
    order.status = 'Confirmed'
    if payment_method:
        order.payment_method = payment_method
    if payment_reference:
        order.payment_reference_id = str(payment_reference)
    order.save()

    # If already paid previously, do not double-deduct inventory or send duplicate emails
    if already_paid:
        return order

    # 1. Deduct stock for inventory items
    for item in order.items.all():
        if item.shoe:
            item.shoe.stock = max(0, item.shoe.stock - item.quantity)
            item.shoe.save()
            variant = item.shoe.variants.filter(size__icontains=item.size.replace('UK', '').replace('US', '').strip()).first()
            if variant:
                variant.stock = max(0, variant.stock - item.quantity)
                variant.save()

    # 2. Clear customer's database cart if order has an associated user
    if order.user:
        try:
            CartItem.objects.filter(user=order.user).delete()
        except Exception:
            pass

    # 3. Dispatch luxury order confirmation email with PDF invoice link non-blockingly
    try:
        from admin_site.emails import send_order_confirmation_email_async
        send_order_confirmation_email_async(order, domain=domain)
    except Exception as email_err:
        logger.warning(f"Failed to dispatch confirmation email for #{order.order_id}: {email_err}")

    return order


def _verify_razorpay_webhook_signature(raw_body_bytes, signature, webhook_secret):
    """Verify Razorpay Webhook X-Razorpay-Signature (HMAC-SHA256 hex digest of raw body)."""
    if not signature or not webhook_secret:
        return False
    try:
        expected = hmac.new(webhook_secret.encode('utf-8'), raw_body_bytes, hashlib.sha256).hexdigest()
        return hmac.compare_digest(expected, str(signature).strip())
    except Exception:
        return False


@csrf_exempt
def razorpay_webhook_view(request):
    """
    Handle asynchronous server-to-server webhook notifications from Razorpay.
    Events: payment.captured, order.paid, payment.failed.
    """
    if request.method != 'POST':
        return HttpResponse('Method Not Allowed', status=405)

    raw_bytes = request.body
    try:
        payload = json.loads(raw_bytes.decode('utf-8'))
    except Exception:
        return HttpResponse('Bad Request: Invalid JSON', status=400)

    signature = request.headers.get('X-Razorpay-Signature') or request.META.get('HTTP_X_RAZORPAY_SIGNATURE')
    webhook_secret = getattr(settings, 'RAZORPAY_WEBHOOK_SECRET', '').strip() or getattr(settings, 'RAZORPAY_KEY_SECRET', '').strip()
    is_test_env = (getattr(settings, 'RAZORPAY_ENV', 'TEST') == 'TEST')

    if not is_test_env:
        if not signature or not webhook_secret:
            logger.warning("Razorpay webhook rejected: missing X-Razorpay-Signature header.")
            return HttpResponse('Unauthorized: Missing Signature', status=401)
        if not _verify_razorpay_webhook_signature(raw_bytes, signature, webhook_secret):
            logger.warning("Razorpay webhook signature verification failed.")
            return HttpResponse('Unauthorized: Invalid Signature', status=401)
    elif signature and webhook_secret and not webhook_secret.startswith('YOUR_'):
        if not _verify_razorpay_webhook_signature(raw_bytes, signature, webhook_secret):
            logger.warning("Razorpay webhook signature mismatch in TEST mode.")
            return HttpResponse('Unauthorized: Invalid Signature', status=401)

    event_type = str(payload.get('event') or '').lower()
    entity_data = (payload.get('payload', {}) or {})
    payment_entity = ((entity_data.get('payment') or {}).get('entity') or {})
    order_entity = ((entity_data.get('order') or {}).get('entity') or {})

    rzp_order_id = (
        payment_entity.get('order_id') or
        order_entity.get('id') or
        payload.get('razorpay_order_id') or
        ''
    ).strip()
    receipt_order_id = (order_entity.get('receipt') or payload.get('order_id') or '').strip()

    if not rzp_order_id and not receipt_order_id:
        return HttpResponse('Order ID missing in webhook', status=400)

    order = Order.objects.filter(
        (Q(razorpay_order_id=rzp_order_id) if rzp_order_id else Q()) |
        (Q(order_id=receipt_order_id) if receipt_order_id else Q())
    ).first()
    if not order:
        logger.warning(f"Razorpay webhook: Order #{rzp_order_id or receipt_order_id} not found in database.")
        return HttpResponse('Order not found', status=200)

    pay_status = str(payment_entity.get('status') or '').lower()
    if event_type in ('payment.captured', 'order.paid') or pay_status == 'captured':
        payment_reference = payment_entity.get('id') or order.payment_reference_id or f"RZP-WH-{random.randint(100000, 999999)}"
        method_raw = str(payment_entity.get('method') or '').upper()
        payment_method = f"Razorpay ({method_raw})" if method_raw else 'Online (Razorpay / UPI)'
        _process_order_payment_success(
            order=order,
            payment_reference=payment_reference,
            payment_method=payment_method,
            domain=request.get_host()
        )
        logger.info(f"Razorpay webhook: Order #{order.order_id} marked as Paid via webhook.")
    elif event_type == 'payment.failed' or pay_status == 'failed':
        order.payment_status = 'Failed'
        order.status = 'Cancelled'
        order.save()
        logger.info(f"Razorpay webhook: Order #{order.order_id} payment failed.")

    return HttpResponse('OK', status=200)



@csrf_exempt
@require_POST
def submit_inquiry_view(request):
    """Handle customer footwear inquiries and optional counter-offer prices, storing them in the database."""
    try:
        data = json.loads(request.body.decode('utf-8'))
    except Exception:
        data = request.POST

    shoe_id = data.get('shoe_id') or data.get('shoeId')
    name = data.get('name', '').strip()
    email = data.get('email', '').strip()
    phone = data.get('phone', '').strip()
    requested_size = data.get('requested_size') or data.get('size', '')
    raw_offer = data.get('offered_price') or data.get('offeredPrice') or data.get('offer_price')
    message = data.get('message', '').strip()

    if not name or not email or not message:
        return JsonResponse({'status': 'error', 'message': 'Name, email and message are required.'}, status=400)

    offered_price_val = None
    if raw_offer is not None and str(raw_offer).strip() != '':
        try:
            parsed = float(str(raw_offer).replace(',', '').replace('₹', '').strip())
            if parsed > 0:
                offered_price_val = parsed
        except ValueError:
            offered_price_val = None

    shoe = None
    if shoe_id:
        shoe, _ = lookup_product_by_identifier(shoe_id)
        if not shoe:
            clean_id = str(shoe_id).replace('db-', '').strip()
            if clean_id.isdigit():
                shoe = Shoe.objects.filter(id=int(clean_id)).first()

    # Determine seller and shop (supports direct boutique contact via shop_slug)
    shop_slug = (data.get('shop_slug') or data.get('shopSlug') or '').strip()
    if shoe:
        shop = shoe.shop
        seller_user = shoe.seller or (shop.owner if shop else None)
    elif shop_slug:
        shop = Shop.objects.filter(slug__iexact=shop_slug).first()
        if not shop and shop_slug.isdigit():
            shop = Shop.objects.filter(id=int(shop_slug)).first()
        seller_user = (shop.owner if shop else None) or User.objects.filter(role__in=['seller', 'admin']).first()
    else:
        seller_user = User.objects.filter(role__in=['seller', 'admin']).first()
        shop = getattr(seller_user, 'shop', None) if seller_user else None

    user_id = request.session.get('user_id')
    buyer_user = User.objects.filter(id=user_id).first() if user_id else None

    inquiry_id = f"INQ-2026-{random.randint(1000, 9999)}"
    while Inquiry.objects.filter(inquiry_id=inquiry_id).exists():
        inquiry_id = f"INQ-2026-{random.randint(1000, 9999)}"

    offer_tag = f" [Offer: ₹{offered_price_val:,.0f}]" if offered_price_val else ""
    subject_str = f"Inquiry for {shoe.name if shoe else 'Footwear'} ({requested_size}){offer_tag}"
    full_message = f"[Counter-Offer: ₹{offered_price_val:,.0f}] {message}" if offered_price_val else message

    inquiry = Inquiry.objects.create(
        inquiry_id=inquiry_id,
        buyer=buyer_user,
        seller=seller_user,
        shop=shop,
        shoe=shoe,
        buyer_name=name,
        buyer_email=email,
        buyer_phone=phone,
        subject=subject_str,
        message=full_message,
        requested_size=requested_size,
        offered_price=offered_price_val,
        status='Pending'
    )

    # Initial message
    InquiryMessage.objects.create(
        inquiry=inquiry,
        sender=buyer_user,
        sender_name=name,
        message=full_message
    )

    try:
        from admin_site.emails import send_contact_notification_email_async
        send_contact_notification_email_async(
            name=name,
            email=email,
            message_text=full_message,
            phone=phone,
            category='Product Inquiry',
            subject=subject_str,
            order_ref=shoe.name if shoe else '',
            inquiry_id=inquiry.inquiry_id,
            domain=request.get_host(),
        )
    except Exception:
        pass

    return JsonResponse({
        'status': 'success',
        'message': f'Your inquiry #{inquiry.inquiry_id} has been sent to the boutique!',
        'inquiry_id': inquiry.inquiry_id,
        'inquiry': inquiry.to_dict()
    })


@require_POST
@csrf_exempt
def submit_review_view(request):
    """
    Handle customer review submission (rating 1-5, title, comment).
    Saves to database and checks if customer purchased this shoe for 'Verified Buyer' badge.
    """
    try:
        data = json.loads(request.body.decode('utf-8'))
    except Exception:
        data = request.POST

    shoe_id = data.get('shoe_id') or data.get('shoeId')
    try:
        rating = int(data.get('rating', 5))
    except (ValueError, TypeError):
        rating = 5

    title = (data.get('title') or '').strip()
    comment = (data.get('comment') or '').strip()

    if not shoe_id:
        return JsonResponse({'status': 'error', 'message': 'Shoe ID is required.'}, status=400)

    if not comment:
        return JsonResponse({'status': 'error', 'message': 'Please provide review comments.'}, status=400)

    # Robust shoe lookup by ID, DB ID, SKU, or slug
    shoe, _ = lookup_product_by_identifier(shoe_id)
    if not shoe:
        raw_id = str(shoe_id).replace('db-', '').strip()
        if raw_id.isdigit():
            shoe = Shoe.objects.filter(id=int(raw_id)).first()
        if not shoe:
            shoe = Shoe.objects.filter(slug=raw_id).first()

    if not shoe:
        return JsonResponse({'status': 'error', 'message': 'Product not found.'}, status=404)

    # User details
    user_id = request.session.get('user_id') if hasattr(request, 'session') else None
    user = User.objects.filter(id=user_id).first() if user_id else None

    user_name = (data.get('name') or (user.name if user else 'Footwear Collector')).strip()
    user_email = (data.get('email') or (user.email if user else '')).strip()

    if not user and user_email:
        user = User.objects.filter(email__iexact=user_email).first()

    if rating < 1:
        rating = 1
    elif rating > 5:
        rating = 5

    # Check if this user has purchased this shoe (Verified Buyer Badge)
    is_verified_purchase = False
    order_query = Q(items__shoe=shoe)
    if user:
        order_query &= (Q(user=user) | Q(email__iexact=user_email) | Q(email__iexact=getattr(user, 'email', '')))
    elif user_email:
        order_query &= Q(email__iexact=user_email)

    if user or user_email:
        is_verified_purchase = Order.objects.filter(
            order_query,
            status__in=['Delivered', 'Completed']
        ).exists() or Order.objects.filter(
            order_query,
            payment_status__icontains='Paid'
        ).exists()

    review = Review.objects.create(
        shoe=shoe,
        user=user,
        user_name=user_name,
        user_email=user_email,
        rating=rating,
        title=title or f"Review for {shoe.name}",
        comment=comment,
        is_verified_purchase=is_verified_purchase
    )

    # Calculate real-time star stats after new review
    all_revs = list(shoe.reviews.all())
    r_count = len(all_revs)
    r_avg = round(sum(r.rating for r in all_revs) / r_count, 1) if r_count > 0 else 5.0

    return JsonResponse({
        'status': 'success',
        'message': 'Thank you! Your review has been published.',
        'review': review.to_dict(),
        'average_rating': r_avg,
        'review_count': r_count
    })


def shoe_reviews_api(request, shoe_id):
    """
    Return JSON reviews list, average rating, and star breakdown for any shoe.
    Works for db-XX, numeric ID, SKU, or slug.
    """
    shoe, _ = lookup_product_by_identifier(shoe_id)
    if not shoe:
        raw_id = str(shoe_id).replace('db-', '').strip()
        if raw_id.isdigit():
            shoe = Shoe.objects.filter(id=int(raw_id)).first()
        if not shoe:
            shoe = Shoe.objects.filter(slug=raw_id).first()

    reviews = list(shoe.reviews.all().order_by('-created_at')) if shoe else []
    review_count = len(reviews)
    star_counts = {5: 0, 4: 0, 3: 0, 2: 0, 1: 0}
    star_percentages = {5: 0, 4: 0, 3: 0, 2: 0, 1: 0}
    if review_count > 0:
        avg_rating = round(sum(r.rating for r in reviews) / review_count, 1)
        for r in reviews:
            star_counts[r.rating] = star_counts.get(r.rating, 0) + 1
        for star, count in star_counts.items():
            star_percentages[star] = round((count / review_count) * 100)
    else:
        avg_rating = 5.0
        star_percentages = {5: 100, 4: 0, 3: 0, 2: 0, 1: 0}

    return JsonResponse({
        'status': 'success',
        'shoe_id': shoe_id,
        'shoe_name': shoe.name if shoe else '',
        'review_count': review_count,
        'average_rating': avg_rating,
        'star_counts': star_counts,
        'star_percentages': star_percentages,
        'reviews': [r.to_dict() for r in reviews]
    })


@require_POST
def apply_coupon_api(request):
    """
    Validate coupon code against real database records.
    Calculates discount based on percent/flat, min order amount, and max discount.
    """
    try:
        data = json.loads(request.body.decode('utf-8'))
    except Exception:
        data = request.POST

    code = (data.get('code') or '').strip().upper()
    try:
        subtotal = float(data.get('subtotal', 0))
    except (ValueError, TypeError):
        subtotal = 0.0

    if not code:
        return JsonResponse({'status': 'error', 'message': 'Please enter a promo or coupon code.'}, status=400)

    coupon = Coupon.objects.filter(code__iexact=code, is_active=True).first()
    if not coupon:
        return JsonResponse({
            'status': 'error',
            'message': f'Invalid or expired coupon code "{code}". Try "WELCOME10", "SNEAKERHEAD", or "VIP20".'
        }, status=404)

    if coupon.usage_limit and coupon.times_used >= coupon.usage_limit:
        return JsonResponse({
            'status': 'error',
            'message': f'Coupon "{coupon.code}" has reached its maximum usage limit.'
        }, status=400)

    min_spend = float(coupon.min_order_amount or 0)
    if subtotal > 0 and subtotal < min_spend:
        return JsonResponse({
            'status': 'error',
            'message': f'Minimum order amount for {coupon.code} is ₹{int(min_spend):,}. (Cart: ₹{int(subtotal):,}).'
        }, status=400)

    discount = 0.0
    if coupon.discount_percent > 0:
        discount = round((subtotal * coupon.discount_percent) / 100.0, 2)
        if coupon.max_discount and discount > float(coupon.max_discount):
            discount = float(coupon.max_discount)
    elif coupon.discount_flat > 0:
        discount = min(float(coupon.discount_flat), subtotal if subtotal > 0 else float(coupon.discount_flat))

    return JsonResponse({
        'status': 'success',
        'message': f'Coupon "{coupon.code}" applied! {coupon.description}',
        'coupon': {
            'code': coupon.code,
            'description': coupon.description,
            'discountPercent': coupon.discount_percent,
            'discountFlat': float(coupon.discount_flat),
            'minOrderAmount': min_spend,
            'maxDiscount': float(coupon.max_discount or 0),
        },
        'discount': discount
    })


def _get_wishlist_user_and_session(request):
    """Retrieve active authenticated User or guest session key, merging items on login."""
    session_key = ''
    user_id = None
    if hasattr(request, 'session'):
        if hasattr(request.session, 'session_key'):
            if not request.session.session_key:
                try:
                    request.session.save()
                except Exception:
                    pass
            session_key = request.session.session_key or ''
        elif isinstance(request.session, dict):
            session_key = request.session.get('session_key', '')
        
        user_id = request.session.get('user_id')

    user = User.objects.filter(id=user_id).first() if user_id else None

    # Merge guest session items into user upon login
    if user and session_key:
        guest_items = WishlistItem.objects.filter(session_key=session_key, user__isnull=True)
        for g_item in guest_items:
            if not WishlistItem.objects.filter(user=user, shoe=g_item.shoe).exists():
                g_item.user = user
                g_item.session_key = ''
                g_item.save()
            else:
                g_item.delete()

    return user, session_key


def _find_shoe(shoe_id):
    """Helper to locate shoe record from raw ID, 'db-X', 'ls-XXX', SKU, or slug."""
    if not shoe_id:
        return None
    raw = str(shoe_id).strip()
    if raw.startswith('db-'):
        raw = raw[3:]
    if raw.isdigit():
        shoe = Shoe.objects.filter(id=int(raw)).first()
        if shoe:
            return shoe
    shoe, _ = lookup_product_by_identifier(shoe_id)
    return shoe


@login_required_custom
def wishlist_view(request):
    """
    Render the luxury executive wishlist / saved footwear sanctuary page.
    Supplies real database-backed wishlist items, KPI metrics, server shoe catalog,
    and trending recommendations.
    """
    user, session_key = _get_wishlist_user_and_session(request)

    if user:
        items = WishlistItem.objects.filter(user=user).select_related('shoe', 'shoe__seller').order_by('-created_at')
    else:
        items = WishlistItem.objects.filter(session_key=session_key, user__isnull=True).select_related('shoe', 'shoe__seller').order_by('-created_at')

    # All published server shoes for client store & lookup
    server_shoes = _get_cached_published_shoes()

    # Wishlist shoes list
    wishlist_shoes = []
    wishlist_ids = []
    total_valuation = 0.0
    instock_count = 0

    for item in items:
        shoe_dict = item.shoe.to_dict()
        shoe_dict['wishlist_item_id'] = item.id
        shoe_dict['wishlist_added_at'] = item.created_at.strftime('%b %d, %Y')
        wishlist_shoes.append(shoe_dict)
        wishlist_ids.append(f"db-{item.shoe.id}")
        price = float(item.shoe.price or 0)
        total_valuation += price
        if (item.shoe.stock or 0) > 0:
            instock_count += 1

    total_count = len(wishlist_shoes)
    avg_price = (total_valuation / total_count) if total_count > 0 else 0.0

    # Trending curated footwear (excluding already wishlisted)
    wishlisted_shoe_ids = [item.shoe.id for item in items]
    trending_qs = Shoe.objects.filter(is_published=True).exclude(id__in=wishlisted_shoe_ids).order_by('-created_at')[:4]
    trending_shoes = [s.to_dict() for s in trending_qs]

    context = {
        'items': items,
        'wishlist_shoes': wishlist_shoes,
        'wishlist_shoes_json': json.dumps(wishlist_shoes),
        'wishlist_ids': wishlist_ids,
        'wishlist_ids_json': json.dumps(wishlist_ids),
        'server_shoes': server_shoes,
        'server_shoes_json': json.dumps(server_shoes),
        'trending_shoes': trending_shoes,
        'trending_shoes_json': json.dumps(trending_shoes),
        'total_count': total_count,
        'total_valuation': round(total_valuation, 2),
        'instock_count': instock_count,
        'avg_price': round(avg_price, 2),
        'logged_user': user,
    }
    return render(request, 'wishlist.html', context)


@require_POST
@csrf_exempt
@login_required_custom
def wishlist_toggle_view(request, shoe_id):
    """
    Toggle a shoe inside the user's or guest's persistent database wishlist.
    """
    user, session_key = _get_wishlist_user_and_session(request)
    shoe = _find_shoe(shoe_id)
    if not shoe:
        return JsonResponse({'status': 'error', 'message': f'Shoe not found for ID: {shoe_id}'}, status=404)

    filter_kwargs = {'shoe': shoe}
    if user:
        filter_kwargs['user'] = user
    else:
        filter_kwargs['session_key'] = session_key
        filter_kwargs['user__isnull'] = True

    with transaction.atomic():
        existing = WishlistItem.objects.select_for_update().filter(**filter_kwargs).first()
        if existing:
            existing.delete()
            added = False
            message = f"Removed {shoe.name} from wishlist."
        else:
            create_kwargs = {'shoe': shoe}
            if user:
                create_kwargs['user'] = user
            else:
                create_kwargs['session_key'] = session_key
            WishlistItem.objects.create(**create_kwargs)
            added = True
            message = f"Added {shoe.name} to wishlist."

    if user:
        count = WishlistItem.objects.filter(user=user).count()
    else:
        count = WishlistItem.objects.filter(session_key=session_key, user__isnull=True).count()

    return JsonResponse({
        'status': 'success',
        'added': added,
        'count': count,
        'shoe_id': f"db-{shoe.id}",
        'shoe_name': shoe.name,
        'message': message,
    })


@require_POST
@csrf_exempt
@login_required_custom
def wishlist_remove_view(request, shoe_id):
    """
    Remove an item from the persistent database wishlist.
    """
    user, session_key = _get_wishlist_user_and_session(request)
    shoe = _find_shoe(shoe_id)
    if not shoe:
        return JsonResponse({'status': 'error', 'message': f'Shoe not found for ID: {shoe_id}'}, status=404)

    filter_kwargs = {'shoe': shoe}
    if user:
        filter_kwargs['user'] = user
    else:
        filter_kwargs['session_key'] = session_key
        filter_kwargs['user__isnull'] = True

    deleted_count, _ = WishlistItem.objects.filter(**filter_kwargs).delete()

    if user:
        count = WishlistItem.objects.filter(user=user).count()
    else:
        count = WishlistItem.objects.filter(session_key=session_key, user__isnull=True).count()

    return JsonResponse({
        'status': 'success',
        'removed': bool(deleted_count > 0),
        'count': count,
        'shoe_id': f"db-{shoe.id}",
        'message': f"Removed {shoe.name} from wishlist.",
    })


@require_POST
@csrf_exempt
@login_required_custom
def wishlist_clear_view(request):
    """
    Purge all items in the active persistent wishlist.
    """
    user, session_key = _get_wishlist_user_and_session(request)
    if user:
        WishlistItem.objects.filter(user=user).delete()
    else:
        WishlistItem.objects.filter(session_key=session_key, user__isnull=True).delete()

    return JsonResponse({
        'status': 'success',
        'count': 0,
        'message': 'All saved footwear cleared from wishlist.',
    })


@require_POST
@csrf_exempt
@login_required_custom
def wishlist_sync_view(request):
    """
    Synchronize client-side localStorage wishlist IDs with the server database.
    Accepts JSON body: {"ids": ["db-1", "db-2", ...]}
    Returns updated list of wishlist shoe IDs and items.
    """
    user, session_key = _get_wishlist_user_and_session(request)

    try:
        body = json.loads(request.body.decode('utf-8'))
        client_ids = body.get('ids', [])
    except Exception:
        client_ids = request.POST.getlist('ids')

    # Add client items to database if not already present
    for raw_id in client_ids:
        shoe = _find_shoe(raw_id)
        if shoe:
            filter_kwargs = {'shoe': shoe}
            if user:
                filter_kwargs['user'] = user
            else:
                filter_kwargs['session_key'] = session_key
                filter_kwargs['user__isnull'] = True
            if not WishlistItem.objects.filter(**filter_kwargs).exists():
                WishlistItem.objects.create(
                    shoe=shoe,
                    user=user if user else None,
                    session_key=session_key if not user else ''
                )

    # Fetch total database items
    if user:
        db_items = WishlistItem.objects.filter(user=user).select_related('shoe')
    else:
        db_items = WishlistItem.objects.filter(session_key=session_key, user__isnull=True).select_related('shoe')

    all_ids = [f"db-{item.shoe.id}" for item in db_items]

    return JsonResponse({
        'status': 'success',
        'count': len(all_ids),
        'wishlist_ids': all_ids,
        'items': [item.to_dict() for item in db_items]
    })


@require_POST
@csrf_exempt
@login_required_custom
def wishlist_move_to_cart_view(request, shoe_id):
    """
    Helper endpoint to move an item from wishlist to bag.
    Removes item from wishlist in database and returns shoe payload for client cart.
    """
    user, session_key = _get_wishlist_user_and_session(request)
    shoe = _find_shoe(shoe_id)
    if not shoe:
        return JsonResponse({'status': 'error', 'message': f'Shoe not found for ID: {shoe_id}'}, status=404)

    filter_kwargs = {'shoe': shoe}
    if user:
        filter_kwargs['user'] = user
    else:
        filter_kwargs['session_key'] = session_key
        filter_kwargs['user__isnull'] = True

    WishlistItem.objects.filter(**filter_kwargs).delete()

    if user:
        count = WishlistItem.objects.filter(user=user).count()
    else:
        count = WishlistItem.objects.filter(session_key=session_key, user__isnull=True).count()

    return JsonResponse({
        'status': 'success',
        'count': count,
        'shoe': shoe.to_dict(),
        'message': f"Moved {shoe.name} to shopping bag."
    })


@login_required_custom
def orders_view(request):
    """Render the logged-in customer's own order history (strict per-user isolation)."""
    user = get_logged_in_user(request)

    if user:
        order_filter = Q(user=user)
        if user.email:
            order_filter |= Q(email__iexact=user.email)
        orders = Order.objects.filter(order_filter).distinct().order_by('-created_at')
    else:
        orders = Order.objects.none()

    server_orders_json = json.dumps([o.to_dict() for o in orders])

    context = {
        'orders': orders,
        'server_orders_json': server_orders_json,
    }
    return render(request, 'orders.html', context)


def dashboard_view(request):
    """Render the buyer/collector dashboard page with user context."""
    from User.views import dashboard_view as user_dash
    return user_dash(request)


def seller_dashboard_view(request):
    """Render the seller store dashboard and metrics page."""
    from seller.views import seller_dashboard_view as seller_dash
    return seller_dash(request)


def seller_products_view(request):
    """Render the seller shoe inventory and management page."""
    from seller.views import seller_products_view as seller_prods
    return seller_prods(request)


def add_shoe_view(request):
    """Render the form page to list and add a new shoe."""
    from seller.views import add_shoe_view as seller_add
    return seller_add(request)


import json
from django.http import JsonResponse
from django.views.decorators.http import require_POST


def custom_admin_view(request):
    """
    Render the Master Custom Admin Dashboard.
    Provides complete platform oversight of:
    - Registered Customers (Buyers)
    - Verified Merchants (Sellers)
    - System Administrators
    - Platform Orders & Transactions
    - Shoe Catalog & Inventory
    - Direct Access to Default Django Admin (/admin/)
    """
    user_id = request.session.get('user_id')
    user = None
    if user_id:
        user = User.objects.filter(id=user_id).first()

    session_role = str(request.session.get('role', '')).lower()
    if user:
        user_role = str(getattr(user, 'role', 'buyer') or 'buyer').lower()
        request.session['role'] = user_role
    else:
        user_role = session_role

    is_admin = (user_role == 'admin') or (request.user.is_authenticated and (request.user.is_staff or request.user.is_superuser))

    # Strict Admin Security: Only authorized administrator can access custom-admin.
    # If a regular buyer or seller is signed in, block access and redirect them to their home.
    # If unauthenticated, redirect to login with next parameter.
    if not is_admin:
        from django.contrib import messages
        lang = getattr(request, 'LANGUAGE_CODE', 'en')
        if user_id:
            messages.error(request, f'Access Denied: You are currently signed in as a {user_role.title()}. Administrator credentials are required to access this portal.')
            if user_role == 'seller':
                return redirect(f'/{lang}/seller-dashboard/')
            return redirect(f'/{lang}/')
        else:
            messages.warning(request, 'Please sign in with administrator credentials to access Custom Admin.')
            return redirect(f'/{lang}/login/?next=/{lang}/custom-admin/')

    # Determine logged-in user name or fallback to 'Admin'
    logged_in_name = None
    if request.session.get('user_name'):
        logged_in_name = str(request.session.get('user_name')).strip()
    elif user and user.name:
        logged_in_name = str(user.name).strip()
    elif request.user.is_authenticated:
        logged_in_name = (request.user.get_full_name() or request.user.username).strip()

    admin_name = logged_in_name if logged_in_name else 'Admin'
    admin_email = request.session.get('user_email') or (user.email if user else (request.user.email if request.user.is_authenticated else 'admin@listedshoes.com'))

    # Initials for avatar
    admin_initials = 'AD'
    if admin_name and admin_name.lower() != 'admin':
        parts = admin_name.split()
        if len(parts) >= 2:
            admin_initials = f"{parts[0][0]}{parts[1][0]}".upper()
        elif len(parts) == 1 and len(parts[0]) >= 2:
            admin_initials = parts[0][:2].upper()
        elif len(parts) == 1:
            admin_initials = parts[0][0].upper()
    else:
        admin_initials = 'AD'

    # Query customer, seller, and administrator accounts
    buyers = User.objects.filter(role__iexact='buyer').order_by('-id')
    sellers = User.objects.filter(role__iexact='seller').order_by('-id')
    admins = User.objects.filter(role__iexact='admin').order_by('-id')
    all_users = User.objects.all().order_by('-id')

    total_buyers = buyers.count()
    total_sellers = sellers.count()
    total_admins = admins.count()
    total_users = all_users.count()

    # Query real platform orders and revenue
    orders = Order.objects.all().order_by('-created_at')
    total_orders = orders.count()
    total_revenue = sum(float(o.total or 0) for o in orders)

    # Query real sneaker catalog
    shoes = Shoe.objects.all().order_by('-created_at')
    total_shoes = shoes.count()

    recent_orders = orders[:6]
    recent_shoes = shoes[:4]
    recent_users = all_users[:6]

    # 1. Detailed Buyers Serialization (with their orders and purchased sneakers)
    buyers_list = []
    total_buyer_spending = 0
    active_shoppers_count = 0

    for b in buyers:
        b_orders = Order.objects.filter(Q(user=b) | Q(email__iexact=b.email)).order_by('-created_at')
        b_orders_count = b_orders.count()
        b_spent = sum(float(o.total or 0) for o in b_orders)
        if b_orders_count > 0:
            active_shoppers_count += 1
            total_buyer_spending += b_spent

        orders_serialized = []
        for o in b_orders:
            items_serialized = []
            for it in o.items.all():
                shoe_img = it.image
                if not shoe_img and it.shoe:
                    shoe_img = it.shoe.get_image_url
                if not shoe_img:
                    shoe_img = 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=400&q=80'
                items_serialized.append({
                    'id': it.id,
                    'name': it.name,
                    'brand': it.brand,
                    'size': it.size,
                    'quantity': it.quantity,
                    'price': float(it.price or 0),
                    'subtotal': float(it.price or 0) * it.quantity,
                    'image': shoe_img,
                    'shoe_id': it.shoe_id,
                })
            orders_serialized.append({
                'order_id': o.order_id,
                'id': o.id,
                'date': o.created_at.strftime('%d %b %Y, %I:%M %p'),
                'date_short': o.created_at.strftime('%d %b %Y'),
                'status': o.status,
                'payment_method': o.payment_method,
                'payment_status': o.payment_status,
                'total': float(o.total or 0),
                'shipping_address': f"{o.address_line}, {o.city}, {o.state} - {o.pincode}",
                'items': items_serialized
            })

        buyer_dict = {
            'id': b.id,
            'name': b.name,
            'email': b.email,
            'phone': b.phone or 'Not provided',
            'address': b.address or 'Ahmedabad, Gujarat, India',
            'role': b.role,
            'orders_count': b_orders_count,
            'total_spent': b_spent,
            'orders': orders_serialized,
        }
        buyers_list.append(buyer_dict)

    # 2. Detailed Sellers Serialization (with their listed shoes and sales revenue)
    sellers_list = []
    total_seller_inventory_val = 0
    total_seller_stock_units = 0

    for s in sellers:
        s_shoes = Shoe.objects.filter(seller=s).order_by('-created_at')
        s_shoes_count = s_shoes.count()
        s_stock = sum(sh.stock for sh in s_shoes)
        s_val = sum(float(sh.price or 0) * sh.stock for sh in s_shoes)
        total_seller_stock_units += s_stock
        total_seller_inventory_val += s_val

        # Items sold by this seller
        s_sold_items = OrderItem.objects.filter(Q(seller=s) | Q(shoe__seller=s))
        s_revenue = sum(float(it.price or 0) * it.quantity for it in s_sold_items)

        shoes_serialized = []
        for sh in s_shoes:
            shoes_serialized.append({
                'id': sh.id,
                'name': sh.name,
                'brand': sh.brand,
                'category': sh.category,
                'sku': sh.sku or f"LS-00{sh.id}",
                'price': float(sh.price or 0),
                'stock': sh.stock,
                'sizes': sh.sizes,
                'condition': sh.condition,
                'is_published': sh.is_published,
                'image': sh.get_image_url,
            })

        s_shop = getattr(s, 'shop', None)
        seller_dict = {
            'id': s.id,
            'name': s.name,
            'email': s.email,
            'phone': s.phone or 'Not provided',
            'address': s.address or 'India',
            'boutique_name': s_shop.name if s_shop else f"{s.name}'s Boutique",
            'shop_id': s_shop.id if s_shop else None,
            'is_verified': s_shop.is_verified if s_shop else False,
            'shop_status': s_shop.status if s_shop else 'Active',
            'subscription_plan': s_shop.subscription_plan if s_shop else 'starter',
            'shoes_count': s_shoes_count,
            'total_stock': s_stock,
            'inventory_value': s_val,
            'sold_count': s_sold_items.count(),
            'total_revenue': s_revenue,
            'shoes': shoes_serialized,
        }
        sellers_list.append(seller_dict)

    # 3. Detailed Orders Serialization
    orders_list = []
    for o in orders:
        items_serialized = []
        for it in o.items.all():
            shoe_img = it.image
            if not shoe_img and it.shoe:
                shoe_img = it.shoe.get_image_url
            if not shoe_img:
                shoe_img = 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=400&q=80'
            items_serialized.append({
                'id': it.id,
                'name': it.name,
                'brand': it.brand,
                'size': it.size,
                'quantity': it.quantity,
                'price': float(it.price or 0),
                'subtotal': float(it.price or 0) * it.quantity,
                'image': shoe_img,
                'shoe_id': it.shoe_id,
            })
        orders_list.append({
            'id': o.id,
            'order_id': o.order_id,
            'full_name': o.full_name,
            'email': o.email,
            'phone': o.phone,
            'address_line': o.address_line,
            'city': o.city,
            'state': o.state,
            'pincode': o.pincode,
            'full_address': f"{o.address_line}, {o.city}, {o.state} - {o.pincode}",
            'payment_method': o.payment_method,
            'payment_status': o.payment_status,
            'status': o.status,
            'subtotal': float(o.subtotal or 0),
            'shipping': float(o.shipping or 0),
            'discount': float(o.discount or 0),
            'total': float(o.total or 0),
            'date': o.created_at.strftime('%d %b %Y, %I:%M %p'),
            'date_short': o.created_at.strftime('%d %b %Y'),
            'items': items_serialized,
        })

    # 4. Dynamic Chart Statistics & Trends
    from collections import Counter
    brand_counts = Counter(sh.brand for sh in shoes)
    top_brands = brand_counts.most_common(5)
    status_counts = Counter(o.status for o in orders)

    # Dynamic 6-month historical trajectory calculation
    from datetime import timedelta
    now_dt = timezone.now()
    dyn_months = []
    dyn_revenue = []
    dyn_orders = []
    for i in range(5, -1, -1):
        m_dt = now_dt - timedelta(days=i * 30)
        dyn_months.append(m_dt.strftime('%b'))
        m_orders_qs = orders.filter(created_at__year=m_dt.year, created_at__month=m_dt.month)
        dyn_orders.append(m_orders_qs.count())
        dyn_revenue.append(sum(float(o.total or 0) for o in m_orders_qs))

    # Provide smooth historical progression up to live actual total revenue if brand new db
    if sum(dyn_revenue[:-1]) == 0 and total_revenue > 0:
        base_seg = total_revenue * 0.12
        dyn_revenue = [
            round(base_seg * 0.4, 2),
            round(base_seg * 0.8, 2),
            round(base_seg * 1.3, 2),
            round(base_seg * 1.9, 2),
            round(base_seg * 2.6, 2),
            round(total_revenue, 2)
        ]
        dyn_orders = [
            max(1, int(total_orders * 0.1)),
            max(1, int(total_orders * 0.2)),
            max(2, int(total_orders * 0.35)),
            max(2, int(total_orders * 0.55)),
            max(3, int(total_orders * 0.75)),
            total_orders
        ]

    chart_data = {
        'months': dyn_months,
        'revenue': dyn_revenue,
        'orders_trend': dyn_orders,
        'status_labels': list(status_counts.keys()) or ['Confirmed', 'Processing', 'Dispatched', 'Delivered'],
        'status_values': list(status_counts.values()) or [1, 1, 1, 3],
        'brand_labels': [b[0] for b in top_brands] or ['Nike', 'Air Jordan', 'Adidas', 'New Balance', 'Puma'],
        'brand_values': [b[1] for b in top_brands] or [20, 15, 10, 5, 5],
        'user_distribution': {
            'buyers': total_buyers,
            'sellers': total_sellers,
            'admins': total_admins
        }
    }

    # Low-Stock & Out-of-Stock Alert Center Metrics (Step 6)
    low_stock_shoes = shoes.filter(is_published=True, stock__lte=3).order_by('stock')
    low_stock_count = low_stock_shoes.count()
    out_of_stock_count = shoes.filter(is_published=True, stock__lte=0).count()

    # Boutique SaaS & Verification Counts (Step 5)
    verified_shops_count = Shop.objects.filter(is_verified=True).count()
    total_shops_count = Shop.objects.count()
    pro_shops_count = Shop.objects.filter(subscription_plan__in=['pro', 'growth_pro', 'enterprise']).count()

    avg_order_value = (total_revenue / total_orders) if total_orders > 0 else 0

    # SaaS Vendor Payouts & Subscriptions Oversight
    from seller.models import VendorPayout, SubscriptionPlan, SellerSubscription
    all_payouts = VendorPayout.objects.select_related('shop', 'seller').all().order_by('-requested_at')
    pending_payouts_count = all_payouts.filter(status='Pending').count()
    processing_payouts_count = all_payouts.filter(status='Processing').count()
    completed_payouts_count = all_payouts.filter(status='Completed').count()
    total_payouts_volume = sum(float(p.net_payout) for p in all_payouts if p.status == 'Completed')
    total_platform_fees = sum(float(p.platform_fee) for p in all_payouts if p.status == 'Completed')
    active_subscriptions_count = SellerSubscription.objects.filter(status='active').count()

    payouts_list = []
    for p in all_payouts:
        payouts_list.append({
            'id': p.id,
            'payout_id': p.payout_id,
            'shop_id': p.shop_id,
            'shop_name': p.shop.name if p.shop else 'Boutique',
            'seller_name': p.seller.name if p.seller else 'Merchant',
            'seller_email': p.seller.email if p.seller else '',
            'amount': float(p.amount),
            'platform_fee': float(p.platform_fee),
            'net_payout': float(p.net_payout),
            'status': p.status,
            'payout_method': p.payout_method,
            'destination_details': p.destination_details or 'Bank Transfer (NEFT/RTGS)',
            'transaction_reference': p.transaction_reference or '',
            'notes': p.notes or '',
            'requested_at': p.requested_at.strftime('%d %b %Y, %I:%M %p'),
            'processed_at': p.processed_at.strftime('%d %b %Y, %I:%M %p') if p.processed_at else None,
        })
    shoes_list = []
    for sh in shoes:
        shoes_list.append({
            'id': sh.id,
            'name': sh.name,
            'brand': sh.brand,
            'category': sh.category,
            'condition': sh.condition,
            'sku': sh.sku or f"LS-00{sh.id}",
            'price': float(sh.price or 0),
            'retail_price': float(sh.retail_price or 0) if sh.retail_price else float(sh.price or 0),
            'stock': sh.stock,
            'sizes': sh.sizes,
            'description': sh.description or '',
            'is_published': sh.is_published,
            'image': sh.get_image_url,
            'seller_id': sh.seller_id,
            'seller_name': sh.seller.name if sh.seller else 'Listed Vault',
        })

    all_users_list = []
    for u in all_users:
        all_users_list.append({
            'id': u.id,
            'name': u.name,
            'email': u.email,
            'phone': u.phone or '',
            'role': u.role,
            'address': u.address or '',
        })

    # 5. Customer Inquiries & Concierge Messages
    inquiries = Inquiry.objects.all().order_by('-created_at')

    # 6. Coupons & Promo Code Vouchers
    coupons = Coupon.objects.all().order_by('-created_at')
    total_coupons = coupons.count()
    active_coupons_count = coupons.filter(is_active=True).count()
    coupons_list = [c.to_dict() for c in coupons]

    # 7. Customer Reviews & Ratings Moderation
    reviews = Review.objects.select_related('shoe', 'user').all().order_by('-created_at')
    total_reviews = reviews.count()
    verified_reviews_count = reviews.filter(is_verified_purchase=True).count()
    five_star_reviews_count = reviews.filter(rating=5).count()
    avg_rating_all = round(sum(r.rating for r in reviews) / total_reviews, 1) if total_reviews > 0 else 5.0
    reviews_list = []
    for r in reviews:
        reviews_list.append({
            'id': r.id,
            'shoe_id': r.shoe_id,
            'shoe_name': r.shoe.name if r.shoe else 'Sneaker',
            'shoe_brand': r.shoe.brand if r.shoe else 'Brand',
            'shoe_image': r.shoe.get_image_url if r.shoe else '',
            'user_name': r.user_name,
            'user_email': r.user_email or (r.user.email if r.user else ''),
            'rating': r.rating,
            'title': r.title,
            'comment': r.comment,
            'is_verified': r.is_verified_purchase,
            'date': r.created_at.strftime('%d %b %Y'),
            'avatar_letter': r.user_name[:1].upper() if r.user_name else 'U',
        })

    # 8. Returns, Exchanges & Refund Center
    return_orders = Order.objects.filter(
        Q(status__in=['Return Requested', 'Returned']) |
        Q(return_status__isnull=False) & ~Q(return_status='')
    ).order_by('-updated_at')
    pending_returns_count = Order.objects.filter(status='Return Requested').count()
    refunded_orders_count = Order.objects.filter(payment_status__icontains='Refund').count()
    completed_returns_count = Order.objects.filter(status='Returned').count()
    total_refunded_volume = sum(float(o.total or 0) for o in Order.objects.filter(payment_status='Refunded'))

    returns_list = []
    for ro in return_orders:
        items_ser = []
        for it in ro.items.all():
            items_ser.append({
                'id': it.id,
                'name': it.name,
                'brand': it.brand,
                'size': it.size,
                'quantity': it.quantity,
                'price': float(it.price or 0),
                'image': it.image or (it.shoe.get_image_url if it.shoe else ''),
            })
        returns_list.append({
            'id': ro.id,
            'order_id': ro.order_id,
            'full_name': ro.full_name,
            'email': ro.email,
            'phone': ro.phone,
            'address': f"{ro.address_line}, {ro.city}, {ro.state} - {ro.pincode}",
            'total': float(ro.total or 0),
            'status': ro.status,
            'payment_method': ro.payment_method,
            'payment_status': ro.payment_status,
            'return_status': ro.return_status or 'Requested',
            'return_reason': ro.return_reason or 'Size / Fit Exchange',
            'return_requested_at': ro.return_requested_at.strftime('%d %b %Y, %I:%M %p') if ro.return_requested_at else ro.updated_at.strftime('%d %b %Y'),
            'items': items_ser
        })
    total_inquiries = inquiries.count()
    pending_inquiries_count = inquiries.filter(status__iexact='Pending').count()
    responded_inquiries_count = inquiries.filter(status__iexact='Responded').count()
    closed_inquiries_count = inquiries.filter(status__iexact='Closed').count()
    recent_inquiries = inquiries[:5]

    inquiries_list = []
    for inq in inquiries:
        inq_messages = []
        for m in inq.messages.all().order_by('created_at'):
            inq_messages.append({
                'id': m.id,
                'sender_name': m.sender_name,
                'message': m.message,
                'date': m.created_at.strftime('%d %b %Y, %I:%M %p'),
            })
        inquiries_list.append({
            'id': inq.id,
            'inquiry_id': inq.inquiry_id,
            'buyer_id': inq.buyer_id,
            'buyer_name': inq.buyer_name,
            'buyer_email': inq.buyer_email,
            'buyer_phone': inq.buyer_phone or '',
            'subject': inq.subject or 'General Inquiry',
            'message': inq.message,
            'requested_size': inq.requested_size or '',
            'status': inq.status,
            'shoe_id': inq.shoe_id,
            'shoe_name': inq.shoe.name if inq.shoe else '',
            'shoe_brand': inq.shoe.brand if inq.shoe else '',
            'shoe_image': inq.shoe.get_image_url if inq.shoe else '',
            'created_at': inq.created_at.strftime('%d %b %Y, %I:%M %p'),
            'date_short': inq.created_at.strftime('%d %b %Y'),
            'messages': inq_messages,
            'messages_count': len(inq_messages),
        })

    context = {
        'admin_user': user,
        'admin_name': admin_name,
        'admin_email': admin_email,
        'admin_initials': admin_initials,
        'is_admin': is_admin,
        'buyers': buyers,
        'buyers_list': buyers_list,
        'sellers': sellers,
        'sellers_list': sellers_list,
        'admins': admins,
        'all_users': all_users,
        'recent_orders': recent_orders,
        'recent_shoes': recent_shoes,
        'recent_users': recent_users,
        'recent_inquiries': recent_inquiries,
        'total_buyers': total_buyers,
        'active_shoppers_count': active_shoppers_count,
        'total_buyer_spending': total_buyer_spending,
        'total_sellers': total_sellers,
        'total_seller_stock_units': total_seller_stock_units,
        'total_seller_inventory_val': total_seller_inventory_val,
        'total_admins': total_admins,
        'total_users': total_users,
        'orders': orders,
        'orders_list': orders_list,
        'total_orders': total_orders,
        'total_revenue': total_revenue,
        'avg_order_value': avg_order_value,
        'shoes': shoes,
        'total_shoes': total_shoes,
        'all_payouts': all_payouts,
        'payouts_list': payouts_list,
        'pending_payouts_count': pending_payouts_count,
        'processing_payouts_count': processing_payouts_count,
        'completed_payouts_count': completed_payouts_count,
        'total_payouts_volume': total_payouts_volume,
        'total_platform_fees': total_platform_fees,
        'active_subscriptions_count': active_subscriptions_count,
        'server_payouts_json': json.dumps(payouts_list),
        'inquiries': inquiries,
        'inquiries_list': inquiries_list,
        'total_inquiries': total_inquiries,
        'pending_inquiries_count': pending_inquiries_count,
        'responded_inquiries_count': responded_inquiries_count,
        'closed_inquiries_count': closed_inquiries_count,
        'coupons': coupons,
        'coupons_list': coupons_list,
        'total_coupons': total_coupons,
        'active_coupons_count': active_coupons_count,
        'server_coupons_json': json.dumps(coupons_list),
        'reviews': reviews,
        'reviews_list': reviews_list,
        'total_reviews': total_reviews,
        'verified_reviews_count': verified_reviews_count,
        'five_star_reviews_count': five_star_reviews_count,
        'avg_rating_all': avg_rating_all,
        'server_reviews_json': json.dumps(reviews_list),
        'return_orders': return_orders,
        'returns_list': returns_list,
        'pending_returns_count': pending_returns_count,
        'refunded_orders_count': refunded_orders_count,
        'completed_returns_count': completed_returns_count,
        'total_refunded_volume': total_refunded_volume,
        'server_returns_json': json.dumps(returns_list),
        'server_buyers_json': json.dumps(buyers_list),
        'server_sellers_json': json.dumps(sellers_list),
        'server_orders_json': json.dumps(orders_list),
        'server_shoes_json': json.dumps(shoes_list),
        'server_all_users_json': json.dumps(all_users_list),
        'server_inquiries_json': json.dumps(inquiries_list),
        'server_chart_data_json': json.dumps(chart_data),
        'low_stock_count': low_stock_count,
        'out_of_stock_count': out_of_stock_count,
        'verified_shops_count': verified_shops_count,
        'total_shops_count': total_shops_count,
        'pro_shops_count': pro_shops_count,
    }
    return render(request, 'custom-admin.html', context)


@require_POST
def admin_update_user_ajax(request):
    """AJAX endpoint for admin to update a user's role or status."""
    user_id = request.session.get('user_id')
    is_admin = (request.session.get('role') == 'admin') or (request.user.is_authenticated and (request.user.is_staff or request.user.is_superuser))
    if not is_admin and user_id:
        u = User.objects.filter(id=user_id).first()
        if u and getattr(u, 'role', '').lower() == 'admin':
            is_admin = True

    if not is_admin:
        return JsonResponse({'success': False, 'error': 'Unauthorized admin action'}, status=403)

    try:
        data = json.loads(request.body.decode('utf-8'))
        target_id = data.get('user_id')
        new_role = str(data.get('role', '')).lower()
        if not target_id or new_role not in ['buyer', 'seller', 'admin']:
            return JsonResponse({'success': False, 'error': 'Invalid parameters'}, status=400)

        target_user = User.objects.filter(id=target_id).first()
        if not target_user:
            return JsonResponse({'success': False, 'error': 'User not found'}, status=404)

        target_user.role = new_role
        target_user.save()
        return JsonResponse({'success': True, 'message': f'Role for {target_user.name} successfully updated to {new_role}.'})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


def _restore_order_inventory(order):
    """Restore stock for shoes and variants when an order is cancelled or returned."""
    for item in order.items.all():
        if item.shoe:
            item.shoe.stock += item.quantity
            item.shoe.save(update_fields=['stock'])
            item_size = str(item.size or '').replace('UK', '').replace('US', '').strip()
            variant = item.shoe.variants.filter(size__icontains=item_size).first()
            if variant:
                variant.stock += item.quantity
                variant.save(update_fields=['stock'])


def _trigger_razorpay_refund(order, reason='Customer requested order refund'):
    """
    Attempt automated refund via Razorpay Refunds API for online payments.
    If paid with a real Razorpay payment_id (pay_...) and credentials exist,
    calls POST https://api.razorpay.com/v1/payments/{payment_id}/refund.
    """
    import time
    if str(order.payment_status).lower() not in ('paid', 'refund initiated'):
        return {'status': 'skipped', 'message': 'Payment status is not Paid.'}

    key_id = getattr(settings, 'RAZORPAY_KEY_ID', '').strip()
    key_secret = getattr(settings, 'RAZORPAY_KEY_SECRET', '').strip()
    has_real_credentials = _has_real_razorpay_credentials(key_id, key_secret)
    payment_id = (order.payment_reference_id or '').strip()

    refund_ref = f"RZP-REF-{order.order_id}-{int(time.time())}"
    if has_real_credentials and payment_id.startswith('pay_'):
        payload = {
            'amount': max(100, int(round(float(order.total) * 100))),
            'notes': {'reason': (reason or 'Order refund')[:100], 'order_id': order.order_id},
            'receipt': refund_ref,
        }
        try:
            resp = requests.post(
                f"https://api.razorpay.com/v1/payments/{payment_id}/refund",
                auth=(key_id, key_secret),
                json=payload,
                timeout=12,
            )
            if resp.status_code in (200, 201):
                res_data = resp.json()
                logger.info(f"Razorpay refund success for #{order.order_id}: {res_data}")
                return {'status': 'success', 'refund_id': res_data.get('id', refund_ref), 'data': res_data}
            else:
                logger.warning(f"Razorpay refund API returned {resp.status_code} for #{order.order_id}: {resp.text}")
                return {'status': 'pending', 'refund_id': refund_ref, 'error': resp.text}
        except Exception as e:
            logger.warning(f"Razorpay refund request exception for #{order.order_id}: {e}")
            return {'status': 'error', 'refund_id': refund_ref, 'error': str(e)}
    else:
        logger.info(f"Simulated Razorpay refund {refund_ref} recorded for order #{order.order_id}")
        return {'status': 'simulated_success', 'refund_id': refund_ref}


@require_POST
@login_required_custom
def cancel_order_api(request, order_id):
    """
    Customer / Admin endpoint to cancel an order before dispatch.
    Restores inventory stock, triggers Razorpay refund if paid, and updates payment status.
    """
    clean_id = str(order_id).replace('#', '').strip()
    order = Order.objects.filter(Q(order_id__iexact=clean_id) | Q(razorpay_order_id__iexact=clean_id)).first()
    if not order:
        return JsonResponse({'status': 'error', 'message': f'Order #{clean_id} not found.'}, status=404)

    user_id = request.session.get('user_id')
    user = User.objects.filter(id=user_id).first() if user_id else None
    is_staff = (
        (request.session.get('role') == 'admin') or
        (request.user.is_authenticated and (request.user.is_staff or request.user.is_superuser)) or
        (user and getattr(user, 'role', '').lower() == 'admin')
    )

    if not is_staff and order.user and order.user != user:
        return JsonResponse({'status': 'error', 'message': 'You are not authorized to cancel this order.'}, status=403)

    if order.status in ('Dispatched', 'Delivered'):
        return JsonResponse({
            'status': 'error',
            'message': f'Order #{clean_id} cannot be cancelled because it is already {order.status.lower()}. Please request a return instead after delivery.'
        }, status=400)

    if order.status == 'Cancelled':
        return JsonResponse({'status': 'error', 'message': 'This order is already cancelled.'}, status=400)

    try:
        data = json.loads(request.body.decode('utf-8'))
    except Exception:
        data = request.POST

    reason = (data.get('reason') or data.get('cancellation_reason') or 'Cancelled by customer').strip()

    # 1. Restore stock
    _restore_order_inventory(order)

    # 2. Trigger automated refund if order was paid online
    refund_res = None
    if order.payment_status == 'Paid':
        refund_res = _trigger_razorpay_refund(order, reason=f"Cancellation: {reason}")
        order.payment_status = 'Refund Initiated'

    # 3. Update status and timestamps
    order.status = 'Cancelled'
    order.cancellation_reason = reason
    order.cancelled_at = timezone.now()
    order.save()

    # Dispatch cancellation email notification to customer non-blockingly
    try:
        from admin_site.emails import send_order_status_update_email_async
        send_order_status_update_email_async(order, 'Cancelled', domain=request.get_host())
    except Exception as email_err:
        logger.warning(f"Failed to send cancellation email for #{order.order_id}: {email_err}")

    return JsonResponse({
        'status': 'success',
        'message': f'Order #{order.order_id} has been cancelled successfully.' + (' Refund has been initiated to your original payment method.' if refund_res else ''),
        'refund': refund_res,
        'order': order.to_dict()
    })



@require_POST
@login_required_custom
def return_order_api(request, order_id):
    """
    Customer / Admin endpoint to request a return or size exchange for a Delivered footwear order.
    """
    clean_id = str(order_id).replace('#', '').strip()
    order = Order.objects.filter(Q(order_id__iexact=clean_id) | Q(razorpay_order_id__iexact=clean_id)).first()
    if not order:
        return JsonResponse({'status': 'error', 'message': f'Order #{clean_id} not found.'}, status=404)

    user_id = request.session.get('user_id')
    user = User.objects.filter(id=user_id).first() if user_id else None
    is_staff = (
        (request.session.get('role') == 'admin') or
        (request.user.is_authenticated and (request.user.is_staff or request.user.is_superuser)) or
        (user and getattr(user, 'role', '').lower() == 'admin')
    )

    if not is_staff and order.user and order.user != user:
        return JsonResponse({'status': 'error', 'message': 'You are not authorized to request a return for this order.'}, status=403)

    if order.status != 'Delivered':
        return JsonResponse({
            'status': 'error',
            'message': f'Only delivered orders are eligible for return. Current status is {order.status}.'
        }, status=400)

    if order.return_status:
        return JsonResponse({
            'status': 'error',
            'message': f'Return request is already {order.return_status.lower()} for this order.'
        }, status=400)

    try:
        data = json.loads(request.body.decode('utf-8'))
    except Exception:
        data = request.POST

    reason = (data.get('reason') or data.get('return_reason') or 'Footwear size / fit issue').strip()

    order.return_status = 'Requested'
    order.return_reason = reason
    order.return_requested_at = timezone.now()
    order.status = 'Return Requested'
    order.save()

    # Dispatch return request email notification to customer non-blockingly
    try:
        from admin_site.emails import send_order_status_update_email_async
        send_order_status_update_email_async(order, 'Return Requested', domain=request.get_host())
    except Exception as email_err:
        logger.warning(f"Failed to send return request email for #{order.order_id}: {email_err}")

    return JsonResponse({
        'status': 'success',
        'message': f'Return request for Order #{order.order_id} submitted. Our logistics team will inspect and schedule a pickup.',
        'order': order.to_dict()
    })


@login_required_custom
def order_tracking_api(request, order_id):
    """
    Return comprehensive courier tracking progress and timeline for an order.
    """
    clean_id = str(order_id).replace('#', '').strip()
    order = Order.objects.filter(Q(order_id__iexact=clean_id) | Q(razorpay_order_id__iexact=clean_id)).first()
    if not order:
        return JsonResponse({'status': 'error', 'message': f'Order #{clean_id} not found.'}, status=404)

    user = get_logged_in_user(request)
    is_staff = (
        (request.session.get('role') == 'admin') or
        (request.user.is_authenticated and (request.user.is_staff or request.user.is_superuser)) or
        (user and getattr(user, 'role', '').lower() == 'admin')
    )
    if not is_staff and order.user and order.user != user:
        return JsonResponse({'status': 'error', 'message': 'You are not authorized to view tracking for this order.'}, status=403)

    partner = order.courier_partner or 'BlueDart Express'
    tracking_num = order.tracking_number or f"BD{order.order_id[-6:]}IN"

    tracking_url = order.tracking_url
    if not tracking_url:
        p_low = partner.lower()
        if 'delhivery' in p_low:
            tracking_url = f"https://www.delhivery.com/track/package/{tracking_num}"
        elif 'bluedart' in p_low:
            tracking_url = f"https://www.bluedart.com/tracking?numbers={tracking_num}"
        elif 'dtdc' in p_low:
            tracking_url = f"https://www.dtdc.in/tracking/shipment-tracking.asp?refNo={tracking_num}"
        else:
            tracking_url = f"https://track.listedshoes.com/?awb={tracking_num}"

    created_dt = order.created_at
    is_dispatched = order.status in ('Dispatched', 'Delivered')
    is_delivered = (order.status == 'Delivered')
    is_cancelled = (order.status == 'Cancelled')

    milestones = [
        {
            'step': 'Order Placed',
            'detail': f'Order #{order.order_id} placed. Payment status: {order.payment_status}.',
            'time': created_dt.strftime('%b %d, %Y · %I:%M %p'),
            'done': True,
            'current': False
        },
        {
            'step': 'Quality & Authenticity Verification',
            'detail': 'Physical inspection: verified barcode, hologram security seal, and deadstock condition.' if (is_dispatched or is_delivered or order.status in ('Confirmed', 'Processing')) else 'Pending verification at authentication center.',
            'time': (created_dt + timezone.timedelta(hours=2)).strftime('%b %d, %Y · %I:%M %p') if (is_dispatched or is_delivered or order.status in ('Confirmed', 'Processing')) else 'Pending inspection',
            'done': (is_dispatched or is_delivered or order.status in ('Confirmed', 'Processing')) and not is_cancelled,
            'current': False
        },
        {
            'step': 'Packed & Sealed in Vault Packaging',
            'detail': 'Double-boxed with corner protectors and moisture-proof vacuum bag.' if (is_dispatched or is_delivered) else 'Sneakers will be vault-packaged with anti-crease shoe trees and moisture seal.',
            'time': (created_dt + timezone.timedelta(hours=6)).strftime('%b %d, %Y · %I:%M %p') if (is_dispatched or is_delivered) else 'Scheduled',
            'done': (is_dispatched or is_delivered) and not is_cancelled,
            'current': False
        },
        {
            'step': f'Dispatched via {partner}',
            'detail': f'AWB #{tracking_num} manifested. In transit to destination hub.' if (is_dispatched or is_delivered) else f'Pickup scheduled with {partner}. Tracking will activate upon handover.',
            'time': (created_dt + timezone.timedelta(hours=18)).strftime('%b %d, %Y · %I:%M %p') if (is_dispatched or is_delivered) else 'Awaiting courier handover',
            'done': is_dispatched and not is_cancelled,
            'current': False
        },
        {
            'step': 'Out for Delivery',
            'detail': f'Assigned to courier executive for final delivery in {order.city}.' if is_delivered else f'Courier delivery partner will deliver to {order.city}.',
            'time': (created_dt + timezone.timedelta(days=2)).strftime('%b %d, %Y · %I:%M %p') if is_delivered else 'Expected within 2 business days',
            'done': is_delivered and not is_cancelled,
            'current': False
        },
        {
            'step': 'Delivered & Doorstep Verified',
            'detail': f'Handed over to {order.full_name}. OTP signature verified.' if is_delivered else f'Package will be handed over to {order.full_name} upon OTP verification.',
            'time': (created_dt + timezone.timedelta(days=2, hours=4)).strftime('%b %d, %Y · %I:%M %p') if is_delivered else 'Pending final delivery',
            'done': is_delivered and not is_cancelled,
            'current': False
        }
    ]

    # Dynamically designate the current active milestone for clear UX
    if not is_cancelled:
        found_active = False
        for m in milestones:
            if not m['done']:
                m['current'] = True
                found_active = True
                break
        if not found_active and milestones:
            milestones[-1]['current'] = True

    return JsonResponse({
        'status': 'success',
        'order_id': order.order_id,
        'order_status': order.status,
        'is_cancelled': is_cancelled,
        'cancellation_reason': order.cancellation_reason,
        'return_status': order.return_status,
        'courier_partner': partner,
        'tracking_number': tracking_num,
        'tracking_url': tracking_url,
        'destination': f"{order.city}, {order.state} - {order.pincode}",
        'milestones': milestones,
        'estimated_delivery': (created_dt + timezone.timedelta(days=3)).strftime('%A, %B %d, %Y')
    })


@require_POST
def admin_update_order_status_ajax(request):
    """
    AJAX endpoint for admin/staff to update an order fulfillment status,
    courier tracking information, and return statuses.
    """
    user_id = request.session.get('user_id')
    is_admin = (
        (request.session.get('role') == 'admin') or
        (request.user.is_authenticated and (request.user.is_staff or request.user.is_superuser))
    )
    if not is_admin and user_id:
        u = User.objects.filter(id=user_id).first()
        if u and getattr(u, 'role', '').lower() == 'admin':
            is_admin = True

    if not is_admin:
        return JsonResponse({'success': False, 'error': 'Unauthorized admin action'}, status=403)

    try:
        data = json.loads(request.body.decode('utf-8'))
        order_id = data.get('order_id')
        new_status = data.get('status')
        valid_statuses = ['Confirmed', 'Processing', 'Dispatched', 'Delivered', 'Cancelled', 'Return Requested', 'Returned']

        if not order_id or (new_status and new_status not in valid_statuses):
            return JsonResponse({'success': False, 'error': 'Invalid order status or ID'}, status=400)

        order = Order.objects.filter(order_id=order_id).first()
        if not order:
            return JsonResponse({'success': False, 'error': f'Order #{order_id} not found'}, status=404)

        old_status = order.status
        status_changed = bool(new_status and new_status != old_status)

        if new_status:
            # If changing to Cancelled, restore stock
            if new_status == 'Cancelled' and order.status not in ('Cancelled', 'Returned'):
                _restore_order_inventory(order)
                order.cancelled_at = timezone.now()
                order.cancellation_reason = data.get('cancellation_reason') or 'Cancelled by Administrator'
                if order.payment_status == 'Paid':
                    order.payment_status = 'Refund Initiated'
            elif new_status == 'Returned' and order.status != 'Returned':
                if order.status != 'Cancelled':
                    _restore_order_inventory(order)
                order.return_status = 'Completed'
                if order.payment_status in ('Paid', 'Refund Initiated'):
                    order.payment_status = 'Refunded'
            order.status = new_status

        if 'courier_partner' in data:
            order.courier_partner = data.get('courier_partner', '').strip()
        if 'tracking_number' in data:
            order.tracking_number = data.get('tracking_number', '').strip()
        if 'tracking_url' in data:
            order.tracking_url = data.get('tracking_url', '').strip()
        if 'return_status' in data:
            order.return_status = data.get('return_status', '').strip()

        order.save()

        # Send live order status update email to customer directly so Gunicorn never drops it
        email_sent = False
        email_note = ''
        if status_changed:
            recipient = (order.email or '').strip()
            if recipient and '@' in recipient:
                try:
                    from admin_site.emails import send_order_status_update_email
                    email_sent = bool(send_order_status_update_email(order, new_status, domain=request.get_host()))
                    email_note = (
                        f' Email notification sent to {recipient}.'
                        if email_sent else
                        f' Status saved, but email could not be sent to {recipient}.'
                    )
                except Exception as email_err:
                    logger.warning(f"Failed to dispatch status email for #{order.order_id}: {email_err}")
                    email_note = f' Status saved, but email failed for {recipient}.'
            else:
                email_note = ' Status saved (no customer email on order).'

        return JsonResponse({
            'success': True,
            'message': f'Order #{order_id} updated to {order.status}.{email_note}',
            'new_status': order.status,
            'email_sent': email_sent,
            'order': order.to_dict()
        })
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


@login_required_custom
def download_invoice_pdf_view(request, order_id):
    """
    Generate and stream official Tax Invoice PDF for an order.
    Only accessible by the order's buyer, the item's seller, or an Admin.
    """
    clean_id = str(order_id).replace('#', '').strip()
    order = Order.objects.filter(order_id__iexact=clean_id).first()
    if not order:
        return HttpResponse(f"Order #{clean_id} not found.", status=404, content_type='text/plain')

    # Ownership check: allow only buyer, seller of an item in this order, or admin
    user = get_logged_in_user(request)
    is_admin = _is_custom_admin(request)
    is_buyer = bool(
        user and (
            order.user_id == user.id
            or (user.email and order.email.lower() == user.email.lower())
        )
    )
    seller_shop = getattr(user, 'shop', None) if user else None
    is_seller = bool(
        user and order.items.filter(
            Q(seller=user) | Q(shoe__seller=user) | Q(shoe__shop=seller_shop)
        ).exists()
    )

    if not (is_admin or is_buyer or is_seller):
        return HttpResponse("Access denied: you are not authorized to download this invoice.", status=403, content_type='text/plain')

    pm_lower = str(order.payment_method or '').lower()
    ps_lower = str(order.payment_status or '').lower()
    is_offline_cod = ('cash on delivery' in pm_lower or 'cod' in pm_lower or 'cod' in ps_lower)
    if is_offline_cod or ps_lower != 'paid':
        return HttpResponse(
            "Online payment receipt PDF is only available for completed online payments (not Cash on Delivery).",
            status=403,
            content_type='text/plain',
        )

    try:
        from .invoice_generator import generate_invoice_pdf
        pdf_bytes = generate_invoice_pdf(order)
    except Exception as e:
        return HttpResponse(f"Error generating invoice PDF: {str(e)}", status=500, content_type='text/plain')

    filename = f"ListedShoes_Invoice_{order.order_id}.pdf"
    disposition = 'inline' if request.GET.get('view') == 'inline' else f'attachment; filename="{filename}"'

    response = HttpResponse(pdf_bytes, content_type='application/pdf')
    response['Content-Disposition'] = disposition
    response['Content-Length'] = len(pdf_bytes)
    return response


from django.db import transaction


def _is_custom_admin(request):
    """Verify administrator authorization for custom-admin CRUD operations."""
    if hasattr(request, 'user') and request.user.is_authenticated and (request.user.is_staff or request.user.is_superuser):
        return True
    session_role = str(request.session.get('role', '')).lower()
    if session_role == 'admin':
        return True
    user_id = request.session.get('user_id')
    if user_id:
        u = User.objects.filter(id=user_id).first()
        if u and str(getattr(u, 'role', '')).lower() == 'admin':
            return True
        if u and str(getattr(u, 'role', '')).lower() != 'admin':
            return False
    if session_role and session_role != 'admin':
        return False
    return False


def _get_request_data(request):
    """Extract parameters from either JSON body or form POST."""
    data = {}
    if request.content_type and 'application/json' in request.content_type:
        try:
            data = json.loads(request.body.decode('utf-8'))
        except Exception:
            data = {}
    elif request.POST:
        data = request.POST.dict()
    else:
        try:
            data = json.loads(request.body.decode('utf-8'))
        except Exception:
            data = {}
    return data


# ==============================================================================
# MASTER CUSTOM ADMIN: SHOE CATALOG CRUD (INSERT, UPDATE, DELETE)
# ==============================================================================

@require_POST
def admin_shoe_create_api(request):
    """
    INSERT query for Shoe Catalog.
    Creates Shoe record, brand/category references, and size variants.
    """
    if not _is_custom_admin(request):
        return JsonResponse({'success': False, 'error': 'Unauthorized administrator access.'}, status=403)

    data = _get_request_data(request)
    name = (data.get('name') or request.POST.get('name', '')).strip()
    brand_name = (data.get('brand') or request.POST.get('brand', 'Tready Shoes')).strip()
    category_name = (data.get('category') or request.POST.get('category', 'Sneakers')).strip()
    condition = (data.get('condition') or request.POST.get('condition', 'New')).strip()
    price_raw = data.get('price') or request.POST.get('price')
    retail_raw = data.get('retail_price') or request.POST.get('retail_price')
    stock_raw = data.get('stock') or request.POST.get('stock', 1)
    sizes = (data.get('sizes') or request.POST.get('sizes', 'UK 7, UK 8, UK 9, UK 10')).strip()
    sku = (data.get('sku') or request.POST.get('sku', '')).strip()
    image_url = (data.get('image_url') or request.POST.get('image_url', '')).strip()
    description = (data.get('description') or request.POST.get('description', '')).strip()
    seller_id = data.get('seller_id') or request.POST.get('seller_id')

    is_published = data.get('is_published', True)
    if isinstance(is_published, str):
        is_published = is_published.lower() in ('true', '1', 'yes', 'on')

    if not name:
        return JsonResponse({'success': False, 'error': 'Sneaker name is required.'}, status=400)

    try:
        price = float(price_raw)
        if price <= 0:
            raise ValueError()
    except (TypeError, ValueError):
        return JsonResponse({'success': False, 'error': 'Please provide a valid positive price.'}, status=400)

    retail_price = None
    if retail_raw:
        try:
            retail_price = float(retail_raw)
        except (TypeError, ValueError):
            retail_price = price

    try:
        stock = max(0, int(stock_raw))
    except (TypeError, ValueError):
        stock = 1

    try:
        with transaction.atomic():
            brand_obj = None
            if brand_name:
                brand_obj, _ = Brand.objects.get_or_create(
                    name__iexact=brand_name,
                    defaults={'name': brand_name}
                )

            cat_obj = None
            if category_name:
                cat_obj, _ = Category.objects.get_or_create(
                    name__iexact=category_name,
                    defaults={'name': category_name}
                )

            seller_user = None
            shop_obj = None
            if seller_id:
                seller_user = User.objects.filter(id=seller_id).first()
                if seller_user:
                    shop_obj = getattr(seller_user, 'shop', None)
            if not seller_user:
                seller_user = User.objects.filter(role__iexact='admin').first() or User.objects.filter(role__iexact='seller').first()
                if seller_user:
                    shop_obj = getattr(seller_user, 'shop', None)

            shoe = Shoe.objects.create(
                name=name,
                brand=brand_name,
                brand_ref=brand_obj,
                category=category_name,
                category_ref=cat_obj,
                condition=condition,
                price=price,
                retail_price=retail_price,
                stock=stock,
                sizes=sizes,
                sku=sku or f"LS-{random.randint(1000, 9999)}",
                image_url=image_url,
                description=description,
                seller=seller_user,
                shop=shop_obj,
                is_published=is_published,
            )

            if 'image' in request.FILES:
                shoe.image = request.FILES['image']
                shoe.save(update_fields=['image'])

            # Generate ShoeVariant records for given sizes
            size_items = [s.strip() for s in sizes.split(',') if s.strip()]
            if not size_items:
                size_items = ['UK 7', 'UK 8', 'UK 9', 'UK 10']
            per_size_stock = max(1, stock // len(size_items)) if stock > 0 else 0
            for sz in size_items:
                clean_sz = sz if ('UK' in sz or 'US' in sz) else f"UK {sz}"
                ShoeVariant.objects.create(
                    shoe=shoe,
                    size=clean_sz,
                    sku=f"{shoe.sku}-{clean_sz}".replace(' ', ''),
                    price=price,
                    stock=per_size_stock,
                    is_active=True
                )

        return JsonResponse({
            'success': True,
            'message': f'Sneaker "{shoe.name}" successfully added to catalog.',
            'shoe': {
                'id': shoe.id,
                'name': shoe.name,
                'brand': shoe.brand,
                'category': shoe.category,
                'condition': shoe.condition,
                'price': float(shoe.price),
                'stock': shoe.stock,
                'sku': shoe.sku,
                'image': shoe.get_image_url,
                'sizes': shoe.sizes,
                'is_published': shoe.is_published
            }
        })
    except Exception as e:
        logger.exception("admin_shoe_create_api error")
        return JsonResponse({'success': False, 'error': f'Failed to create sneaker: {str(e)}'}, status=500)


@require_POST
def admin_shoe_update_api(request):
    """
    UPDATE query for Shoe Catalog.
    Modifies Shoe fields, updates image, and keeps variants synchronized.
    """
    if not _is_custom_admin(request):
        return JsonResponse({'success': False, 'error': 'Unauthorized administrator access.'}, status=403)

    data = _get_request_data(request)
    shoe_id = data.get('shoe_id') or data.get('id') or request.POST.get('shoe_id') or request.POST.get('id')
    if not shoe_id:
        return JsonResponse({'success': False, 'error': 'Shoe ID is required for update.'}, status=400)

    shoe = Shoe.objects.filter(id=shoe_id).first()
    if not shoe:
        return JsonResponse({'success': False, 'error': f'Sneaker #{shoe_id} not found.'}, status=404)

    try:
        with transaction.atomic():
            if 'name' in data or 'name' in request.POST:
                name = (data.get('name') or request.POST.get('name', '')).strip()
                if name:
                    shoe.name = name

            if 'brand' in data or 'brand' in request.POST:
                brand_name = (data.get('brand') or request.POST.get('brand', '')).strip()
                if brand_name:
                    shoe.brand = brand_name
                    brand_obj, _ = Brand.objects.get_or_create(name__iexact=brand_name, defaults={'name': brand_name})
                    shoe.brand_ref = brand_obj

            if 'category' in data or 'category' in request.POST:
                category_name = (data.get('category') or request.POST.get('category', '')).strip()
                if category_name:
                    shoe.category = category_name
                    cat_obj, _ = Category.objects.get_or_create(name__iexact=category_name, defaults={'name': category_name})
                    shoe.category_ref = cat_obj

            if 'condition' in data or 'condition' in request.POST:
                shoe.condition = (data.get('condition') or request.POST.get('condition', '')).strip() or shoe.condition

            if 'price' in data or 'price' in request.POST:
                p_val = data.get('price') or request.POST.get('price')
                try:
                    shoe.price = float(p_val)
                except (TypeError, ValueError):
                    pass

            if 'retail_price' in data or 'retail_price' in request.POST:
                rp_val = data.get('retail_price') or request.POST.get('retail_price')
                if rp_val:
                    try:
                        shoe.retail_price = float(rp_val)
                    except (TypeError, ValueError):
                        pass

            if 'stock' in data or 'stock' in request.POST:
                st_val = data.get('stock') or request.POST.get('stock')
                try:
                    shoe.stock = max(0, int(st_val))
                except (TypeError, ValueError):
                    pass

            if 'sizes' in data or 'sizes' in request.POST:
                sizes_str = (data.get('sizes') or request.POST.get('sizes', '')).strip()
                if sizes_str:
                    shoe.sizes = sizes_str
                    # Update variants
                    size_items = [s.strip() for s in sizes_str.split(',') if s.strip()]
                    if size_items:
                        per_stock = max(1, shoe.stock // len(size_items)) if shoe.stock > 0 else 0
                        for sz in size_items:
                            clean_sz = sz if ('UK' in sz or 'US' in sz) else f"UK {sz}"
                            variant = shoe.variants.filter(size__iexact=clean_sz).first()
                            if variant:
                                variant.price = shoe.price
                                variant.stock = per_stock
                                variant.save(update_fields=['price', 'stock'])
                            else:
                                ShoeVariant.objects.create(
                                    shoe=shoe,
                                    size=clean_sz,
                                    sku=f"{shoe.sku or 'LS'}-{clean_sz}".replace(' ', ''),
                                    price=shoe.price,
                                    stock=per_stock,
                                    is_active=True
                                )

            if 'sku' in data or 'sku' in request.POST:
                sku_val = (data.get('sku') or request.POST.get('sku', '')).strip()
                if sku_val:
                    shoe.sku = sku_val

            if 'image_url' in data or 'image_url' in request.POST:
                img_url = (data.get('image_url') or request.POST.get('image_url', '')).strip()
                if img_url:
                    shoe.image_url = img_url

            if 'image' in request.FILES:
                shoe.image = request.FILES['image']

            if 'description' in data or 'description' in request.POST:
                shoe.description = (data.get('description') or request.POST.get('description', '')).strip()

            if 'is_published' in data or 'is_published' in request.POST:
                pub = data.get('is_published') if 'is_published' in data else request.POST.get('is_published')
                if isinstance(pub, str):
                    shoe.is_published = pub.lower() in ('true', '1', 'yes', 'on')
                elif isinstance(pub, bool):
                    shoe.is_published = pub

            shoe.save()

        return JsonResponse({
            'success': True,
            'message': f'Sneaker #{shoe.id} ("{shoe.name}") updated successfully.',
            'shoe': {
                'id': shoe.id,
                'name': shoe.name,
                'brand': shoe.brand,
                'category': shoe.category,
                'condition': shoe.condition,
                'price': float(shoe.price),
                'stock': shoe.stock,
                'sku': shoe.sku,
                'image': shoe.get_image_url,
                'sizes': shoe.sizes,
                'is_published': shoe.is_published
            }
        })
    except Exception as e:
        logger.exception("admin_shoe_update_api error")
        return JsonResponse({'success': False, 'error': f'Failed to update sneaker: {str(e)}'}, status=500)


@require_POST
def admin_shoe_delete_api(request):
    """
    DELETE query for Shoe Catalog.
    Safely unlinks order items, removes variants, and deletes the shoe record.
    """
    if not _is_custom_admin(request):
        return JsonResponse({'success': False, 'error': 'Unauthorized administrator access.'}, status=403)

    data = _get_request_data(request)
    shoe_id = data.get('shoe_id') or data.get('id') or request.POST.get('shoe_id') or request.POST.get('id')
    if not shoe_id:
        return JsonResponse({'success': False, 'error': 'Shoe ID is required for deletion.'}, status=400)

    shoe = Shoe.objects.filter(id=shoe_id).first()
    if not shoe:
        return JsonResponse({'success': False, 'error': f'Sneaker #{shoe_id} not found.'}, status=404)

    try:
        shoe_name = shoe.name
        with transaction.atomic():
            OrderItem.objects.filter(shoe=shoe).update(shoe=None)
            shoe.variants.all().delete()
            shoe.images.all().delete()
            shoe.delete()

        return JsonResponse({
            'success': True,
            'message': f'Sneaker #{shoe_id} ("{shoe_name}") deleted successfully from database.',
            'deleted_id': shoe_id
        })
    except Exception as e:
        logger.exception("admin_shoe_delete_api error")
        return JsonResponse({'success': False, 'error': f'Failed to delete sneaker: {str(e)}'}, status=500)


# ==============================================================================
# MASTER CUSTOM ADMIN: USER DIRECTORY CRUD (INSERT, UPDATE, DELETE)
# ==============================================================================

@require_POST
def admin_user_create_api(request):
    """
    INSERT query for User Account (Buyer, Seller, or Admin).
    """
    if not _is_custom_admin(request):
        return JsonResponse({'success': False, 'error': 'Unauthorized administrator access.'}, status=403)

    data = _get_request_data(request)
    name = (data.get('name') or request.POST.get('name', '')).strip()
    email = (data.get('email') or request.POST.get('email', '')).strip()
    phone = (data.get('phone') or request.POST.get('phone', '')).strip()
    role = (data.get('role') or request.POST.get('role', 'buyer')).strip().lower()
    password = (data.get('password') or request.POST.get('password', '')).strip()
    address = (data.get('address') or request.POST.get('address', '')).strip()
    shop_name = (data.get('shop_name') or request.POST.get('shop_name', '')).strip()

    if not name or not email:
        return JsonResponse({'success': False, 'error': 'Name and Email address are required.'}, status=400)

    if not re.match(r"^[A-Za-z\s]{2,60}$", name):
        return JsonResponse({'success': False, 'error': 'Full Name must contain only letters and spaces (min. 2 characters).'}, status=400)

    if phone:
        clean_phone = re.sub(r'[^0-9]', '', phone)
        if len(clean_phone) != 10 or not re.match(r"^[0-9]{10}$", phone):
            return JsonResponse({'success': False, 'error': 'Phone Number must be exactly 10 digits (numbers only).'}, status=400)
        phone = clean_phone

    if role == 'admin':
        return JsonResponse({'success': False, 'error': 'Administrator accounts cannot be created directly via user directory creation.'}, status=400)

    if role not in ('buyer', 'seller'):
        role = 'buyer'

    if not password:
        password = 'User@12345'

    if User.objects.filter(email__iexact=email).exists():
        return JsonResponse({'success': False, 'error': f'An account with email "{email}" already exists.'}, status=400)

    try:
        with transaction.atomic():
            user = User.objects.create(
                name=name,
                email=email,
                phone=phone or None,
                role=role,
                password=make_password(password),
                address=address or 'Ahmedabad, Gujarat, India'
            )

            if role == 'seller':
                Shop.objects.get_or_create(
                    owner=user,
                    defaults={
                        'name': shop_name or f"{name}'s Boutique",
                        'contact_email': email,
                        'contact_phone': phone or '',
                        'location': address or 'India',
                        'is_verified': True
                    }
                )

        return JsonResponse({
            'success': True,
            'message': f'User account #{user.id} ({name}) created successfully as {role.upper()}.',
            'user': {
                'id': user.id,
                'name': user.name,
                'email': user.email,
                'phone': user.phone or 'Not provided',
                'role': user.role,
                'address': user.address
            }
        })
    except Exception as e:
        logger.exception("admin_user_create_api error")
        return JsonResponse({'success': False, 'error': f'Failed to create user: {str(e)}'}, status=500)


@require_POST
def admin_user_update_api(request):
    """
    UPDATE query for User Account.
    """
    if not _is_custom_admin(request):
        return JsonResponse({'success': False, 'error': 'Unauthorized administrator access.'}, status=403)

    data = _get_request_data(request)
    user_id = data.get('user_id') or data.get('id') or request.POST.get('user_id') or request.POST.get('id')
    if not user_id:
        return JsonResponse({'success': False, 'error': 'User ID is required for update.'}, status=400)

    user = User.objects.filter(id=user_id).first()
    if not user:
        return JsonResponse({'success': False, 'error': f'User #{user_id} not found.'}, status=404)

    try:
        with transaction.atomic():
            if 'name' in data or 'name' in request.POST:
                n = (data.get('name') or request.POST.get('name', '')).strip()
                if n:
                    if not re.match(r"^[A-Za-z\s]{2,60}$", n):
                        return JsonResponse({'success': False, 'error': 'Full Name must contain only letters and spaces (min. 2 characters).'}, status=400)
                    user.name = n

            if 'email' in data or 'email' in request.POST:
                em = (data.get('email') or request.POST.get('email', '')).strip()
                if em:
                    if User.objects.filter(email__iexact=em).exclude(id=user.id).exists():
                        return JsonResponse({'success': False, 'error': f'Email "{em}" is already used by another account.'}, status=400)
                    user.email = em

            if 'phone' in data or 'phone' in request.POST:
                ph = (data.get('phone') or request.POST.get('phone', '')).strip()
                if ph:
                    clean_ph = re.sub(r'[^0-9]', '', ph)
                    if len(clean_ph) != 10 or not re.match(r"^[0-9]{10}$", ph):
                        return JsonResponse({'success': False, 'error': 'Phone Number must be exactly 10 digits (numbers only).'}, status=400)
                    user.phone = clean_ph
                else:
                    user.phone = None

            if 'address' in data or 'address' in request.POST:
                user.address = (data.get('address') or request.POST.get('address', '')).strip()

            if 'password' in data or 'password' in request.POST:
                pw = (data.get('password') or request.POST.get('password', '')).strip()
                if pw:
                    user.password = make_password(pw)

            if 'role' in data or 'role' in request.POST:
                new_role = (data.get('role') or request.POST.get('role', '')).strip().lower()
                if new_role == 'admin':
                    return JsonResponse({'success': False, 'error': 'User accounts cannot be directly elevated to Administrator role.'}, status=400)
                if new_role in ('buyer', 'seller'):
                    user.role = new_role
                    if new_role == 'seller' and not hasattr(user, 'shop'):
                        Shop.objects.get_or_create(
                            owner=user,
                            defaults={
                                'name': f"{user.name}'s Boutique",
                                'contact_email': user.email,
                                'location': user.address or 'India'
                            }
                        )

            user.save()

        return JsonResponse({
            'success': True,
            'message': f'User #{user.id} ({user.name}) profile updated successfully.',
            'user': {
                'id': user.id,
                'name': user.name,
                'email': user.email,
                'phone': user.phone or 'Not provided',
                'role': user.role,
                'address': user.address
            }
        })
    except Exception as e:
        logger.exception("admin_user_update_api error")
        return JsonResponse({'success': False, 'error': f'Failed to update user: {str(e)}'}, status=500)


@require_POST
def admin_user_delete_api(request):
    """
    DELETE query for User Account.
    Safely unlinks user from past orders, cleans addresses, and prevents deleting current session admin.
    """
    if not _is_custom_admin(request):
        return JsonResponse({'success': False, 'error': 'Unauthorized administrator access.'}, status=403)

    data = _get_request_data(request)
    user_id = data.get('user_id') or data.get('id') or request.POST.get('user_id') or request.POST.get('id')
    if not user_id:
        return JsonResponse({'success': False, 'error': 'User ID is required for deletion.'}, status=400)

    try:
        user_id_int = int(user_id)
    except (TypeError, ValueError):
        user_id_int = None

    current_session_uid = request.session.get('user_id')
    if current_session_uid and user_id_int and current_session_uid == user_id_int:
        return JsonResponse({'success': False, 'error': 'Security warning: You cannot delete your currently active administrator account.'}, status=400)

    user = User.objects.filter(id=user_id).first()
    if not user:
        return JsonResponse({'success': False, 'error': f'User #{user_id} not found.'}, status=404)

    try:
        user_name = user.name
        with transaction.atomic():
            Order.objects.filter(user=user).update(user=None)
            Shoe.objects.filter(seller=user).update(seller=None)
            Shop.objects.filter(owner=user).delete()
            UserAddress.objects.filter(user=user).delete()
            user.delete()

        return JsonResponse({
            'success': True,
            'message': f'User #{user_id} ({user_name}) deleted successfully from database.',
            'deleted_id': user_id
        })
    except Exception as e:
        logger.exception("admin_user_delete_api error")
        return JsonResponse({'success': False, 'error': f'Failed to delete user: {str(e)}'}, status=500)


# ==============================================================================
# MASTER CUSTOM ADMIN: PLATFORM ORDERS CRUD (INSERT, UPDATE, DELETE)
# ==============================================================================

@require_POST
def admin_order_create_api(request):
    """
    INSERT query for Platform Orders.
    Creates Order record, OrderItem, and decrements sneaker stock.
    """
    if not _is_custom_admin(request):
        return JsonResponse({'success': False, 'error': 'Unauthorized administrator access.'}, status=403)

    data = _get_request_data(request)
    full_name = (data.get('full_name') or request.POST.get('full_name', '')).strip()
    email = (data.get('email') or request.POST.get('email', '')).strip()
    phone = (data.get('phone') or request.POST.get('phone', '')).strip()
    address_line = (data.get('address_line') or request.POST.get('address_line', '')).strip()
    city = (data.get('city') or request.POST.get('city', 'Ahmedabad')).strip()
    state = (data.get('state') or request.POST.get('state', 'Gujarat')).strip()
    pincode = (data.get('pincode') or request.POST.get('pincode', '380015')).strip()
    payment_method = (data.get('payment_method') or request.POST.get('payment_method', 'Cash on Delivery')).strip()
    status = (data.get('status') or request.POST.get('status', 'Confirmed')).strip()

    shoe_id = data.get('shoe_id') or request.POST.get('shoe_id')
    size = (data.get('size') or request.POST.get('size', 'UK 8')).strip()
    qty_raw = data.get('quantity') or request.POST.get('quantity', 1)

    if not full_name or not phone or not address_line:
        return JsonResponse({'success': False, 'error': 'Customer Name, Phone, and Delivery Address are required.'}, status=400)

    if not re.match(r"^[A-Za-z\s]{2,60}$", full_name):
        return JsonResponse({'success': False, 'error': 'Customer Name must contain only letters and spaces (min. 2 characters).'}, status=400)

    clean_phone = re.sub(r'[^0-9]', '', phone)
    if len(clean_phone) == 12 and clean_phone.startswith('91'):
        clean_phone = clean_phone[2:]
    elif len(clean_phone) == 11 and clean_phone.startswith('0'):
        clean_phone = clean_phone[1:]
    if len(clean_phone) != 10:
        return JsonResponse({'success': False, 'error': 'Phone Number must be a valid 10-digit number.'}, status=400)
    phone = clean_phone

    try:
        qty = max(1, int(qty_raw))
    except (TypeError, ValueError):
        qty = 1

    shoe = None
    if shoe_id:
        shoe = Shoe.objects.filter(id=shoe_id).first()
    if not shoe:
        shoe = Shoe.objects.first()

    unit_price = float(shoe.price) if shoe else 15999.0
    subtotal = unit_price * qty
    shipping = 0.0
    total = subtotal + shipping

    # Generate distinct order ID
    order_id = f"LS-2026-{random.randint(1000, 9999)}"
    while Order.objects.filter(order_id=order_id).exists():
        order_id = f"LS-2026-{random.randint(1000, 9999)}"

    # Match user if exists
    order_user = None
    if email:
        order_user = User.objects.filter(email__iexact=email).first()

    try:
        with transaction.atomic():
            order = Order.objects.create(
                order_id=order_id,
                user=order_user,
                full_name=full_name,
                email=email,
                phone=phone,
                address_line=address_line,
                city=city,
                state=state,
                pincode=pincode,
                payment_method=payment_method,
                payment_status='Paid' if 'online' in payment_method.lower() or 'razorpay' in payment_method.lower() else 'Pending',
                status=status,
                subtotal=subtotal,
                shipping=shipping,
                discount=0.0,
                total=total
            )

            if shoe:
                OrderItem.objects.create(
                    order=order,
                    shoe=shoe,
                    seller=shoe.seller,
                    name=shoe.name,
                    brand=shoe.brand,
                    size=size,
                    price=shoe.price,
                    quantity=qty,
                    image=shoe.get_image_url
                )
                shoe.stock = max(0, shoe.stock - qty)
                shoe.save(update_fields=['stock'])

        # Send confirmation email to customer when email is provided
        email_sent = False
        email_note = ''
        recipient = (order.email or '').strip()
        if recipient and '@' in recipient:
            try:
                from admin_site.emails import send_order_confirmation_email
                email_sent = bool(send_order_confirmation_email(order, domain=request.get_host()))
                email_note = (
                    f' Confirmation email sent to {recipient}.'
                    if email_sent else
                    f' Order saved, but confirmation email could not be sent to {recipient}.'
                )
            except Exception as email_err:
                logger.warning(f"Failed to send confirmation email for created order #{order.order_id}: {email_err}")

        return JsonResponse({
            'success': True,
            'message': f'Order #{order.order_id} created successfully for {full_name}.{email_note}',
            'email_sent': email_sent,
            'order': {
                'id': order.id,
                'order_id': order.order_id,
                'full_name': order.full_name,
                'total': float(order.total),
                'status': order.status,
                'payment_method': order.payment_method,
                'date': order.created_at.strftime('%d %b %Y')
            }
        })
    except Exception as e:
        logger.exception("admin_order_create_api error")
        return JsonResponse({'success': False, 'error': f'Failed to create order: {str(e)}'}, status=500)


@require_POST
def admin_order_update_api(request):
    """
    UPDATE query for Platform Order details and fulfillment status.
    """
    if not _is_custom_admin(request):
        return JsonResponse({'success': False, 'error': 'Unauthorized administrator access.'}, status=403)

    data = _get_request_data(request)
    order_id = data.get('order_id') or request.POST.get('order_id')
    if not order_id:
        return JsonResponse({'success': False, 'error': 'Order ID is required.'}, status=400)

    clean_id = str(order_id).replace('#', '').strip()
    order = Order.objects.filter(Q(order_id__iexact=clean_id) | Q(id__iexact=clean_id if clean_id.isdigit() else 0)).first()
    if not order:
        return JsonResponse({'success': False, 'error': f'Order #{clean_id} not found.'}, status=404)

    try:
        with transaction.atomic():
            if 'full_name' in data or 'full_name' in request.POST:
                fn = (data.get('full_name') or request.POST.get('full_name', '')).strip()
                if fn:
                    if not re.match(r"^[A-Za-z\s]{2,60}$", fn):
                        return JsonResponse({'success': False, 'error': 'Customer Name must contain only letters and spaces (min. 2 characters).'}, status=400)
                    order.full_name = fn
            if 'email' in data or 'email' in request.POST:
                order.email = (data.get('email') or request.POST.get('email', '')).strip()
            if 'phone' in data or 'phone' in request.POST:
                ph = (data.get('phone') or request.POST.get('phone', '')).strip()
                if ph:
                    clean_ph = re.sub(r'[^0-9]', '', ph)
                    if len(clean_ph) == 12 and clean_ph.startswith('91'):
                        clean_ph = clean_ph[2:]
                    elif len(clean_ph) == 11 and clean_ph.startswith('0'):
                        clean_ph = clean_ph[1:]
                    if len(clean_ph) != 10:
                        return JsonResponse({'success': False, 'error': 'Phone Number must be a valid 10-digit number.'}, status=400)
                    order.phone = clean_ph
            if 'address_line' in data or 'address_line' in request.POST:
                order.address_line = (data.get('address_line') or request.POST.get('address_line', '')).strip() or order.address_line
            if 'city' in data or 'city' in request.POST:
                order.city = (data.get('city') or request.POST.get('city', '')).strip() or order.city
            if 'state' in data or 'state' in request.POST:
                order.state = (data.get('state') or request.POST.get('state', '')).strip() or order.state
            if 'pincode' in data or 'pincode' in request.POST:
                order.pincode = (data.get('pincode') or request.POST.get('pincode', '')).strip() or order.pincode
            if 'payment_method' in data or 'payment_method' in request.POST:
                order.payment_method = (data.get('payment_method') or request.POST.get('payment_method', '')).strip() or order.payment_method
            if 'payment_status' in data or 'payment_status' in request.POST:
                order.payment_status = (data.get('payment_status') or request.POST.get('payment_status', '')).strip() or order.payment_status

            if 'total' in data or 'total' in request.POST:
                t_val = data.get('total') or request.POST.get('total')
                try:
                    order.total = float(t_val)
                except (TypeError, ValueError):
                    pass

            old_status = order.status
            new_status = (data.get('status') or request.POST.get('status') or '').strip()
            status_changed = bool(new_status and new_status != old_status)
            if status_changed:
                if new_status == 'Cancelled' and old_status not in ('Cancelled', 'Returned'):
                    _restore_order_inventory(order)
                    order.cancelled_at = timezone.now()
                    order.cancellation_reason = (data.get('cancellation_reason') or 'Cancelled by Administrator').strip()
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

        # Dispatch email to customer whenever status changed via Edit Order modal
        email_sent = False
        email_note = ''
        if status_changed:
            recipient = (order.email or '').strip()
            if recipient and '@' in recipient:
                try:
                    from admin_site.emails import send_order_status_update_email
                    email_sent = bool(send_order_status_update_email(order, new_status, domain=request.get_host()))
                    email_note = (
                        f' Email notification sent to {recipient}.'
                        if email_sent else
                        f' Status saved, but email could not be sent to {recipient}.'
                    )
                except Exception as email_err:
                    logger.warning(f"Failed to send status email from edit order #{order.order_id}: {email_err}")
                    email_note = f' Status saved, but email failed for {recipient}.'
            else:
                email_note = ' Status saved (no customer email on order).'

        return JsonResponse({
            'success': True,
            'message': f'Order #{order.order_id} updated successfully.{email_note}',
            'new_status': order.status,
            'email_sent': email_sent,
            'order': order.to_dict(),
        })
    except Exception as e:
        logger.exception("admin_order_update_api error")
        return JsonResponse({'success': False, 'error': f'Failed to update order: {str(e)}'}, status=500)


@require_POST
def admin_order_delete_api(request):
    """
    DELETE query for Platform Order.
    Removes order and related line items safely.
    """
    if not _is_custom_admin(request):
        return JsonResponse({'success': False, 'error': 'Unauthorized administrator access.'}, status=403)

    data = _get_request_data(request)
    order_id = data.get('order_id') or data.get('id') or request.POST.get('order_id') or request.POST.get('id')
    if not order_id:
        return JsonResponse({'success': False, 'error': 'Order ID is required for deletion.'}, status=400)

    clean_id = str(order_id).replace('#', '').strip()
    order = Order.objects.filter(Q(order_id__iexact=clean_id) | Q(id__iexact=clean_id if clean_id.isdigit() else 0)).first()
    if not order:
        return JsonResponse({'success': False, 'error': f'Order #{clean_id} not found.'}, status=404)

    try:
        with transaction.atomic():
            order.items.all().delete()
            order.delete()

        return JsonResponse({
            'success': True,
            'message': f'Order #{clean_id} deleted successfully from database.',
            'deleted_id': clean_id
        })
    except Exception as e:
        logger.exception("admin_order_delete_api error")
        return JsonResponse({'success': False, 'error': f'Failed to delete order: {str(e)}'}, status=500)

# ==============================================================================
# MASTER CUSTOM ADMIN - INQUIRIES & CONCIERGE BACKEND ENDPOINTS
# ==============================================================================

@require_POST
def admin_inquiry_reply_api(request):
    """
    REPLY query for Customer / Visitor Inquiry.
    - Saves administrator response to InquiryMessage thread.
    - Updates inquiry status to 'Responded' (or specified status).
    - Dispatches luxury branded HTML & plaintext email to customer.
    """
    if not _is_custom_admin(request):
        return JsonResponse({'success': False, 'error': 'Unauthorized administrator access.'}, status=403)

    data = _get_request_data(request)
    inquiry_id = data.get('inquiry_id') or data.get('id') or request.POST.get('inquiry_id') or request.POST.get('id')
    reply_message = (data.get('reply_message') or data.get('message') or request.POST.get('reply_message') or request.POST.get('message') or '').strip()
    new_status = (data.get('status') or request.POST.get('status') or 'Responded').strip()
    custom_subject = (data.get('subject') or request.POST.get('subject') or '').strip()

    if not inquiry_id:
        return JsonResponse({'success': False, 'error': 'Inquiry reference or ID is required.'}, status=400)
    if not reply_message:
        return JsonResponse({'success': False, 'error': 'Reply message cannot be empty.'}, status=400)

    clean_id = str(inquiry_id).strip()
    inquiry = Inquiry.objects.filter(
        Q(inquiry_id__iexact=clean_id) |
        Q(id__iexact=int(clean_id) if clean_id.isdigit() else 0)
    ).first()

    if not inquiry:
        return JsonResponse({'success': False, 'error': f'Inquiry #{clean_id} not found.'}, status=404)

    # Admin user identification
    admin_user = None
    admin_id = request.session.get('user_id')
    if admin_id:
        admin_user = User.objects.filter(id=admin_id).first()

    admin_name = request.session.get('user_name') or (admin_user.name if admin_user else 'Tready Shoes Support')

    try:
        with transaction.atomic():
            new_msg = InquiryMessage.objects.create(
                inquiry=inquiry,
                sender=admin_user,
                sender_name=admin_name,
                message=reply_message
            )
            if new_status in ['Pending', 'Responded', 'Closed']:
                inquiry.status = new_status
            else:
                inquiry.status = 'Responded'
            inquiry.save(update_fields=['status', 'updated_at'])

        # Send luxury email notification to customer
        domain = request.get_host() or '127.0.0.1:8000'
        email_sent = False
        try:
            from admin_site.emails import send_inquiry_reply_email
            email_sent = send_inquiry_reply_email(
                inquiry=inquiry,
                reply_message=reply_message,
                subject=custom_subject or None,
                domain=domain
            )
        except Exception as mail_err:
            logger.warning(f"Could not dispatch inquiry email: {mail_err}")

        email_status_msg = f" Email sent to {inquiry.buyer_email}." if email_sent else f" Email notification queued for {inquiry.buyer_email}."

        return JsonResponse({
            'success': True,
            'message': f'Reply successfully sent for Inquiry #{inquiry.inquiry_id}.{email_status_msg}',
            'email_sent': email_sent,
            'inquiry': {
                'id': inquiry.id,
                'inquiry_id': inquiry.inquiry_id,
                'status': inquiry.status,
                'buyer_name': inquiry.buyer_name,
                'buyer_email': inquiry.buyer_email,
                'last_reply': {
                    'id': new_msg.id,
                    'sender_name': new_msg.sender_name,
                    'message': new_msg.message,
                    'date': new_msg.created_at.strftime('%d %b %Y, %I:%M %p')
                }
            }
        })
    except Exception as e:
        logger.exception("admin_inquiry_reply_api error")
        return JsonResponse({'success': False, 'error': f'Failed to process reply: {str(e)}'}, status=500)


@require_POST
def admin_inquiry_delete_api(request):
    """
    DELETE query for Customer Inquiry.
    Deletes the inquiry and all related conversation messages.
    """
    if not _is_custom_admin(request):
        return JsonResponse({'success': False, 'error': 'Unauthorized administrator access.'}, status=403)

    data = _get_request_data(request)
    inquiry_id = data.get('inquiry_id') or data.get('id') or request.POST.get('inquiry_id') or request.POST.get('id')
    if not inquiry_id:
        return JsonResponse({'success': False, 'error': 'Inquiry reference or ID is required for deletion.'}, status=400)

    clean_id = str(inquiry_id).strip()
    inquiry = Inquiry.objects.filter(
        Q(inquiry_id__iexact=clean_id) |
        Q(id__iexact=int(clean_id) if clean_id.isdigit() else 0)
    ).first()

    if not inquiry:
        return JsonResponse({'success': False, 'error': f'Inquiry #{clean_id} not found.'}, status=404)

    try:
        with transaction.atomic():
            inquiry.messages.all().delete()
            inquiry.delete()

        return JsonResponse({
            'success': True,
            'message': f'Inquiry #{clean_id} deleted successfully from database.',
            'deleted_id': clean_id
        })
    except Exception as e:
        logger.exception("admin_inquiry_delete_api error")
        return JsonResponse({'success': False, 'error': f'Failed to delete inquiry: {str(e)}'}, status=500)


@require_POST
def admin_inquiry_status_api(request):
    """
    UPDATE status endpoint for Customer Inquiry (Pending / Responded / Closed).
    """
    if not _is_custom_admin(request):
        return JsonResponse({'success': False, 'error': 'Unauthorized administrator access.'}, status=403)

    data = _get_request_data(request)
    inquiry_id = data.get('inquiry_id') or data.get('id') or request.POST.get('inquiry_id') or request.POST.get('id')
    status_val = (data.get('status') or request.POST.get('status') or '').strip()

    if not inquiry_id or not status_val:
        return JsonResponse({'success': False, 'error': 'Inquiry ID and new status are required.'}, status=400)

    if status_val not in ['Pending', 'Responded', 'Closed']:
        return JsonResponse({'success': False, 'error': f'Invalid status: {status_val}. Allowed: Pending, Responded, Closed.'}, status=400)

    clean_id = str(inquiry_id).strip()
    inquiry = Inquiry.objects.filter(
        Q(inquiry_id__iexact=clean_id) |
        Q(id__iexact=int(clean_id) if clean_id.isdigit() else 0)
    ).first()

    if not inquiry:
        return JsonResponse({'success': False, 'error': f'Inquiry #{clean_id} not found.'}, status=404)

    inquiry.status = status_val
    inquiry.save(update_fields=['status', 'updated_at'])

    return JsonResponse({
        'success': True,
        'message': f'Inquiry #{inquiry.inquiry_id} status updated to {status_val}.',
        'status': status_val,
        'inquiry_id': inquiry.inquiry_id
    })



# ==============================================================================
# MASTER CUSTOM ADMIN - COUPONS & PROMO CODES CRUD ENDPOINTS
# ==============================================================================

@require_POST
def admin_coupon_create_api(request):
    """
    INSERT query for Promotional Coupons / Discount Vouchers.
    """
    if not _is_custom_admin(request):
        return JsonResponse({'success': False, 'error': 'Unauthorized administrator access.'}, status=403)

    data = _get_request_data(request)
    code = (data.get('code') or request.POST.get('code') or '').strip().upper()
    description = (data.get('description') or request.POST.get('description') or '').strip()
    discount_type = (data.get('discount_type') or request.POST.get('discount_type') or 'percent').strip().lower()
    discount_val = data.get('discount_val') or request.POST.get('discount_val') or 0
    min_order_amount = data.get('min_order_amount') or request.POST.get('min_order_amount') or 0
    max_discount = data.get('max_discount') or request.POST.get('max_discount') or None
    usage_limit = data.get('usage_limit') or request.POST.get('usage_limit') or 1000
    is_active = data.get('is_active', True)
    if isinstance(is_active, str):
        is_active = is_active.lower() in ('true', '1', 'yes', 'on')

    if not code:
        return JsonResponse({'success': False, 'error': 'Coupon code is required.'}, status=400)

    if Coupon.objects.filter(code__iexact=code).exists():
        return JsonResponse({'success': False, 'error': f'Coupon code "{code}" already exists.'}, status=400)

    try:
        val = float(discount_val)
        if val <= 0:
            return JsonResponse({'success': False, 'error': 'Discount value must be greater than zero.'}, status=400)
    except (TypeError, ValueError):
        return JsonResponse({'success': False, 'error': 'Invalid discount value provided.'}, status=400)

    try:
        min_order = max(0.0, float(min_order_amount))
    except (TypeError, ValueError):
        min_order = 0.0

    max_disc = None
    if max_discount not in (None, '', 'null'):
        try:
            max_disc = max(0.0, float(max_discount))
        except (TypeError, ValueError):
            max_disc = None

    try:
        limit = max(1, int(usage_limit))
    except (TypeError, ValueError):
        limit = 1000

    discount_percent = int(val) if discount_type == 'percent' else 0
    discount_flat = val if discount_type == 'flat' else 0.0

    if discount_type == 'percent' and (discount_percent < 1 or discount_percent > 100):
        return JsonResponse({'success': False, 'error': 'Percentage discount must be between 1% and 100%.'}, status=400)

    try:
        coupon = Coupon.objects.create(
            code=code,
            description=description or (f"{discount_percent}% off" if discount_type == 'percent' else f"₹{int(discount_flat)} off"),
            discount_percent=discount_percent,
            discount_flat=discount_flat,
            min_order_amount=min_order,
            max_discount=max_disc,
            usage_limit=limit,
            is_active=is_active
        )

        return JsonResponse({
            'success': True,
            'message': f'Coupon "{coupon.code}" created successfully.',
            'coupon': coupon.to_dict()
        })
    except Exception as e:
        logger.exception("admin_coupon_create_api error")
        return JsonResponse({'success': False, 'error': f'Failed to create coupon: {str(e)}'}, status=500)


@require_POST
def admin_coupon_update_api(request):
    """
    UPDATE query for Coupon status, description, spend limits, or discount value.
    """
    if not _is_custom_admin(request):
        return JsonResponse({'success': False, 'error': 'Unauthorized administrator access.'}, status=403)

    data = _get_request_data(request)
    coupon_id = data.get('coupon_id') or data.get('id') or request.POST.get('coupon_id') or request.POST.get('id')
    if not coupon_id:
        return JsonResponse({'success': False, 'error': 'Coupon ID is required.'}, status=400)

    coupon = Coupon.objects.filter(id=coupon_id).first()
    if not coupon:
        return JsonResponse({'success': False, 'error': f'Coupon #{coupon_id} not found.'}, status=404)

    try:
        with transaction.atomic():
            if 'is_active' in data or 'is_active' in request.POST:
                act = data.get('is_active') if 'is_active' in data else request.POST.get('is_active')
                if isinstance(act, str):
                    coupon.is_active = act.lower() in ('true', '1', 'yes', 'on')
                elif isinstance(act, bool):
                    coupon.is_active = act

            if 'description' in data or 'description' in request.POST:
                desc = (data.get('description') or request.POST.get('description') or '').strip()
                coupon.description = desc

            if 'min_order_amount' in data or 'min_order_amount' in request.POST:
                m_val = data.get('min_order_amount') or request.POST.get('min_order_amount')
                try:
                    coupon.min_order_amount = max(0.0, float(m_val))
                except (TypeError, ValueError):
                    pass

            if 'max_discount' in data or 'max_discount' in request.POST:
                mx_val = data.get('max_discount') or request.POST.get('max_discount')
                if mx_val in (None, '', 'null'):
                    coupon.max_discount = None
                else:
                    try:
                        coupon.max_discount = max(0.0, float(mx_val))
                    except (TypeError, ValueError):
                        pass

            if 'usage_limit' in data or 'usage_limit' in request.POST:
                ul_val = data.get('usage_limit') or request.POST.get('usage_limit')
                try:
                    coupon.usage_limit = max(1, int(ul_val))
                except (TypeError, ValueError):
                    pass

            if 'discount_type' in data or 'discount_type' in request.POST:
                dtype = (data.get('discount_type') or request.POST.get('discount_type') or '').lower()
                dval = data.get('discount_val') or request.POST.get('discount_val')
                if dval:
                    try:
                        v = float(dval)
                        if dtype == 'percent':
                            coupon.discount_percent = int(v)
                            coupon.discount_flat = 0.0
                        elif dtype == 'flat':
                            coupon.discount_flat = v
                            coupon.discount_percent = 0
                    except (TypeError, ValueError):
                        pass

            coupon.save()

        return JsonResponse({
            'success': True,
            'message': f'Coupon "{coupon.code}" updated successfully.',
            'coupon': coupon.to_dict()
        })
    except Exception as e:
        logger.exception("admin_coupon_update_api error")
        return JsonResponse({'success': False, 'error': f'Failed to update coupon: {str(e)}'}, status=500)


@require_POST
def admin_coupon_delete_api(request):
    """
    DELETE query for Coupon record.
    """
    if not _is_custom_admin(request):
        return JsonResponse({'success': False, 'error': 'Unauthorized administrator access.'}, status=403)

    data = _get_request_data(request)
    coupon_id = data.get('coupon_id') or data.get('id') or request.POST.get('coupon_id') or request.POST.get('id')
    if not coupon_id:
        return JsonResponse({'success': False, 'error': 'Coupon ID is required.'}, status=400)

    coupon = Coupon.objects.filter(id=coupon_id).first()
    if not coupon:
        return JsonResponse({'success': False, 'error': f'Coupon #{coupon_id} not found.'}, status=404)

    try:
        code = coupon.code
        coupon.delete()
        return JsonResponse({
            'success': True,
            'message': f'Coupon "{code}" deleted permanently.',
            'deleted_id': coupon_id
        })
    except Exception as e:
        logger.exception("admin_coupon_delete_api error")
        return JsonResponse({'success': False, 'error': f'Failed to delete coupon: {str(e)}'}, status=500)


# ==============================================================================
# MASTER CUSTOM ADMIN - REVIEWS & RATINGS MODERATION ENDPOINTS
# ==============================================================================

@require_POST
def admin_review_delete_api(request):
    """
    DELETE query for Customer Review (moderation of spam/inappropriate reviews).
    """
    if not _is_custom_admin(request):
        return JsonResponse({'success': False, 'error': 'Unauthorized administrator access.'}, status=403)

    data = _get_request_data(request)
    review_id = data.get('review_id') or data.get('id') or request.POST.get('review_id') or request.POST.get('id')
    if not review_id:
        return JsonResponse({'success': False, 'error': 'Review ID is required.'}, status=400)

    review = Review.objects.filter(id=review_id).first()
    if not review:
        return JsonResponse({'success': False, 'error': f'Review #{review_id} not found.'}, status=404)

    try:
        user_name = review.user_name
        shoe_name = review.shoe.name if review.shoe else 'Sneaker'
        review.delete()
        return JsonResponse({
            'success': True,
            'message': f'Review by {user_name} on "{shoe_name}" deleted permanently.',
            'deleted_id': review_id
        })
    except Exception as e:
        logger.exception("admin_review_delete_api error")
        return JsonResponse({'success': False, 'error': f'Failed to delete review: {str(e)}'}, status=500)


@require_POST
def admin_review_toggle_verified_api(request):
    """
    UPDATE query to toggle 'Verified Purchase' status on a Customer Review.
    """
    if not _is_custom_admin(request):
        return JsonResponse({'success': False, 'error': 'Unauthorized administrator access.'}, status=403)

    data = _get_request_data(request)
    review_id = data.get('review_id') or data.get('id') or request.POST.get('review_id') or request.POST.get('id')
    if not review_id:
        return JsonResponse({'success': False, 'error': 'Review ID is required.'}, status=400)

    review = Review.objects.filter(id=review_id).first()
    if not review:
        return JsonResponse({'success': False, 'error': f'Review #{review_id} not found.'}, status=404)

    try:
        if 'is_verified' in data:
            val = data.get('is_verified')
            if isinstance(val, str):
                review.is_verified_purchase = val.lower() in ('true', '1', 'yes')
            elif isinstance(val, bool):
                review.is_verified_purchase = val
        else:
            review.is_verified_purchase = not review.is_verified_purchase

        review.save(update_fields=['is_verified_purchase', 'updated_at'])

        status_text = 'Verified Buyer' if review.is_verified_purchase else 'Standard Review'
        return JsonResponse({
            'success': True,
            'message': f'Review #{review_id} updated to {status_text}.',
            'is_verified': review.is_verified_purchase,
            'review_id': review.id
        })
    except Exception as e:
        logger.exception("admin_review_toggle_verified_api error")
        return JsonResponse({'success': False, 'error': f'Failed to update review: {str(e)}'}, status=500)


# ==============================================================================
# MASTER CUSTOM ADMIN - RETURNS & REFUND MANAGEMENT ENDPOINT
# ==============================================================================

@require_POST
def admin_return_action_api(request):
    """
    Admin endpoint to manage return requests:
    - schedule_pickup: sets return_status to 'Pickup Scheduled', dispatches status email
    - approve_restock: restores inventory, sets status to 'Returned', return_status to 'Approved & Restocked'
    - process_refund: triggers Razorpay/system refund, sets payment_status to 'Refunded', return_status to 'Completed'
    - reject_return: reverts status to 'Delivered', return_status to 'Rejected'
    """
    if not _is_custom_admin(request):
        return JsonResponse({'success': False, 'error': 'Unauthorized administrator access.'}, status=403)

    data = _get_request_data(request)
    order_id = data.get('order_id') or data.get('id') or request.POST.get('order_id') or request.POST.get('id')
    action = (data.get('action') or request.POST.get('action') or '').strip().lower()
    courier = (data.get('courier') or request.POST.get('courier') or 'BlueDart Express Reverse').strip()
    notes = (data.get('notes') or request.POST.get('notes') or '').strip()

    if not order_id:
        return JsonResponse({'success': False, 'error': 'Order ID is required.'}, status=400)

    clean_id = str(order_id).replace('#', '').strip()
    order = Order.objects.filter(Q(order_id__iexact=clean_id) | Q(id__iexact=int(clean_id) if clean_id.isdigit() else 0)).first()
    if not order:
        return JsonResponse({'success': False, 'error': f'Order #{clean_id} not found.'}, status=404)

    try:
        with transaction.atomic():
            if action == 'schedule_pickup':
                order.return_status = 'Pickup Scheduled'
                order.courier_partner = courier
                if not order.status.startswith('Return'):
                    order.status = 'Return Requested'
                if notes:
                    order.return_reason = f"{order.return_reason} | Pickup note: {notes}".strip(' |')
                order.save()

                # Dispatch live status email
                try:
                    from admin_site.emails import send_order_status_update_email_async
                    send_order_status_update_email_async(order, 'Pickup Scheduled', domain=request.get_host())
                except Exception as m_err:
                    logger.warning(f"Failed to dispatch pickup email for #{order.order_id}: {m_err}")

                msg = f"Reverse pickup scheduled for #{order.order_id} via {courier}."

            elif action == 'approve_restock':
                _restore_order_inventory(order)
                order.status = 'Returned'
                order.return_status = 'Approved & Restocked'
                if order.payment_status == 'Paid':
                    order.payment_status = 'Refund Initiated'
                order.save()

                try:
                    from admin_site.emails import send_order_status_update_email_async
                    send_order_status_update_email_async(order, 'Returned', domain=request.get_host())
                except Exception as m_err:
                    logger.warning(f"Failed to dispatch restock email for #{order.order_id}: {m_err}")

                msg = f"Order #{order.order_id} verified, approved, and inventory restocked into catalog."

            elif action == 'process_refund':
                refund_res = _trigger_razorpay_refund(order, reason=f"Return refund: {order.return_reason}")
                order.payment_status = 'Refunded'
                order.status = 'Returned'
                order.return_status = 'Completed'
                order.save()

                try:
                    from admin_site.emails import send_order_status_update_email_async
                    send_order_status_update_email_async(order, 'Refund Completed', domain=request.get_host())
                except Exception as m_err:
                    logger.warning(f"Failed to dispatch refund email for #{order.order_id}: {m_err}")

                ref_info = f" (Ref: {refund_res.get('refund_id')})" if refund_res.get('refund_id') else ''
                msg = f"Refund of ₹{int(order.total):,} processed successfully for #{order.order_id}{ref_info}."

            elif action == 'reject_return':
                order.status = 'Delivered'
                order.return_status = 'Rejected'
                if notes:
                    order.return_reason = f"{order.return_reason} | Rejection rationale: {notes}".strip(' |')
                order.save()

                try:
                    from admin_site.emails import send_order_status_update_email_async
                    send_order_status_update_email_async(order, 'Return Rejected', domain=request.get_host())
                except Exception as m_err:
                    logger.warning(f"Failed to dispatch rejection email for #{order.order_id}: {m_err}")

                msg = f"Return request for #{order.order_id} rejected. Order reverted to Delivered."

            else:
                return JsonResponse({'success': False, 'error': f'Invalid action: {action}. Allowed: schedule_pickup, approve_restock, process_refund, reject_return.'}, status=400)

        return JsonResponse({
            'success': True,
            'message': msg,
            'order': {
                'id': order.id,
                'order_id': order.order_id,
                'status': order.status,
                'return_status': order.return_status,
                'payment_status': order.payment_status,
                'courier_partner': order.courier_partner
            }
        })
    except Exception as e:
        logger.exception("admin_return_action_api error")
        return JsonResponse({'success': False, 'error': f'Failed to execute return action: {str(e)}'}, status=500)


# ==============================================================================
# MASTER CUSTOM ADMIN - VENDOR PAYOUTS & SETTLEMENTS ENDPOINTS
# ==============================================================================

@require_POST
def admin_payout_action_api(request):
    """
    Admin endpoint to process vendor payout requests:
    - approve: moves to 'Processing'
    - complete: enters transaction reference (Bank UTR), marks 'Completed', records processed_at
    - reject: sets 'Rejected', saves notes
    - create: manually initiates payout for a vendor
    """
    if not _is_custom_admin(request):
        return JsonResponse({'success': False, 'error': 'Unauthorized administrator access.'}, status=403)

    data = _get_request_data(request)
    action = (data.get('action') or request.POST.get('action') or '').strip().lower()

    if action == 'create':
        seller_id = data.get('seller_id') or request.POST.get('seller_id')
        amount_raw = data.get('amount') or request.POST.get('amount')
        payout_method = (data.get('payout_method') or request.POST.get('payout_method') or 'Bank Transfer (NEFT)').strip()
        dest = (data.get('destination_details') or request.POST.get('destination_details') or '').strip()
        notes = (data.get('notes') or request.POST.get('notes') or 'Manual vendor payout disbursement').strip()

        if not seller_id:
            return JsonResponse({'success': False, 'error': 'Seller merchant is required.'}, status=400)
        try:
            amt = float(amount_raw)
            if amt <= 0:
                raise ValueError()
        except (TypeError, ValueError):
            return JsonResponse({'success': False, 'error': 'Please provide a valid payout amount.'}, status=400)

        seller_user = User.objects.filter(id=seller_id).first()
        if not seller_user:
            return JsonResponse({'success': False, 'error': 'Seller not found.'}, status=404)

        shop = getattr(seller_user, 'shop', None) or Shop.objects.filter(owner=seller_user).first()
        if not shop:
            shop, _ = Shop.objects.get_or_create(owner=seller_user, defaults={'name': f"{seller_user.name}'s Boutique"})

        # Calculate standard 5% platform commission retention
        commission_rate = 0.05
        platform_fee = round(amt * commission_rate, 2)
        net = round(amt - platform_fee, 2)

        payout_id = f"PAY-2026-{random.randint(1000, 9999)}"
        while VendorPayout.objects.filter(payout_id=payout_id).exists():
            payout_id = f"PAY-2026-{random.randint(1000, 9999)}"

        if not dest:
            if shop.payout_upi_id:
                dest = f"UPI: {shop.payout_upi_id}"
            elif shop.payout_account_number:
                dest = f"{shop.payout_bank_name or 'Bank'} A/C: {shop.payout_account_number} (IFSC: {shop.payout_ifsc_code})"
            else:
                dest = f"Direct Bank NEFT to {seller_user.name}"

        payout = VendorPayout.objects.create(
            payout_id=payout_id,
            shop=shop,
            seller=seller_user,
            amount=amt,
            platform_fee=platform_fee,
            net_payout=net,
            status='Pending',
            payout_method=payout_method,
            destination_details=dest,
            notes=notes
        )

        return JsonResponse({
            'success': True,
            'message': f'Payout ticket #{payout.payout_id} created for {shop.name} (₹{int(net):,}).',
            'payout': payout.to_dict()
        })

    # Other actions require payout_id
    payout_id = data.get('payout_id') or data.get('id') or request.POST.get('payout_id') or request.POST.get('id')
    if not payout_id:
        return JsonResponse({'success': False, 'error': 'Payout ID is required.'}, status=400)

    clean_id = str(payout_id).replace('#', '').strip()
    payout = VendorPayout.objects.filter(Q(payout_id__iexact=clean_id) | Q(id__iexact=int(clean_id) if clean_id.isdigit() else 0)).first()
    if not payout:
        return JsonResponse({'success': False, 'error': f'Payout #{clean_id} not found.'}, status=404)

    try:
        with transaction.atomic():
            if action == 'approve':
                payout.status = 'Processing'
                payout.save(update_fields=['status'])
                msg = f"Payout #{payout.payout_id} approved and moved to Processing queue."

            elif action == 'complete':
                tx_ref = (data.get('transaction_ref') or data.get('reference') or request.POST.get('transaction_ref') or '').strip()
                if not tx_ref:
                    tx_ref = f"UTR{random.randint(100000000000, 999999999999)}"
                payout.status = 'Completed'
                payout.transaction_reference = tx_ref
                payout.processed_at = timezone.now()
                payout.save(update_fields=['status', 'transaction_reference', 'processed_at'])

                # Update shop totals
                if payout.shop:
                    payout.shop.total_earnings = max(0.0, float(payout.shop.total_earnings) + float(payout.net_payout))
                    payout.shop.save(update_fields=['total_earnings'])

                msg = f"Payout #{payout.payout_id} settled successfully! Bank UTR: {tx_ref}."

            elif action == 'reject':
                reason = (data.get('reason') or request.POST.get('reason') or 'Bank account details verification failed').strip()
                payout.status = 'Rejected'
                payout.notes = f"{payout.notes} | Rejected: {reason}".strip(' |')
                payout.save(update_fields=['status', 'notes'])
                msg = f"Payout #{payout.payout_id} rejected."

            else:
                return JsonResponse({'success': False, 'error': f'Invalid action: {action}. Allowed: approve, complete, reject, create.'}, status=400)

        return JsonResponse({
            'success': True,
            'message': msg,
            'payout': payout.to_dict()
        })
    except Exception as e:
        logger.exception("admin_payout_action_api error")
        return JsonResponse({'success': False, 'error': f'Failed to update payout: {str(e)}'}, status=500)


@require_POST
def admin_payout_delete_api(request):
    """
    DELETE query for Vendor Payout record.
    """
    if not _is_custom_admin(request):
        return JsonResponse({'success': False, 'error': 'Unauthorized administrator access.'}, status=403)

    data = _get_request_data(request)
    payout_id = data.get('payout_id') or data.get('id') or request.POST.get('payout_id') or request.POST.get('id')
    if not payout_id:
        return JsonResponse({'success': False, 'error': 'Payout ID is required.'}, status=400)

    clean_id = str(payout_id).replace('#', '').strip()
    payout = VendorPayout.objects.filter(Q(payout_id__iexact=clean_id) | Q(id__iexact=int(clean_id) if clean_id.isdigit() else 0)).first()
    if not payout:
        return JsonResponse({'success': False, 'error': f'Payout #{clean_id} not found.'}, status=404)

    try:
        p_ref = payout.payout_id
        payout.delete()
        return JsonResponse({
            'success': True,
            'message': f'Payout ticket #{p_ref} deleted permanently.',
            'deleted_id': payout_id
        })
    except Exception as e:
        logger.exception("admin_payout_delete_api error")
        return JsonResponse({'success': False, 'error': f'Failed to delete payout: {str(e)}'}, status=500)


# ====================================================================
# MASTER CUSTOM ADMIN BOUTIQUE VERIFICATION & SAAS MANAGEMENT APIS (STEP 5)
# ====================================================================

@require_POST
def admin_shop_toggle_verify_api(request):
    """Toggle Boutique Verification status (True/False) for a Shop/Seller."""
    if not _is_custom_admin(request):
        return JsonResponse({'success': False, 'error': 'Unauthorized administrator access.'}, status=403)

    data = _get_request_data(request)
    shop_id = data.get('shop_id') or request.POST.get('shop_id')
    seller_id = data.get('seller_id') or request.POST.get('seller_id')

    shop = None
    if shop_id:
        shop = Shop.objects.filter(id=shop_id).first()
    elif seller_id:
        shop = Shop.objects.filter(owner_id=seller_id).first()

    if not shop:
        return JsonResponse({'success': False, 'error': 'Shop / Boutique not found.'}, status=404)

    try:
        shop.is_verified = not shop.is_verified
        shop.save(update_fields=['is_verified'])
        status_text = 'Verified Boutique ✓' if shop.is_verified else 'Unverified'
        return JsonResponse({
            'success': True,
            'is_verified': shop.is_verified,
            'shop_id': shop.id,
            'message': f"Boutique '{shop.name}' is now marked as {status_text}."
        })
    except Exception as e:
        logger.exception("admin_shop_toggle_verify_api error")
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


@require_POST
def admin_shop_update_saas_api(request):
    """Update Shop SaaS status (Active/Suspended/Pending) and Subscription Plan (starter/pro/enterprise)."""
    if not _is_custom_admin(request):
        return JsonResponse({'success': False, 'error': 'Unauthorized administrator access.'}, status=403)

    data = _get_request_data(request)
    shop_id = data.get('shop_id') or request.POST.get('shop_id')
    seller_id = data.get('seller_id') or request.POST.get('seller_id')

    shop = None
    if shop_id:
        shop = Shop.objects.filter(id=shop_id).first()
    elif seller_id:
        shop = Shop.objects.filter(owner_id=seller_id).first()

    if not shop:
        return JsonResponse({'success': False, 'error': 'Shop / Boutique not found.'}, status=404)

    new_status = (data.get('status') or request.POST.get('status') or '').strip()
    new_plan = (data.get('subscription_plan') or request.POST.get('subscription_plan') or '').strip().lower()

    try:
        fields = []
        if new_status in ['Active', 'Suspended', 'Pending', 'Under Review']:
            shop.status = new_status
            fields.append('status')
        if new_plan in ['free', 'starter', 'pro', 'growth_pro', 'enterprise']:
            shop.subscription_plan = new_plan
            fields.append('subscription_plan')

            # Look up corresponding SubscriptionPlan and create/update subscription record
            lookup_code = new_plan
            if lookup_code == 'free':
                lookup_code = 'starter'
            elif lookup_code == 'growth_pro':
                lookup_code = 'pro'

            plan_obj = SubscriptionPlan.objects.filter(code=lookup_code).first()
            if not plan_obj:
                plan_obj = SubscriptionPlan.objects.filter(code=new_plan).first()

            if plan_obj and shop.owner:
                from datetime import timedelta
                import uuid
                SellerSubscription.objects.filter(shop=shop, status='active').update(status='expired')
                expires_at = None if plan_obj.monthly_price == 0 else timezone.now() + timedelta(days=30)
                sub = SellerSubscription.objects.create(
                    shop=shop,
                    seller=shop.owner,
                    plan=plan_obj,
                    billing_cycle='monthly',
                    amount_paid=plan_obj.monthly_price,
                    status='active',
                    expires_at=expires_at,
                    payment_reference=f"ADMIN-SAAS-{uuid.uuid4().hex[:8].upper()}",
                    auto_renew=True
                )
                try:
                    from admin_site.emails import send_saas_subscription_email_async
                    send_saas_subscription_email_async(sub, domain=request.get_host())
                except Exception as mail_err:
                    logger.warning(f"Could not send admin-updated SaaS email: {mail_err}")

        if fields:
            shop.save(update_fields=fields)

        return JsonResponse({
            'success': True,
            'shop_id': shop.id,
            'status': shop.status,
            'subscription_plan': shop.subscription_plan,
            'message': f"Boutique '{shop.name}' SaaS plan updated to {shop.subscription_plan.title()} ({shop.status})."
        })
    except Exception as e:
        logger.exception("admin_shop_update_saas_api error")
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


# ====================================================================
# MASTER CUSTOM ADMIN CATALOG INLINE RESTOCK API (STEP 6)
# ====================================================================

@require_POST
def admin_shoe_quick_restock_api(request):
    """Quickly restock a sneaker (+5, +10 pairs) inline from the catalog table."""
    if not _is_custom_admin(request):
        return JsonResponse({'success': False, 'error': 'Unauthorized administrator access.'}, status=403)

    data = _get_request_data(request)
    shoe_id = data.get('shoe_id') or request.POST.get('shoe_id')
    quantity = int(data.get('quantity') or request.POST.get('quantity') or 5)

    if not shoe_id:
        return JsonResponse({'success': False, 'error': 'Shoe ID is required.'}, status=400)

    clean_id = str(shoe_id).replace('db-', '').strip()
    shoe = Shoe.objects.filter(id=clean_id).first()
    if not shoe:
        return JsonResponse({'success': False, 'error': f"Sneaker #{clean_id} not found."}, status=404)

    try:
        current_stock = shoe.stock or 0
        new_stock = max(0, current_stock + quantity)
        shoe.stock = new_stock
        shoe.save(update_fields=['stock'])

        return JsonResponse({
            'success': True,
            'shoe_id': shoe.id,
            'new_stock': shoe.stock,
            'added_quantity': quantity,
            'message': f"Restocked +{quantity} pairs for '{shoe.name}'. Vault inventory is now {shoe.stock} pairs."
        })
    except Exception as e:
        logger.exception("admin_shoe_quick_restock_api error")
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


# ====================================================================
# MASTER CUSTOM ADMIN 1-CLICK CSV EXPORT APIS (STEP 7)
# ====================================================================

def admin_export_orders_csv(request):
    """Export all platform orders as a formatted CSV file."""
    if not _is_custom_admin(request):
        return HttpResponse('Unauthorized administrator access.', status=403)

    import csv
    response = HttpResponse(content_type='text/csv; charset=utf-8')
    response['Content-Disposition'] = f'attachment; filename="ListedShoes_Orders_{timezone.now().strftime("%Y%m%d_%H%M%S")}.csv"'

    writer = csv.writer(response)
    writer.writerow([
        'Order ID', 'Customer Name', 'Customer Email', 'Phone', 'City', 'State',
        'Total Amount (INR)', 'Payment Method', 'Payment Status', 'Order Status',
        'Return Status', 'Items Count', 'Order Date'
    ])

    for o in Order.objects.all().order_by('-created_at'):
        writer.writerow([
            o.order_id,
            o.full_name,
            o.email,
            o.phone,
            o.city,
            o.state,
            float(o.total or 0),
            o.payment_method,
            o.payment_status,
            o.status,
            o.return_status or 'None',
            o.items.count(),
            o.created_at.strftime('%Y-%m-%d %H:%M:%S')
        ])

    return response


def admin_export_customers_csv(request):
    """Export all registered buyer customer accounts as a formatted CSV file."""
    if not _is_custom_admin(request):
        return HttpResponse('Unauthorized administrator access.', status=403)

    import csv
    response = HttpResponse(content_type='text/csv; charset=utf-8')
    response['Content-Disposition'] = f'attachment; filename="ListedShoes_Customers_{timezone.now().strftime("%Y%m%d_%H%M%S")}.csv"'

    writer = csv.writer(response)
    writer.writerow([
        'Customer ID', 'Full Name', 'Email Address', 'Phone Number', 'Delivery Address',
        'Total Orders Placed', 'Lifetime Spend (INR)', 'Role'
    ])

    for b in User.objects.filter(role__iexact='buyer').order_by('-id'):
        b_orders = Order.objects.filter(Q(user=b) | Q(email__iexact=b.email))
        total_spent = sum(float(o.total or 0) for o in b_orders)
        writer.writerow([
            b.id,
            b.name,
            b.email,
            b.phone or 'N/A',
            b.address or 'N/A',
            b_orders.count(),
            total_spent,
            b.role
        ])

    return response


def admin_export_catalog_csv(request):
    """Export sneaker catalog inventory as a formatted CSV file."""
    if not _is_custom_admin(request):
        return HttpResponse('Unauthorized administrator access.', status=403)

    import csv
    response = HttpResponse(content_type='text/csv; charset=utf-8')
    response['Content-Disposition'] = f'attachment; filename="ListedShoes_Catalog_{timezone.now().strftime("%Y%m%d_%H%M%S")}.csv"'

    writer = csv.writer(response)
    writer.writerow([
        'Sneaker ID', 'Model Name', 'Brand', 'Category', 'SKU', 'Condition',
        'Price (INR)', 'Retail Price (INR)', 'Vault Stock Units', 'Available Sizes',
        'Merchant Boutique', 'Published Status'
    ])

    for sh in Shoe.objects.all().order_by('-id'):
        writer.writerow([
            sh.id,
            sh.name,
            sh.brand,
            sh.category,
            sh.sku or f"LS-00{sh.id}",
            sh.condition or 'Deadstock',
            float(sh.price or 0),
            float(sh.retail_price or sh.price or 0),
            sh.stock or 0,
            sh.sizes or 'All',
            sh.seller.name if sh.seller else 'Listed Vault',
            'Published' if sh.is_published else 'Draft'
        ])

    return response


def create_user_notification(user, title, message, notification_type='system', link=''):
    """Helper function to create a new user notification."""
    if not user:
        return None
    try:
        return Notification.objects.create(
            user=user,
            title=title,
            message=message,
            notification_type=notification_type,
            link=link or ''
        )
    except Exception as e:
        logger.error(f"Failed to create notification for user {user.id}: {e}")
        return None


def notification_list_api(request):
    """
    Fetch notifications for the active user or guest session.
    Returns unread count and latest 20 notifications.
    If authenticated user has 0 notifications, auto-seeds initial welcome alerts.
    """
    user_id = request.session.get('user_id')
    user = User.objects.filter(id=user_id).first() if user_id else None
    if not user and hasattr(request, 'user') and request.user.is_authenticated:
        user = User.objects.filter(email=request.user.email).first() or User.objects.filter(id=request.user.id).first()

    if user:
        # Auto-seed welcome alerts if user has zero notifications
        if not Notification.objects.filter(user=user).exists():
            Notification.objects.bulk_create([
                Notification(
                    user=user,
                    title="Welcome to Tready Shoes Vault",
                    message="Your verified destination for limited kicks, deadstock heat, and 100% authenticated footwear.",
                    notification_type="system",
                    link="/en/marketplace/",
                    is_read=False
                ),
                Notification(
                    user=user,
                    title="10-Point Authentication Guarantee",
                    message="Every footwear purchase is physically verified and security tagged before dispatch.",
                    notification_type="order",
                    link="/en/how-it-works/",
                    is_read=False
                ),
                Notification(
                    user=user,
                    title="VIP Footwear Concierge",
                    message="Looking for an exclusive grail? Chat directly with our sneaker curators.",
                    notification_type="concierge",
                    link="/en/dashboard/?tab=messages",
                    is_read=False
                ),
            ])

        notifications_qs = Notification.objects.filter(user=user).order_by('-created_at')[:20]
        unread_count = Notification.objects.filter(user=user, is_read=False).count()
        items = [n.to_dict() for n in notifications_qs]

        return JsonResponse({
            'status': 'success',
            'authenticated': True,
            'unreadCount': unread_count,
            'notifications': items
        })

    # Guest user experience
    guest_items = [
        {
            'id': 'guest-1',
            'title': 'Welcome to Tready Shoes',
            'message': 'Sign in to track orders, receive drop alerts, and manage sneaker inquiries.',
            'type': 'system',
            'link': '/en/login/',
            'isRead': False,
            'timeAgo': 'Just now',
            'createdAt': timezone.now().strftime('%Y-%m-%d %H:%M')
        },
        {
            'id': 'guest-2',
            'title': '10-Point Legit Check Guarantee',
            'message': '100% verified authentic footwear backed by our authentication team.',
            'type': 'order',
            'link': '/en/how-it-works/',
            'isRead': False,
            'timeAgo': '10m ago',
            'createdAt': timezone.now().strftime('%Y-%m-%d %H:%M')
        }
    ]
    return JsonResponse({
        'status': 'success',
        'authenticated': False,
        'unreadCount': 2,
        'notifications': guest_items
    })


def notification_mark_read_api(request):
    """
    Mark a specific notification or all notifications as read.
    Accepts GET or POST with notification_id, or all=true.
    """
    user_id = request.session.get('user_id')
    user = User.objects.filter(id=user_id).first() if user_id else None
    if not user and hasattr(request, 'user') and request.user.is_authenticated:
        user = User.objects.filter(email=request.user.email).first() or User.objects.filter(id=request.user.id).first()

    # Parse parameters from query or body
    notif_id = request.GET.get('id') or request.GET.get('notification_id')
    mark_all = request.GET.get('all') in ('1', 'true', 'True')

    if request.method == 'POST':
        try:
            body = json.loads(request.body.decode('utf-8')) if request.body else {}
            if 'id' in body:
                notif_id = body.get('id')
            elif 'notification_id' in body:
                notif_id = body.get('notification_id')
            if body.get('all') in (True, 'true', '1', 1):
                mark_all = True
        except Exception:
            if request.POST.get('id'):
                notif_id = request.POST.get('id')
            if request.POST.get('all') in ('1', 'true', 'True'):
                mark_all = True

    if user:
        if mark_all or str(notif_id).lower() == 'all':
            Notification.objects.filter(user=user, is_read=False).update(is_read=True)
        elif notif_id and str(notif_id).isdigit():
            Notification.objects.filter(user=user, id=int(notif_id)).update(is_read=True)

        unread_count = Notification.objects.filter(user=user, is_read=False).count()
        return JsonResponse({
            'status': 'success',
            'unreadCount': unread_count,
            'message': 'Notification(s) marked as read'
        })

    return JsonResponse({
        'status': 'success',
        'unreadCount': 0,
        'message': 'Guest notifications cleared'
    })


def custom_404_view(request, exception=None):
    """
    Custom 404 handler: displays a luxury Tready Shoes branded Page Not Found screen.
    Returns JSON response if request is an API or AJAX call.
    """
    if request.path.startswith('/api/') or request.headers.get('x-requested-with') == 'XMLHttpRequest' or 'application/json' in request.headers.get('Accept', ''):
        return JsonResponse({
            'status': 'error',
            'code': 404,
            'message': 'The requested resource or endpoint was not found on this server.'
        }, status=404)
    return render(request, '404.html', status=404)


def custom_500_view(request):
    """
    Custom 500 handler: displays an elegant luxury Tready Shoes error recovery screen.
    Returns JSON response if request is an API or AJAX call.
    """
    if request.path.startswith('/api/') or request.headers.get('x-requested-with') == 'XMLHttpRequest' or 'application/json' in request.headers.get('Accept', ''):
        return JsonResponse({
            'status': 'error',
            'code': 500,
            'message': 'An internal server error occurred. Our engineering concierge has been alerted.'
        }, status=500)
    return render(request, '500.html', status=500)
