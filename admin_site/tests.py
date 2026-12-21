import json
from django.test import TestCase, Client, override_settings
from django.contrib.auth.hashers import make_password, check_password
from User.models import User
from seller.models import Shoe, Shop, Order, OrderItem, Notification


@override_settings(PASSWORD_HASHERS=['django.contrib.auth.hashers.MD5PasswordHasher'])
class SecurityAndBugFixTests(TestCase):
    """Simple, readable tests verifying security fixes, ownership checks, and bug fixes."""

    def setUp(self):
        self.client = Client()
        self.admin = User.objects.create(
            name='Admin User',
            email='admin_test@example.com',
            phone='9000000010',
            password=make_password('admin123'),
            role='admin'
        )
        self.seller_a = User.objects.create(
            name='Seller A',
            email='sellera@example.com',
            phone='9000000011',
            password=make_password('seller123'),
            role='seller'
        )
        self.seller_b = User.objects.create(
            name='Seller B',
            email='sellerb@example.com',
            phone='9000000012',
            password=make_password('seller123'),
            role='seller'
        )
        self.buyer_a = User.objects.create(
            name='Buyer A',
            email='buyera@example.com',
            phone='9000000013',
            password=make_password('buyer123'),
            role='buyer'
        )
        self.buyer_b = User.objects.create(
            name='Buyer B',
            email='buyerb@example.com',
            phone='9000000014',
            password=make_password('buyer123'),
            role='buyer'
        )
        self.shop_a = Shop.objects.create(owner=self.seller_a, name='Shop A', slug='shop-a')
        self.shop_b = Shop.objects.create(owner=self.seller_b, name='Shop B', slug='shop-b')
        self.shoe_a = Shoe.objects.create(
            seller=self.seller_a,
            shop=self.shop_a,
            name='Jordan 1 Test',
            brand='Nike',
            price=20000,
            stock=2,
            sizes='UK 8, UK 9',
            is_published=True
        )
        self.order_a = Order.objects.create(
            order_id='LS-TEST-1001',
            user=self.buyer_a,
            full_name=self.buyer_a.name,
            email=self.buyer_a.email,
            phone='9000000013',
            address_line='123 Main St',
            city='Ahmedabad',
            state='Gujarat',
            pincode='380015',
            subtotal=20000,
            total=20000,
            payment_method='Cash on Delivery',
            payment_status='Pending Doorstep Verification (COD)',
            status='Confirmed'
        )
        OrderItem.objects.create(
            order=self.order_a,
            shoe=self.shoe_a,
            seller=self.seller_a,
            name=self.shoe_a.name,
            brand=self.shoe_a.brand,
            size='UK 9',
            price=20000,
            quantity=1
        )

    def _login_as(self, user):
        session = self.client.session
        session['user_id'] = user.id
        session['role'] = user.role
        session.save()

    def test_seller_apis_block_guest_buyer_and_other_seller(self):
        """Guest, buyer, and Seller B must NOT be able to discount Seller A's shoe."""
        payload = json.dumps({'shoe_id': self.shoe_a.id, 'sale_price': 100})

        # Guest -> 401
        r_guest = self.client.post('/api/seller/shoes/apply-discount/', data=payload, content_type='application/json')
        self.assertEqual(r_guest.status_code, 401)

        # Buyer -> 403
        self._login_as(self.buyer_a)
        r_buyer = self.client.post('/api/seller/shoes/apply-discount/', data=payload, content_type='application/json')
        self.assertEqual(r_buyer.status_code, 403)

        # Seller B (not owner of shoe_a) -> 403
        self._login_as(self.seller_b)
        r_other = self.client.post('/api/seller/shoes/apply-discount/', data=payload, content_type='application/json')
        self.assertEqual(r_other.status_code, 403)

        # Seller A (real owner) -> 200
        self._login_as(self.seller_a)
        r_owner = self.client.post('/api/seller/shoes/apply-discount/', data=payload, content_type='application/json')
        self.assertEqual(r_owner.status_code, 200)

    def test_order_price_tampering_and_stock_validation(self):
        """Server must ignore fake ₹1 price from browser and enforce stock limits."""
        self._login_as(self.buyer_a)

        # 1. Tampered price ₹1 -> server charges real DB price ₹20,000
        tampered_payload = {
            'items': [{'id': f'db-{self.shoe_a.id}', 'name': 'Jordan 1 Test', 'size': 'UK 9', 'price': 1, 'quantity': 1}],
            'shippingAddress': {'fullName': 'Buyer A', 'phone': '9000000013', 'addressLine': 'Street 1', 'city': 'Surat', 'state': 'Gujarat', 'pincode': '395006'},
            'subtotal': 1,
            'shipping': 0,
            'discount': 0,
            'total': 1,
            'paymentMethod': 'Cash on Delivery',
            'paymentStatus': 'Paid',  # Trying to spoof Paid on COD!
        }
        resp = self.client.post('/api/place-order/', data=json.dumps(tampered_payload), content_type='application/json')
        self.assertEqual(resp.status_code, 200)
        order = Order.objects.get(order_id=resp.json()['order_id'])
        self.assertEqual(float(order.total), 20000.0)
        self.assertIn('COD', order.payment_status)

        # 2. Requesting more than available stock (1 left, asking for 5) -> rejected with 400
        overstock_payload = dict(tampered_payload)
        overstock_payload['items'] = [{'id': f'db-{self.shoe_a.id}', 'size': 'UK 9', 'price': 20000, 'quantity': 5}]
        resp2 = self.client.post('/api/place-order/', data=json.dumps(overstock_payload), content_type='application/json')
        self.assertEqual(resp2.status_code, 400)

    def test_invoice_download_ownership_check(self):
        """Buyer B cannot download Buyer A's invoice; Buyer A can for Paid Online orders; COD has no PDF."""
        paid_order = Order.objects.create(
            order_id='LS-TEST-ONLINE1',
            user=self.buyer_a,
            full_name=self.buyer_a.name,
            email=self.buyer_a.email,
            phone='9000000013',
            address_line='123 Main St',
            city='Ahmedabad',
            state='Gujarat',
            pincode='380015',
            subtotal=20000,
            total=20000,
            payment_method='Razorpay UPI (buyer@okaxis)',
            payment_status='Paid',
            payment_reference_id='pay_test_1001',
            status='Confirmed',
        )

        # Buyer B -> 403
        self._login_as(self.buyer_b)
        r_other = self.client.get(f'/orders/{paid_order.order_id}/invoice/')
        self.assertEqual(r_other.status_code, 403)

        # Buyer A -> 200 PDF for Online Paid Order
        self._login_as(self.buyer_a)
        r_owner = self.client.get(f'/orders/{paid_order.order_id}/invoice/')
        self.assertEqual(r_owner.status_code, 200)
        self.assertEqual(r_owner['Content-Type'], 'application/pdf')

        # Offline Cash on Delivery Order -> 403 (no PDF receipt for COD)
        r_cod = self.client.get(f'/orders/{self.order_a.order_id}/invoice/')
        self.assertEqual(r_cod.status_code, 403)

        # ?rzp_receipt= must ignore COD orders
        r_cod_chk = self.client.get(f'/en/checkout/?rzp_receipt={self.order_a.order_id}')
        self.assertEqual(r_cod_chk.status_code, 200)
        self.assertContains(r_cod_chk, 'window.serverRzpReceiptOrder = null;')

    def test_admin_creates_hashed_password(self):
        """Users created from Custom Admin must have hashed (not plaintext) passwords."""
        self._login_as(self.admin)
        resp = self.client.post(
            '/api/admin/user/create/',
            data=json.dumps({'name': 'New User', 'email': 'newuser@example.com', 'password': 'MySecret123', 'role': 'buyer'}),
            content_type='application/json'
        )
        self.assertEqual(resp.status_code, 200)
        created = User.objects.get(email='newuser@example.com')
        self.assertNotEqual(created.password, 'MySecret123')
        self.assertTrue(check_password('MySecret123', created.password))

    @override_settings(RAZORPAY_ENV='PROD', RAZORPAY_WEBHOOK_SECRET='real_prod_secret')
    def test_razorpay_webhook_rejects_missing_signature_in_prod(self):
        """In PROD, Razorpay webhook without X-Razorpay-Signature header must return 401."""
        resp = self.client.post(
            '/api/razorpay/webhook/',
            data=json.dumps({'event': 'payment.captured', 'payload': {'payment': {'entity': {'order_id': 'order_test'}}}}),
            content_type='application/json'
        )
        self.assertEqual(resp.status_code, 401)

    def test_razorpay_create_and_verify_hmac_signature(self):
        """Razorpay create-order + HMAC-SHA256 payment signature verification marks order Paid."""
        import hashlib, hmac
        from unittest.mock import patch, MagicMock
        self._login_as(self.buyer_a)
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {'id': 'order_live_12345', 'status': 'created', 'amount': 1299900, 'currency': 'INR'}

        with override_settings(RAZORPAY_KEY_ID='rzp_test_realkey', RAZORPAY_KEY_SECRET='rzp_secret_123', RAZORPAY_ENV='TEST'):
            with patch('admin_site.views.requests.post', return_value=mock_resp) as mock_post:
                create_resp = self.client.post(
                    '/api/razorpay/create-order/',
                    data=json.dumps({
                        'items': [{'id': f'db-{self.shoe_a.id}', 'size': 'UK 8', 'quantity': 1}],
                        'shipping': 0,
                        'shippingAddress': {'fullName': 'Buyer A', 'phone': '9000000001', 'addressLine': 'Street 1', 'city': 'Surat', 'state': 'Gujarat', 'pincode': '395007'},
                    }),
                    content_type='application/json',
                )
            self.assertEqual(create_resp.status_code, 200)
            self.assertTrue(mock_post.called)
            cdata = create_resp.json()
            self.assertEqual(cdata['status'], 'success')
            self.assertEqual(cdata['razorpay_order_id'], 'order_live_12345')
            self.assertEqual(cdata['razorpay_key_id'], 'rzp_test_realkey')
            self.assertFalse(cdata['is_simulated'])
            order_id = cdata['order_id']

            order_obj = Order.objects.get(order_id=order_id)
            bad_verify = self.client.post(
                '/api/razorpay/verify-payment/',
                data=json.dumps({
                    'order_id': order_id,
                    'razorpay_order_id': 'order_live_12345',
                    'razorpay_payment_id': 'pay_live_999',
                    'razorpay_signature': 'bad_sig',
                }),
                content_type='application/json',
            )
            self.assertEqual(bad_verify.status_code, 400)

            valid_sig = hmac.new(b'rzp_secret_123', b'order_live_12345|pay_live_999', hashlib.sha256).hexdigest()
            mock_pay_resp = MagicMock()
            mock_pay_resp.status_code = 200
            mock_pay_resp.json.return_value = {'id': 'pay_live_999', 'method': 'upi', 'vpa': 'rajesh@okicici'}
            with patch('admin_site.views.requests.get', return_value=mock_pay_resp):
                ok_verify = self.client.post(
                    '/api/razorpay/verify-payment/',
                    data=json.dumps({
                        'order_id': order_id,
                        'razorpay_order_id': 'order_live_12345',
                        'razorpay_payment_id': 'pay_live_999',
                        'razorpay_signature': valid_sig,
                    }),
                    content_type='application/json',
                )
            self.assertEqual(ok_verify.status_code, 200)
            vdata = ok_verify.json()
            self.assertEqual(vdata['status'], 'success')
            self.assertEqual(vdata['order']['razorpayOrderId'], 'order_live_12345')
            self.assertEqual(vdata['order']['paymentReferenceId'], 'pay_live_999')
            self.assertEqual(vdata['order']['paymentMethod'], 'Razorpay UPI (rajesh@okicici)')
            self.assertTrue(bool(vdata['order'].get('dateTime')))
            order_obj.refresh_from_db()
            self.assertEqual(order_obj.payment_status, 'Paid')
            self.assertEqual(order_obj.payment_reference_id, 'pay_live_999')

            pdf_resp = self.client.get(f'/orders/{order_id}/invoice/')
            self.assertEqual(pdf_resp.status_code, 200)
            self.assertEqual(pdf_resp['Content-Type'], 'application/pdf')
            self.assertTrue(pdf_resp.content.startswith(b'%PDF'))

    def test_razorpay_mobile_form_post_redirect_opens_receipt(self):
        """Mobile Razorpay form-POST callback redirects back to checkout with verified receipt data."""
        import hashlib, hmac
        from unittest.mock import patch, MagicMock
        self._login_as(self.buyer_a)
        order = Order.objects.create(
            order_id='LS-RZP-MOB1',
            user=self.buyer_a,
            subtotal=5000,
            shipping=0,
            discount=0,
            total=5000,
            status='Pending Payment',
            payment_status='Pending Verification',
            payment_method='Razorpay Secure Online',
            razorpay_order_id='order_mob_123',
        )
        with override_settings(RAZORPAY_KEY_ID='rzp_test_realkey', RAZORPAY_KEY_SECRET='rzp_secret_123', RAZORPAY_ENV='TEST'):
            bad_post = self.client.post(
                '/api/razorpay/verify-payment/',
                data={
                    'razorpay_order_id': 'order_mob_123',
                    'razorpay_payment_id': 'pay_mob_456',
                    'razorpay_signature': 'bad_sig',
                },
            )
            self.assertEqual(bad_post.status_code, 302)
            self.assertIn('rzp_error=', bad_post['Location'])

            sig = hmac.new(b'rzp_secret_123', b'order_mob_123|pay_mob_456', hashlib.sha256).hexdigest()
            mock_pay_resp = MagicMock(status_code=200)
            mock_pay_resp.json.return_value = {'id': 'pay_mob_456', 'method': 'upi', 'vpa': 'mobile@okaxis'}
            with patch('admin_site.views.requests.get', return_value=mock_pay_resp):
                post_resp = self.client.post(
                    '/api/razorpay/verify-payment/',
                    data={
                        'razorpay_order_id': 'order_mob_123',
                        'razorpay_payment_id': 'pay_mob_456',
                        'razorpay_signature': sig,
                    },
                )
            self.assertEqual(post_resp.status_code, 302)
            self.assertIn('rzp_receipt=LS-RZP-MOB1', post_resp['Location'])
            order.refresh_from_db()
            self.assertEqual(order.payment_status, 'Paid')
            self.assertEqual(order.payment_method, 'Razorpay UPI (mobile@okaxis)')

            chk_resp = self.client.get(post_resp['Location'])
            self.assertEqual(chk_resp.status_code, 200)
            self.assertContains(chk_resp, 'LS-RZP-MOB1')
            self.assertContains(chk_resp, 'Review &amp; Continue')

    def test_notifications_mark_read_no_redirect_and_works(self):
        """POST /api/notifications/mark-read/ must return 200 directly and mark unread=0."""
        self._login_as(self.buyer_a)
        Notification.objects.create(user=self.buyer_a, title='Order Update', message='Shipped!', is_read=False)
        resp = self.client.post(
            '/api/notifications/mark-read/',
            data=json.dumps({'all': True}),
            content_type='application/json'
        )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json()['unreadCount'], 0)

    def test_vendor_financials_excludes_unpaid_cod_and_returned(self):
        """Unpaid COD order (Confirmed, not Delivered/Paid) should NOT count in withdrawable balance."""
        self._login_as(self.seller_a)
        resp = self.client.get('/api/saas/financials/')
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json()['financials']['grossSales'], 0.0)

    def test_render_proxy_https_and_razorpay_missing_credentials_message(self):
        """Missing Razorpay keys return clear Render env guidance and X-Forwarded-Proto marks request secure."""
        self._login_as(self.buyer_a)
        with override_settings(RAZORPAY_KEY_ID='', RAZORPAY_KEY_SECRET=''):
            resp = self.client.post(
                '/api/razorpay/create-order/',
                data=json.dumps({
                    'items': [{'id': str(self.shoe_a.id), 'size': 'UK 9', 'quantity': 1}],
                    'shippingAddress': {'fullName': 'Buyer A', 'phone': '9111111111', 'city': 'Ahmedabad', 'state': 'Gujarat', 'pincode': '380001'},
                }),
                content_type='application/json',
                HTTP_X_FORWARDED_PROTO='https',
                HTTP_X_FORWARDED_HOST='trendy-shoes.onrender.com',
            )
        self.assertEqual(resp.status_code, 500)
        self.assertIn('Render Environment Variables', resp.json().get('message', ''))
        self.assertTrue(resp.wsgi_request.is_secure())

    def test_admin_order_status_dropdown_edit_and_create_send_emails(self):
        """All admin order status changes (Processing, Dispatched, Delivered, Cancelled, Confirmed) and Create Order must dispatch emails."""
        from django.core import mail

        self._login_as(self.admin)
        with override_settings(
            EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
            BREVO_API_KEY='',
            RESEND_API_KEY='',
            SENDGRID_API_KEY='',
            EMAIL_WEBHOOK_URL='',
        ):
            # 1. Dropdown updates across all key lifecycle statuses
            order_id = self.order_a.order_id
            for st in ('Processing', 'Dispatched', 'Delivered', 'Confirmed'):
                mail.outbox.clear()
                resp = self.client.post(
                    '/api/admin/update-order-status/',
                    data=json.dumps({'order_id': order_id, 'status': st}),
                    content_type='application/json',
                )
                self.assertEqual(resp.status_code, 200)
                data = resp.json()
                self.assertTrue(data['success'])
                self.assertTrue(data['email_sent'], f'Expected email_sent=True for {st}')
                self.assertEqual(len(mail.outbox), 1, f'Expected 1 email for {st}')
                self.assertEqual(mail.outbox[0].to, [self.order_a.email])

            # 2. Edit Order modal (button next to Invoice) cancels order & accepts +91 phone
            mail.outbox.clear()
            edit_resp = self.client.post(
                '/api/admin/order/update/',
                data=json.dumps({
                    'order_id': order_id,
                    'full_name': 'Buyer A',
                    'email': self.order_a.email,
                    'phone': '+91 91111 11111',
                    'status': 'Cancelled',
                }),
                content_type='application/json',
            )
            self.assertEqual(edit_resp.status_code, 200)
            edit_data = edit_resp.json()
            self.assertTrue(edit_data['success'])
            self.assertTrue(edit_data['email_sent'])
            self.assertEqual(edit_data['new_status'], 'Cancelled')
            self.assertEqual(len(mail.outbox), 1)
            self.assertIn('Cancelled', mail.outbox[0].subject)

            # 3. Create Order sends confirmation email
            mail.outbox.clear()
            create_resp = self.client.post(
                '/api/admin/order/create/',
                data=json.dumps({
                    'full_name': 'New Buyer',
                    'email': 'newbuyer@example.com',
                    'phone': '+91 98765 43210',
                    'address_line': '10 MG Road, Near Depot',
                    'city': 'Porbandar',
                    'state': 'Gujarat',
                    'pincode': '360575',
                    'shoe_id': str(self.shoe_a.id),
                    'quantity': 1,
                    'size': 'UK 9',
                    'payment_method': 'COD',
                    'status': 'Confirmed',
                }),
                content_type='application/json',
            )
            self.assertEqual(create_resp.status_code, 200)
            create_data = create_resp.json()
            self.assertTrue(create_data['success'])
            self.assertTrue(create_data['email_sent'])
            self.assertEqual(len(mail.outbox), 1)
            self.assertEqual(mail.outbox[0].to, ['newbuyer@example.com'])
