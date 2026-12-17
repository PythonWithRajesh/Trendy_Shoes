import json
from django.test import TestCase, Client
from User.models import User
from seller.models import Shoe, ShoeVariant, Brand, Category, Shop, Order, OrderItem, Coupon, CartItem, WishlistItem, Inquiry, ShopSubscriber


class ListedShoesPlatformTests(TestCase):
    def setUp(self):
        self.client = Client()
        self.seller = User.objects.create(
            name='Sneaker Vault Seller',
            email='seller@listedshoes.com',
            phone='9876543210',
            password='password123',
            role='seller'
        )
        self.buyer = User.objects.create(
            name='Test Buyer',
            email='buyer@listedshoes.com',
            phone='9123456780',
            password='password123',
            role='buyer'
        )
        self.admin_user = User.objects.create(
            name='Master Admin',
            email='admin@listedshoes.com',
            phone='9000000001',
            password='admin123',
            role='admin'
        )
        self.brand = Brand.objects.create(name='Nike', slug='nike', is_active=True)
        self.category = Category.objects.create(name='Sneakers', slug='sneakers', is_active=True)
        self.shop = Shop.objects.create(owner=self.seller, name='Vault Boutique', slug='vault-boutique')
        self.shoe = Shoe.objects.create(
            seller=self.seller,
            shop=self.shop,
            brand_ref=self.brand,
            category_ref=self.category,
            name='Air Jordan 1 High Chicago',
            brand='Nike',
            sku='DZ5485-612',
            price=25000.00,
            stock=5,
            sizes='UK 8, UK 9',
            is_published=True
        )
        self.variant = ShoeVariant.objects.create(
            shoe=self.shoe,
            size='UK 9',
            price=25000.00,
            stock=3,
            is_active=True
        )
        self.coupon = Coupon.objects.create(
            code='WELCOME10',
            description='10% Off First Order',
            discount_percent=10,
            min_order_amount=5000,
            max_discount=3000,
            is_active=True
        )

    def test_marketplace_and_product_views(self):
        resp = self.client.get('/en/marketplace/')
        self.assertEqual(resp.status_code, 200)
        self.assertContains(resp, 'Air Jordan 1 High Chicago')

        prod_resp = self.client.get(f'/en/product/db-{self.shoe.id}/')
        self.assertEqual(prod_resp.status_code, 200)

    def test_cart_add_and_remove_api(self):
        session = self.client.session
        session['user_id'] = self.buyer.id
        session['role'] = 'buyer'
        session.save()

        add_resp = self.client.post(
            '/api/cart/add/',
            data=json.dumps({'productId': f'db-{self.shoe.id}', 'size': 'UK 9', 'quantity': 2}),
            content_type='application/json'
        )
        self.assertEqual(add_resp.status_code, 200)
        payload = add_resp.json()
        self.assertEqual(payload['status'], 'success')
        self.assertEqual(payload['count'], 2)

        rem_resp = self.client.post(
            '/api/cart/remove/',
            data=json.dumps({'productId': f'db-{self.shoe.id}', 'size': 'UK 9'}),
            content_type='application/json'
        )
        self.assertEqual(rem_resp.status_code, 200)
        self.assertEqual(rem_resp.json()['count'], 0)

    def test_coupon_apply_api(self):
        resp = self.client.post(
            '/api/coupons/apply/',
            data=json.dumps({'code': 'WELCOME10', 'subtotal': 25000}),
            content_type='application/json'
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data['status'], 'success')
        self.assertEqual(data['discount'], 2500.0)

    def test_order_placement_and_return_stock_restoration(self):
        session = self.client.session
        session['user_id'] = self.buyer.id
        session['role'] = 'buyer'
        session.save()

        order_payload = {
            'items': [{
                'id': f'db-{self.shoe.id}',
                'name': self.shoe.name,
                'brand': self.shoe.brand,
                'size': 'UK 9',
                'price': 25000,
                'quantity': 1
            }],
            'shippingAddress': {
                'fullName': 'Test Buyer',
                'phone': '9123456780',
                'addressLine': '123 Park Street',
                'city': 'Ahmedabad',
                'state': 'Gujarat',
                'pincode': '380015'
            },
            'subtotal': 25000,
            'shipping': 0,
            'discount': 0,
            'total': 25000,
            'paymentMethod': 'UPI (Google Pay)',
            'paymentStatus': 'Paid'
        }
        place_resp = self.client.post(
            '/api/place-order/',
            data=json.dumps(order_payload),
            content_type='application/json'
        )
        self.assertEqual(place_resp.status_code, 200)
        order_id = place_resp.json()['order_id']

        self.shoe.refresh_from_db()
        self.variant.refresh_from_db()
        self.assertEqual(self.shoe.stock, 4)
        self.assertEqual(self.variant.stock, 2)

        # Admin marks order as Delivered then Returned -> stock restores & payment becomes Refunded
        session = self.client.session
        session['user_id'] = self.admin_user.id
        session['role'] = 'admin'
        session.save()

        deliv_resp = self.client.post(
            '/api/admin/update-order-status/',
            data=json.dumps({'order_id': order_id, 'status': 'Delivered'}),
            content_type='application/json'
        )
        self.assertEqual(deliv_resp.status_code, 200)

        ret_resp = self.client.post(
            '/api/admin/update-order-status/',
            data=json.dumps({'order_id': order_id, 'status': 'Returned'}),
            content_type='application/json'
        )
        self.assertEqual(ret_resp.status_code, 200)
        order = Order.objects.get(order_id=order_id)
        self.shoe.refresh_from_db()
        self.variant.refresh_from_db()
        self.assertEqual(order.status, 'Returned')
        self.assertEqual(order.return_status, 'Completed')
        self.assertEqual(order.payment_status, 'Refunded')
        self.assertEqual(self.shoe.stock, 5)
        self.assertEqual(self.variant.stock, 3)

    def test_seller_update_shop_profile(self):
        session = self.client.session
        session['user_id'] = self.seller.id
        session['role'] = 'seller'
        session.save()

        resp = self.client.post(
            '/api/seller/update-shop/',
            data=json.dumps({
                'name': 'Sneaker Vault Prime',
                'location': 'Bandra West, Mumbai',
                'description': 'Official deadstock sneaker vault.'
            }),
            content_type='application/json'
        )
        self.assertEqual(resp.status_code, 200)
        self.shop.refresh_from_db()
        self.assertEqual(self.shop.name, 'Sneaker Vault Prime')
        self.assertEqual(self.shop.location, 'Bandra West, Mumbai')

    def test_prices_page_uses_shoes_and_inr(self):
        resp = self.client.get('/en/prices/')
        self.assertEqual(resp.status_code, 200)
        self.assertContains(resp, 'Shoe database')
        self.assertContains(resp, 'Air Jordan 1 High Chicago')
        self.assertNotContains(resp, 'Domaine de la Romanee-Conti')

    def test_counter_offer_inquiry_submission(self):
        resp = self.client.post(
            '/api/inquiries/submit/',
            data=json.dumps({
                'shoe_id': f'db-{self.shoe.id}',
                'name': 'Arjun Collector',
                'email': 'arjun@collector.in',
                'offered_price': '22500',
                'requested_size': 'UK 9',
                'message': 'Can take it today at ₹22,500.'
            }),
            content_type='application/json'
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data['status'], 'success')
        inq = Inquiry.objects.get(buyer_email='arjun@collector.in')
        self.assertEqual(float(inq.offered_price), 22500.0)
        self.assertEqual(inq.requested_size, 'UK 9')

    def test_shop_subscribe_and_pin_lock_verification(self):
        self.shop.visibility = 'pin'
        self.shop.access_pin = '7788'
        self.shop.save()

        # Subscribe to boutique alerts
        sub_resp = self.client.post(
            '/api/shops/subscribe/',
            data=json.dumps({'shop_id': self.shop.slug, 'email': 'vip@sneakers.in'}),
            content_type='application/json'
        )
        self.assertEqual(sub_resp.status_code, 200)
        self.assertTrue(ShopSubscriber.objects.filter(shop=self.shop, email='vip@sneakers.in').exists())

        # Wrong PIN fails
        bad_pin = self.client.post(
            '/api/shops/verify-pin/',
            data=json.dumps({'shop_id': self.shop.slug, 'pin': '0000'}),
            content_type='application/json'
        )
        self.assertEqual(bad_pin.status_code, 403)

        # Correct PIN unlocks boutique in session
        good_pin = self.client.post(
            '/api/shops/verify-pin/',
            data=json.dumps({'shop_id': self.shop.slug, 'pin': '7788'}),
            content_type='application/json'
        )
        self.assertEqual(good_pin.status_code, 200)
        self.assertEqual(good_pin.json()['status'], 'success')

    def test_shop_plan_and_visibility_update(self):
        session = self.client.session
        session['user_id'] = self.seller.id
        session['role'] = 'seller'
        session.save()

        resp = self.client.post(
            '/api/seller/update-shop/',
            data=json.dumps({
                'name': 'Vault Boutique Pro',
                'subscription_plan': 'seller_pro',
                'visibility': 'pin',
                'access_pin': '4321',
                'allow_counter_offers': False
            }),
            content_type='application/json'
        )
        self.assertEqual(resp.status_code, 200)
        self.shop.refresh_from_db()
        self.assertEqual(self.shop.subscription_plan, 'seller_pro')
        self.assertEqual(self.shop.visibility, 'pin')
        self.assertEqual(self.shop.access_pin, '4321')
        self.assertFalse(self.shop.allow_counter_offers)
        self.assertIsNone(self.shop.shoe_quota_limit)

    def test_cart_normalizes_sizes_and_prevents_duplicate_rows(self):
        """Adding the same shoe with '8', 'UK 8', or 'UK UK 8' must merge into one 'UK 8' CartItem."""
        session = self.client.session
        session['user_id'] = self.buyer.id
        session['role'] = 'buyer'
        session.save()

        r1 = self.client.post(
            '/api/cart/add/',
            data=json.dumps({'productId': f'db-{self.shoe.id}', 'size': '8', 'quantity': 1}),
            content_type='application/json'
        )
        self.assertEqual(r1.status_code, 200)
        self.assertEqual(len(r1.json()['items']), 1)
        self.assertEqual(r1.json()['items'][0]['size'], 'UK 8')

        r2 = self.client.post(
            '/api/cart/add/',
            data=json.dumps({'productId': f'db-{self.shoe.id}', 'size': 'UK UK 8', 'quantity': 1}),
            content_type='application/json'
        )
        self.assertEqual(r2.status_code, 200)
        items = r2.json()['items']
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]['size'], 'UK 8')
        self.assertEqual(items[0]['quantity'], 2)

        r_upd = self.client.post(
            '/api/cart/update/',
            data=json.dumps({'productId': f'db-{self.shoe.id}', 'size': '8', 'quantity': 1}),
            content_type='application/json'
        )
        self.assertEqual(r_upd.status_code, 200)
        self.assertEqual(r_upd.json()['items'][0]['quantity'], 1)

        r_rem = self.client.post(
            '/api/cart/remove/',
            data=json.dumps({'productId': f'db-{self.shoe.id}', 'size': 'UK 8'}),
            content_type='application/json'
        )
        self.assertEqual(r_rem.status_code, 200)
        self.assertEqual(len(r_rem.json()['items']), 0)

    def test_wishlist_toggle_sync_remove_clear_and_move_to_cart(self):
        """Wishlist toggle, sync (even with ls- ID or SKU), remove, move-to-cart, and clear all work cleanly."""
        session = self.client.session
        session['user_id'] = self.buyer.id
        session['role'] = 'buyer'
        session.save()

        # 1. Toggle on via /api/wishlist/toggle/ using SKU/db-id
        t1 = self.client.post(f'/api/wishlist/toggle/db-{self.shoe.id}/')
        self.assertEqual(t1.status_code, 200)
        self.assertTrue(t1.json()['added'])
        self.assertEqual(t1.json()['count'], 1)

        # 2. Wishlist page renders cleanly with 1 item and action buttons
        page = self.client.get('/en/wishlist/')
        self.assertEqual(page.status_code, 200)
        self.assertContains(page, self.shoe.name)
        self.assertContains(page, 'id="clear-wishlist-btn"')
        self.assertContains(page, 'id="move-all-bag-btn"')

        # 3. Move to cart removes from wishlist DB
        mv = self.client.post(f'/en/wishlist/move-to-cart/db-{self.shoe.id}/')
        self.assertEqual(mv.status_code, 200)
        self.assertEqual(mv.json()['count'], 0)

        # 4. Sync with SKU resolves shoe cleanly
        sy = self.client.post(
            '/api/wishlist/sync/',
            data=json.dumps({'ids': [self.shoe.sku]}),
            content_type='application/json'
        )
        self.assertEqual(sy.status_code, 200)
        self.assertEqual(sy.json()['count'], 1)

        # 5. Clear empties wishlist
        cl = self.client.post('/en/wishlist/clear/')
        self.assertEqual(cl.status_code, 200)
        self.assertEqual(cl.json()['count'], 0)

    def test_cart_page_hydrates_server_items_and_coupon_returns_max_discount(self):
        """Cart page embeds live DB cart_items_json, csrfToken, and coupon API returns maxDiscount."""
        session = self.client.session
        session['user_id'] = self.buyer.id
        session['role'] = 'buyer'
        session.save()

        self.client.post(
            '/api/cart/add/',
            data=json.dumps({'productId': f'db-{self.shoe.id}', 'size': 'UK 9', 'quantity': 1}),
            content_type='application/json'
        )
        page = self.client.get('/en/cart/')
        self.assertEqual(page.status_code, 200)
        self.assertContains(page, 'id="server-cart-items-data"')
        self.assertContains(page, self.shoe.name)
        self.assertContains(page, 'cart-shipping-hint')

        c_resp = self.client.post(
            '/api/coupons/apply/',
            data=json.dumps({'code': 'WELCOME10', 'subtotal': 50000}),
            content_type='application/json'
        )
        self.assertEqual(c_resp.status_code, 200)
        data = c_resp.json()
        self.assertEqual(data['discount'], 3000.0)
        self.assertEqual(data['coupon']['maxDiscount'], 3000.0)

    def test_brands_page_shoe_links_and_images_match_product_detail(self):
        """Every shoe returned on /en/brands/ must link to a valid product page with matching name and image."""
        self.shoe.image_url = 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80'
        self.shoe.save(update_fields=['image_url'])

        brands_resp = self.client.get('/en/brands/')
        self.assertEqual(brands_resp.status_code, 200)
        brands_data = brands_resp.context['server_brands']
        nike = next((b for b in brands_data if b['slug'] == 'nike'), None)
        self.assertIsNotNone(nike)
        self.assertGreaterEqual(len(nike['shoes']), 1)
        shoe_entry = nike['shoes'][0]
        self.assertEqual(shoe_entry['url'], f'/en/product/?id=db-{self.shoe.id}')

        prod_resp = self.client.get(shoe_entry['url'])
        self.assertEqual(prod_resp.status_code, 200)
        sp = prod_resp.context['server_product']
        self.assertEqual(sp['name'], shoe_entry['name'])
        self.assertEqual(sp['image'], shoe_entry['image'])

    def test_contact_form_sends_email_to_configured_recipient(self):
        """Submitting the contact form must persist an Inquiry and dispatch an email to CONTACT_RECIPIENT_EMAIL."""
        from django.core import mail
        from django.test import override_settings

        mail.outbox.clear()
        with override_settings(
            EMAIL_HOST_USER='rajeshlagdhir07@gmail.com',
            CONTACT_RECIPIENT_EMAIL='rajeshlagdhir07@gmail.com',
            DEFAULT_FROM_EMAIL='Listed Shoes <rajeshlagdhir07@gmail.com>',
        ):
            resp = self.client.post(
                '/en/contact/',
                {
                    'name': 'Rohan Mehta',
                    'email': 'rohan.buyer@example.com',
                    'phone': '9876543210',
                    'category': 'Product Inquiry',
                    'subject': 'Sizing help for AJ1',
                    'order_ref': 'ls-001',
                    'message': 'Please confirm UK 8 availability.',
                },
                HTTP_X_REQUESTED_WITH='XMLHttpRequest',
            )
        self.assertEqual(resp.status_code, 200)
        payload = resp.json()
        self.assertEqual(payload['status'], 'success')
        self.assertTrue(Inquiry.objects.filter(inquiry_id=payload['inquiry_id'], buyer_email='rohan.buyer@example.com').exists())
        self.assertEqual(len(mail.outbox), 1)
        sent = mail.outbox[0]
        self.assertEqual(sent.to, ['rajeshlagdhir07@gmail.com'])
        self.assertEqual(sent.reply_to, ['rohan.buyer@example.com'])
        self.assertIn('Please confirm UK 8 availability.', sent.body)
        self.assertIn('Rohan Mehta', sent.body)

    def test_curated_shop_detail_pages_render_shoes(self):
        """All curated showcase boutiques must display shoes rather than showing an empty vault."""
        slugs = [
            'shop-rouge-bleu',
            'shop-sneaker-vault',
            'shop-nike',
            'shop-kicks-pieter',
            'shop-arcelli',
            'shop-street-sole',
            'shop-tokyo-sole',
        ]
        for slug in slugs:
            resp = self.client.get(f'/en/shop-detail/?shop={slug}')
            self.assertEqual(resp.status_code, 200, f'Failed loading shop {slug}')
            self.assertGreaterEqual(resp.context['shoes_count'], 1, f'Shop {slug} rendered 0 shoes')
            self.assertNotContains(resp, 'No shoes listed in this boutique vault yet.')

    def test_checkout_does_not_seed_demo_address_and_keeps_add_button(self):
        """Checkout with 0 saved addresses must not auto-seed demo addresses and must show the Add New Address button."""
        from User.models import UserAddress
        self.buyer.address = 'Old Profile Text'
        self.buyer.save(update_fields=['address'])
        UserAddress.objects.filter(user=self.buyer).delete()

        session = self.client.session
        session['user_id'] = self.buyer.id
        session['user_name'] = self.buyer.name
        session['user_email'] = self.buyer.email
        session['role'] = 'buyer'
        session.save()

        resp = self.client.get('/en/checkout/')
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(UserAddress.objects.filter(user=self.buyer).count(), 0)
        self.assertContains(resp, 'id="btn-toggle-new-addr"')
        self.assertContains(resp, 'Add New Address')
        self.assertNotContains(resp, 'Sea Green Apartments')
        self.assertNotContains(resp, '380015')

    def test_seller_suite_mobile_drawer_and_responsive_assets(self):
        """All Merchant Suite pages load mobile CSS v14.1, shared mobile drawer JS, and drawer controls."""
        session = self.client.session
        session['user_id'] = self.seller.id
        session['user_name'] = self.seller.name
        session['user_email'] = self.seller.email
        session['role'] = 'seller'
        session.save()

        seller_urls = [
            '/en/seller-dashboard/',
            '/en/seller-products/',
            '/en/add-shoe/',
            '/en/seller-orders/',
            '/en/seller-inquiries/',
            '/en/seller-plan/',
            '/en/seller-payouts/',
            '/en/seller-settings/',
        ]
        import re
        for url in seller_urls:
            resp = self.client.get(url)
            self.assertEqual(resp.status_code, 200, f'Failed loading {url}')
            html = resp.content.decode('utf-8')
            self.assertRegex(html, r'seller-dashboard(?:\.[0-9a-f]+)?\.css\?v=14\.1')
            self.assertRegex(html, r'seller-mobile(?:\.[0-9a-f]+)?\.js\?v=1\.0')
            self.assertContains(resp, 'id="dashMobileMenuBtn"')
            self.assertContains(resp, 'id="sidebarBackdrop"')

    def test_no_eg_placeholders_in_templates_and_shop_inquiry_works(self):
        """No template form placeholder should contain 'e.g.', and boutique inquiries route to the shop owner."""
        import os, re
        from django.conf import settings
        tpl_dir = os.path.join(settings.BASE_DIR, 'templates')
        ph_re = re.compile(r'placeholder="([^"]*)"', re.IGNORECASE)
        bad_re = re.compile(r'\be\.g\.?|\beg\.|example\.com', re.IGNORECASE)
        for fname in os.listdir(tpl_dir):
            if not fname.endswith('.html'):
                continue
            with open(os.path.join(tpl_dir, fname), 'r', encoding='utf-8') as f:
                content = f.read()
            for match in ph_re.findall(content):
                self.assertIsNone(bad_re.search(match), f'Unexpected placeholder in {fname}: {match}')

        inq_resp = self.client.post(
            '/api/inquiries/submit/',
            data={
                'shop_slug': self.shop.slug,
                'name': 'Rohan Mehta',
                'email': 'rohan@listedshoes.in',
                'message': 'Is UK 9 available in double-box shipping?',
            },
        )
        self.assertEqual(inq_resp.status_code, 200)
        self.assertEqual(inq_resp.json()['status'], 'success')
        created = Inquiry.objects.filter(shop=self.shop, seller=self.seller, buyer_email='rohan@listedshoes.in').first()
        self.assertIsNotNone(created)

    def test_render_shop_images_media_fallback_and_empty_db_resilience(self):
        """Shops and shop-detail render valid shoe images when DEBUG=False, media is missing, or DB is empty."""
        import os
        import re
        from django.conf import settings
        from django.test import override_settings
        from seller.models import Shoe, _BUNDLED_SHOE_IMAGES

        missing_shoe = Shoe(
            seller=self.seller,
            shop=self.shop,
            name='Missing Media Probe',
            brand='Nike',
            sizes='UK 9',
            price=9999,
            image='shoes/nonexistent_render_probe.jpg',
            image_url='',
        )
        with override_settings(DEBUG=False):
            resolved_url = missing_shoe.get_image_url
            self.assertIn(resolved_url, _BUNDLED_SHOE_IMAGES)
            self.assertNotIn('/media/', resolved_url)

            # Verify /media/ serves existing files even with DEBUG=False
            os.makedirs(settings.MEDIA_ROOT, exist_ok=True)
            probe_rel = '_render_test_probe.jpg'
            probe_abs = os.path.join(settings.MEDIA_ROOT, probe_rel)
            with open(probe_abs, 'wb') as fh:
                fh.write(b'\xff\xd8\xff\xe0probe')
            try:
                media_resp = self.client.get(f'/media/{probe_rel}')
                self.assertEqual(media_resp.status_code, 200)
                if hasattr(media_resp, 'close'):
                    media_resp.close()
            finally:
                if os.path.exists(probe_abs):
                    os.remove(probe_abs)

            # Verify /en/shops/ and /en/shop-detail/ still populate shoe images when DB has 0 shoes
            Shoe.objects.all().delete()
            shops_resp = self.client.get('/en/shops/')
            self.assertEqual(shops_resp.status_code, 200)
            self.assertNotContains(shops_resp, 'No footwear listed yet.')
            self.assertRegex(shops_resp.content.decode('utf-8'), r'jordan_1_chicago(?:\.[0-9a-f]+)?\.jpg')

            detail_resp = self.client.get('/en/shop-detail/?shop=shop-rouge-bleu')
            self.assertEqual(detail_resp.status_code, 200)
            self.assertNotContains(detail_resp, 'No footwear listed yet.')
            self.assertRegex(detail_resp.content.decode('utf-8'), r'jordan_1_chicago(?:\.[0-9a-f]+)?\.jpg')

    def test_contact_page_layout_and_render_db_persistence_fallback(self):
        """Contact page renders cleanly without <main> padding reset and saves inquiries even if email fails."""
        from django.test import override_settings

        get_resp = self.client.get('/en/contact/')
        self.assertEqual(get_resp.status_code, 200)
        self.assertContains(get_resp, '<div class="contact-page">')
        self.assertNotContains(get_resp, '<main class="contact-page">')
        self.assertNotContains(get_resp, 'arguments.callee')

        with override_settings(
            IS_RENDER=True,
            DEBUG=False,
            EMAIL_BACKEND='django.core.mail.backends.console.EmailBackend',
            BREVO_API_KEY='',
            RESEND_API_KEY='',
            SENDGRID_API_KEY='',
            EMAIL_WEBHOOK_URL='',
        ):
            post_resp = self.client.post(
                '/en/contact/',
                {
                    'name': 'Aman Patel',
                    'email': 'aman.patel@example.com',
                    'phone': '9876501122',
                    'category': 'General Inquiries',
                    'subject': 'Order help',
                    'message': 'Checking delivery ETA for my pair.',
                },
                HTTP_X_REQUESTED_WITH='XMLHttpRequest',
            )
        self.assertEqual(post_resp.status_code, 200)
        payload = post_resp.json()
        self.assertEqual(payload['status'], 'success')
        self.assertTrue(
            Inquiry.objects.filter(
                inquiry_id=payload['inquiry_id'],
                buyer_email='aman.patel@example.com',
            ).exists()
        )

    def test_marketplace_and_nav_context_recover_on_db_operational_error(self):
        """Marketplace view and nav_user_context must not return 500 if DB raises OperationalError."""
        from unittest.mock import patch
        from django.core.cache import cache
        from django.db import OperationalError
        from django.test import override_settings

        cache.clear()
        session = self.client.session
        session['user_id'] = self.buyer.id
        session.save()

        with override_settings(DEBUG=False, IS_RENDER=True):
            with patch('admin_site.views._get_published_shoes_queryset', side_effect=OperationalError('no such table: seller_shoe')):
                with patch('User.context_processors.User.objects.filter', side_effect=OperationalError('no such table: User_user')):
                    resp = self.client.get('/en/marketplace/')
        self.assertEqual(resp.status_code, 200)
        self.assertContains(resp, 'marketplace-products-grid')
        self.assertGreater(resp.context['total_count'], 0)

    def test_shop_subdomain_middleware_skips_render_host_and_survives_missing_table(self):
        """ShopSubdomainMiddleware must skip *.onrender.com hosts and not crash if seller_shop is missing."""
        from unittest.mock import patch
        from django.core.cache import cache
        from django.db import OperationalError

        cache.clear()
        render_resp = self.client.get('/en/marketplace/', HTTP_HOST='trendy-shoes.onrender.com')
        self.assertEqual(render_resp.status_code, 200)

        with patch('config.middleware.Shop.objects.filter', side_effect=OperationalError('no such table: seller_shop')):
            custom_resp = self.client.get('/en/marketplace/', HTTP_HOST='unknownshop.example.org')
        self.assertEqual(custom_resp.status_code, 200)



