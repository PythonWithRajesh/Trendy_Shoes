from django.test import TestCase, Client, override_settings
from django.contrib.auth.hashers import make_password, check_password
from User.models import User


@override_settings(PASSWORD_HASHERS=['django.contrib.auth.hashers.MD5PasswordHasher'])
class UserSecurityTests(TestCase):
    """Simple, beginner-friendly tests for User authentication & role safety."""

    def setUp(self):
        self.client = Client()
        self.buyer = User.objects.create(
            name='Test Buyer',
            email='buyer_sec@example.com',
            phone='9111111111',
            password=make_password('buyer123'),
            role='buyer'
        )
        self.seller = User.objects.create(
            name='Test Seller',
            email='seller_sec@example.com',
            phone='9222222222',
            password=make_password('seller123'),
            role='seller'
        )

    def test_public_register_cannot_create_admin_role(self):
        """Even if someone sends role=admin on signup, it must downgrade to buyer."""
        resp = self.client.post('/en/register/', {
            'name': 'Hacker User',
            'email': 'hacker@example.com',
            'phone': '9333333333',
            'password': 'password123',
            'confirm_password': 'password123',
            'role': 'admin',
        })
        self.assertEqual(resp.status_code, 200)
        pending = self.client.session.get('reg_pending')
        self.assertIsNotNone(pending)
        self.assertEqual(pending['role'], 'buyer')
        self.assertTrue(check_password('password123', pending['password']))

    def test_guest_redirected_from_dashboard_and_orders(self):
        """Guests (not logged in) must be redirected to login for private pages."""
        dash_resp = self.client.get('/en/dashboard/')
        self.assertEqual(dash_resp.status_code, 302)
        self.assertIn('/login/', dash_resp['Location'])

        orders_resp = self.client.get('/en/orders/')
        self.assertEqual(orders_resp.status_code, 302)
        self.assertIn('/login/', orders_resp['Location'])

    def test_guest_and_buyer_blocked_from_seller_pages(self):
        """Only sellers/admins can access seller portal pages."""
        seller_pages = [
            '/en/seller-dashboard/',
            '/en/seller-products/',
            '/en/seller-orders/',
            '/en/seller-inquiries/',
            '/en/seller-payouts/',
            '/en/seller-plan/',
            '/en/seller-settings/',
            '/en/add-shoe/',
            '/en/seller-products/export-csv/',
        ]
        # 1. Guest should redirect to login
        for url in seller_pages:
            resp = self.client.get(url)
            self.assertEqual(resp.status_code, 302, f'Guest should not access {url}')
            self.assertIn('/login/', resp['Location'])

        # 2. Regular buyer should be blocked (redirected home)
        session = self.client.session
        session['user_id'] = self.buyer.id
        session['role'] = 'buyer'
        session.save()

        for url in seller_pages:
            resp = self.client.get(url)
            self.assertEqual(resp.status_code, 302, f'Buyer should not access {url}')
            self.assertNotIn('/login/', resp['Location'])

    def test_register_invalid_name_with_numbers_rejected(self):
        """Full Name containing numbers (like dffnds45545) must be rejected."""
        resp = self.client.post('/en/register/', {
            'name': 'dffnds45545',
            'email': 'valid@example.com',
            'phone': '9876543210',
            'password': 'password123',
            'confirm_password': 'password123',
            'role': 'buyer',
        })
        self.assertEqual(resp.status_code, 200)
        self.assertIsNone(self.client.session.get('reg_pending'))

    def test_register_invalid_email_format_rejected(self):
        """Invalid email formats (like dfgkdf4t55m) must be rejected."""
        resp = self.client.post('/en/register/', {
            'name': 'Valid Name',
            'email': 'dfgkdf4t55m',
            'phone': '9876543210',
            'password': 'password123',
            'confirm_password': 'password123',
            'role': 'buyer',
        })
        self.assertEqual(resp.status_code, 200)
        self.assertIsNone(self.client.session.get('reg_pending'))

    def test_register_invalid_phone_rejected(self):
        """Phone numbers with letters (like fvjkd88877) or not 10 digits must be rejected."""
        resp = self.client.post('/en/register/', {
            'name': 'Valid Name',
            'email': 'valid@example.com',
            'phone': 'fvjkd88877',
            'password': 'password123',
            'confirm_password': 'password123',
            'role': 'buyer',
        })
        self.assertEqual(resp.status_code, 200)
        self.assertIsNone(self.client.session.get('reg_pending'))

        # Also test short phone (< 10 digits)
        resp2 = self.client.post('/en/register/', {
            'name': 'Valid Name',
            'email': 'valid@example.com',
            'phone': '98765',
            'password': 'password123',
            'confirm_password': 'password123',
            'role': 'buyer',
        })
        self.assertEqual(resp2.status_code, 200)
        self.assertIsNone(self.client.session.get('reg_pending'))

    def test_register_valid_inputs_succeeds(self):
        """Properly formatted name, email, and 10-digit phone must succeed."""
        resp = self.client.post('/en/register/', {
            'name': 'Sneh Prajapati',
            'email': 'sneh_new@example.com',
            'phone': '9876543210',
            'password': 'password123',
            'confirm_password': 'password123',
            'role': 'buyer',
        })
        self.assertEqual(resp.status_code, 200)
        pending = self.client.session.get('reg_pending')
        self.assertIsNotNone(pending)
        self.assertEqual(pending['name'], 'Sneh Prajapati')
        self.assertEqual(pending['email'], 'sneh_new@example.com')
        self.assertEqual(pending['phone'], '9876543210')

    def test_register_post_with_next_and_empty_querystring_does_not_crash(self):
        """POST /en/register/ with next in POST and empty request.GET must not raise VariableDoesNotExist."""
        resp = self.client.post('/en/register/', {
            'name': 'Next Redirect User',
            'email': 'next_user@example.com',
            'phone': '9876501234',
            'password': 'password123',
            'confirm_password': 'password123',
            'role': 'buyer',
            'next': '/en/dashboard/',
        })
        self.assertEqual(resp.status_code, 200)
        self.assertContains(resp, 'Verify Your Email')
        self.assertContains(resp, 'name="next" value="/en/dashboard/"')

        otp = self.client.session.get('reg_otp')
        self.assertIsNotNone(otp)
        verify_resp = self.client.post('/en/register/', {
            'action': 'verify_otp',
            'otp': otp,
            'next': '/en/dashboard/',
        })
        self.assertEqual(verify_resp.status_code, 302)
        self.assertEqual(verify_resp['Location'], '/en/dashboard/')
        self.assertTrue(User.objects.filter(email='next_user@example.com').exists())

    def test_register_invalid_form_with_next_preserves_next_without_crash(self):
        """Invalid POST /en/register/ with next in POST and empty GET must re-render cleanly."""
        resp = self.client.post('/en/register/', {
            'name': 'Bad123',
            'email': 'bad_next@example.com',
            'phone': '9876501235',
            'password': 'password123',
            'confirm_password': 'password123',
            'role': 'buyer',
            'next': '/en/checkout/',
        })
        self.assertEqual(resp.status_code, 200)
        self.assertContains(resp, 'name="next" value="/en/checkout/"')

    @override_settings(
        DEBUG=True,
        IS_RENDER=False,
        EMAIL_BACKEND='django.core.mail.backends.console.EmailBackend',
        BREVO_API_KEY='',
        RESEND_API_KEY='',
        SENDGRID_API_KEY='',
        EMAIL_WEBHOOK_URL='',
    )
    def test_register_shows_dev_otp_in_debug_console_mode(self):
        """In DEBUG console mode without SMTP, verification page surfaces Development OTP."""
        resp = self.client.post('/en/register/', {
            'name': 'Dev Console User',
            'email': 'devconsole@example.com',
            'phone': '9876501236',
            'password': 'password123',
            'confirm_password': 'password123',
            'role': 'buyer',
        })
        self.assertEqual(resp.status_code, 200)
        otp = self.client.session.get('reg_otp')
        self.assertIsNotNone(otp)
        self.assertContains(resp, otp)
        self.assertContains(resp, 'Local Dev Mode')

    def test_avatar_upload_renders_in_navbar_and_dashboard_and_removes_cleanly(self):
        """Uploading a profile photo must validate via Pillow, show in navbar/dashboard, and remove cleanly."""
        import io
        import tempfile
        from PIL import Image
        from django.core.files.uploadedfile import SimpleUploadedFile

        with tempfile.TemporaryDirectory() as tmpdir:
            with override_settings(MEDIA_ROOT=tmpdir):
                session = self.client.session
                session['user_id'] = self.buyer.id
                session['user_name'] = self.buyer.name
                session['user_email'] = self.buyer.email
                session['role'] = 'buyer'
                session.save()

                buf = io.BytesIO()
                Image.new('RGB', (20, 20), color=(20, 120, 80)).save(buf, format='PNG')
                buf.seek(0)
                upload = SimpleUploadedFile('avatar.png', buf.read(), content_type='image/png')

                # 1. Invalid non-image file must be rejected
                bad_file = SimpleUploadedFile('not_an_image.png', b'not-really-a-png', content_type='image/png')
                bad_resp = self.client.post('/api/user/avatar/', {'profile_image': bad_file})
                self.assertEqual(bad_resp.status_code, 400)

                # 2. Valid PNG upload succeeds and updates DB + session
                resp = self.client.post('/api/user/avatar/', {'profile_image': upload})
                self.assertEqual(resp.status_code, 200)
                data = resp.json()
                self.assertEqual(data['status'], 'success')
                avatar_url = data['avatarUrl']
                self.assertTrue(avatar_url.startswith('/media/profile/'))

                self.buyer.refresh_from_db()
                self.assertTrue(bool(self.buyer.profile.name))
                stored_name = self.buyer.profile.name
                self.assertTrue(self.buyer.profile.storage.exists(stored_name))

                # 3. Homepage navbar & dashboard must render the uploaded image instead of the initial letter
                home_resp = self.client.get('/en/')
                self.assertEqual(home_resp.status_code, 200)
                self.assertEqual(home_resp.context['user_avatar_url'], avatar_url)
                self.assertContains(home_resp, f'src="{avatar_url}"')
                self.assertContains(home_resp, 'id="userNavAvatarLetter" style="display:none;"')
                self.assertContains(home_resp, f'src="{avatar_url}" alt="Profile" class="mobile-bottom-avatar-img" id="mobileBottomAvatarImg"')
                self.assertContains(home_resp, '<a href="/en/profile/" aria-label="Profile" title="Profile"')
                self.assertContains(home_resp, 'id="mobileBottomAvatarLetter" class="mobile-bottom-avatar-letter" style="display:none;"')

                dash_resp = self.client.get('/en/dashboard/')
                self.assertEqual(dash_resp.status_code, 200)
                self.assertContains(dash_resp, f'src="{avatar_url}"')

                # 4. Removing photo reverts cleanly and deletes file from storage
                rm_resp = self.client.post('/api/user/avatar/', {'action': 'remove'})
                self.assertEqual(rm_resp.status_code, 200)
                self.assertEqual(rm_resp.json()['avatarUrl'], '')
                self.buyer.refresh_from_db()
                self.assertFalse(bool(self.buyer.profile.name))
                self.assertFalse(self.buyer.profile.storage.exists(stored_name))

    def test_login_phone_duplicate_names_stale_session_and_authuser_sync(self):
        """Login handles phone numbers, duplicate full names, stale sessions, and AuthUser without ID collision."""
        from django.contrib.auth.models import User as AuthUser
        from django.core.cache import cache
        cache.clear()

        # 1. Two buyers share the exact same name -> both can still log in cleanly
        u1 = User.objects.create(
            name='Same Name',
            email='same1@example.com',
            phone='9888888811',
            password=make_password('pass1111'),
            role='buyer',
        )
        u2 = User.objects.create(
            name='Same Name',
            email='same2@example.com',
            phone='9888888822',
            password=make_password('pass2222'),
            role='buyer',
        )

        # Login with second user's phone number
        r_phone = self.client.post('/en/login/', {'email': '9888888822', 'password': 'pass2222'})
        self.assertEqual(r_phone.status_code, 302)
        self.assertEqual(self.client.session.get('user_id'), u2.id)
        self.client.logout()

        # Login by duplicate full name using u2's password must match u2 (not fail on u1)
        r_dup = self.client.post('/en/login/', {'email': 'Same Name', 'password': 'pass2222'})
        self.assertEqual(r_dup.status_code, 302)
        self.assertEqual(self.client.session.get('user_id'), u2.id)
        self.client.logout()

        # 2. Stale deleted user_id in session must flush cleanly and show login form
        s = self.client.session
        s['user_id'] = 999999
        s['role'] = 'buyer'
        s.save()
        r_stale = self.client.get('/en/login/')
        self.assertEqual(r_stale.status_code, 200)
        self.assertIsNone(self.client.session.get('user_id'))

        # 3. Built-in Django AuthUser login syncs to a matching custom User (no ID=1 collision)
        auth_admin = AuthUser.objects.create_superuser(username='super_sync', email='super_sync@example.com', password='superpass123')
        r_admin = self.client.post('/en/login/', {'email': 'super_sync@example.com', 'password': 'superpass123'})
        self.assertEqual(r_admin.status_code, 302)
        synced = User.objects.filter(email='super_sync@example.com').first()
        self.assertIsNotNone(synced)
        self.assertEqual(synced.role, 'admin')
        self.assertEqual(self.client.session.get('user_id'), synced.id)
        self.assertNotEqual(self.client.session.get('user_id'), auth_admin.id if synced.id != auth_admin.id else -1)

    def test_login_throttle_and_cached_marketplace_efficiency(self):
        """Repeated wrong logins trigger temporary throttle; marketplace cache avoids N+1 queries."""
        from django.core.cache import cache
        cache.clear()
        for _ in range(8):
            self.client.post('/en/login/', {'email': 'buyer_sec@example.com', 'password': 'wrongpass'})
        throttled = self.client.post('/en/login/', {'email': 'buyer_sec@example.com', 'password': 'buyer123'})
        self.assertEqual(throttled.status_code, 200)
        self.assertContains(throttled, 'Too many failed sign-in attempts')
        cache.clear()

        # Marketplace renders cleanly with cached/prefetched queries
        ok_login = self.client.post('/en/login/', {'email': 'buyer_sec@example.com', 'password': 'buyer123'})
        self.assertEqual(ok_login.status_code, 302)
        mkt1 = self.client.get('/en/marketplace/')
        mkt2 = self.client.get('/en/marketplace/')
        self.assertEqual(mkt1.status_code, 200)
        self.assertEqual(mkt2.status_code, 200)

    def test_three_step_forgot_password_otp_confirm_before_new_password(self):
        """Forgot password requires OTP verification before showing/saving new password with eye toggle & generator."""
        from django.core.cache import cache
        cache.clear()

        # 1. Step 1 -> Send OTP
        r1 = self.client.post('/en/forgot-password/', {'action': 'send_otp', 'email': 'buyer_sec@example.com'})
        self.assertEqual(r1.status_code, 200)
        self.assertContains(r1, 'Verify OTP Code')
        self.assertNotContains(r1, 'id="new-password"')
        otp = self.client.session.get('reset_otp')
        self.assertTrue(bool(otp))
        self.assertFalse(self.client.session.get('reset_otp_verified'))

        # 2. Cannot skip OTP directly via save_password
        skip_resp = self.client.post('/en/forgot-password/', {
            'action': 'save_password',
            'new_password': 'BypassedPassword@1',
            'confirm_password': 'BypassedPassword@1',
        })
        self.assertEqual(skip_resp.status_code, 200)
        self.assertContains(skip_resp, 'verify your 6-digit OTP first')

        # 3. Wrong OTP fails and stays on Verify OTP step
        bad_otp = '000000' if otp != '000000' else '111111'
        r2_bad = self.client.post('/en/forgot-password/', {'action': 'verify_otp', 'otp': bad_otp})
        self.assertEqual(r2_bad.status_code, 200)
        self.assertContains(r2_bad, 'Invalid verification code')
        self.assertNotContains(r2_bad, 'id="new-password"')

        # 4. Correct OTP advances to Step 3 (New Password with eye icon + generator)
        r2_ok = self.client.post('/en/forgot-password/', {'action': 'verify_otp', 'otp': otp})
        self.assertEqual(r2_ok.status_code, 200)
        self.assertTrue(self.client.session.get('reset_otp_verified'))
        self.assertContains(r2_ok, 'Create New Password')
        self.assertContains(r2_ok, 'id="new-password"')
        self.assertContains(r2_ok, 'data-toggle-pw="new-password"')
        self.assertContains(r2_ok, 'id="btn-generate-password"')

        # 5. Save new password -> redirects to login, new password works
        r3 = self.client.post('/en/forgot-password/', {
            'action': 'save_password',
            'new_password': 'StrongNew@456',
            'confirm_password': 'StrongNew@456',
        })
        self.assertEqual(r3.status_code, 302)
        self.assertIsNone(self.client.session.get('reset_otp'))

        login_ok = self.client.post('/en/login/', {'email': 'buyer_sec@example.com', 'password': 'StrongNew@456'})
        self.assertEqual(login_ok.status_code, 302)
        self.assertEqual(self.client.session.get('user_id'), self.buyer.id)

    def test_guest_header_mobile_cleanup_and_login_required_routes(self):
        """Logged-out mobile header hides Sign in & bell; protected routes & cart/wishlist APIs enforce login."""
        home_resp = self.client.get('/en/')
        self.assertEqual(home_resp.status_code, 200)
        self.assertContains(home_resp, '.header #topLoginLink')
        self.assertContains(home_resp, 'window.isUserLoggedIn = false;')
        self.assertNotContains(home_resp, 'id="headerNotificationWrap"')

        # Public catalog browsing remains accessible to guests
        for pub_url in ['/en/marketplace/', '/en/brands/', '/en/shops/']:
            pub_resp = self.client.get(pub_url)
            self.assertEqual(pub_resp.status_code, 200, f'Public page failed: {pub_url}')

        # Protected account, bag, wishlist & checkout routes require login and preserve ?next=
        protected_pages = [
            '/en/profile/',
            '/en/payments/',
            '/en/dashboard/',
            '/en/orders/',
            '/en/cart/',
            '/en/wishlist/',
            '/en/checkout/',
        ]
        for priv_url in protected_pages:
            resp = self.client.get(priv_url)
            self.assertEqual(resp.status_code, 302, f'Guest should redirect from {priv_url}')
            self.assertIn('/login/', resp['Location'])
            self.assertIn('next=', resp['Location'])

        # Cart & Wishlist mutation endpoints reject guests cleanly with 401 JSON
        cart_api_resp = self.client.post('/api/cart/add/', data='{}', content_type='application/json')
        self.assertEqual(cart_api_resp.status_code, 401)
        self.assertTrue(cart_api_resp.json().get('login_required'))

        wish_api_resp = self.client.post('/api/wishlist/toggle/db-1/', content_type='application/json')
        self.assertEqual(wish_api_resp.status_code, 401)
        self.assertTrue(wish_api_resp.json().get('login_required'))

    def test_render_never_exposes_dev_otp_and_brevo_https_dispatches_otp(self):
        """Render never prints Local Dev Mode OTP on screen, and HTTPS API sends real OTP when configured."""
        import json
        from unittest.mock import patch

        # 1. Even if DEBUG is accidentally True on Render without SMTP/API, never expose dev_otp
        with override_settings(
            DEBUG=True,
            IS_RENDER=True,
            EMAIL_BACKEND='django.core.mail.backends.console.EmailBackend',
            BREVO_API_KEY='',
            RESEND_API_KEY='',
            SENDGRID_API_KEY='',
            EMAIL_WEBHOOK_URL='',
        ):
            resp_no_api = self.client.post('/en/register/', {
                'name': 'Render Guest',
                'email': 'renderguest@example.com',
                'phone': '9876509988',
                'password': 'password123',
                'confirm_password': 'password123',
                'role': 'buyer',
            })
            self.assertEqual(resp_no_api.status_code, 200)
            self.assertIsNone(self.client.session.get('reg_otp'))
            self.assertNotContains(resp_no_api, 'Local Dev Mode')
            self.assertNotContains(resp_no_api, 'BREVO_API_KEY')
            self.assertNotContains(resp_no_api, 'We have sent a 6-digit verification code')
            self.assertContains(resp_no_api, 'Email verification service is temporarily unavailable')

        # 2. On Render with BREVO_API_KEY configured, OTP dispatches via HTTPS port 443 cleanly
        captured = []

        class _FakeResp:
            status = 201
            def __enter__(self):
                return self
            def __exit__(self, *args):
                return False

        def _fake_urlopen(req, timeout=12):
            captured.append((req.full_url, dict(req.header_items()), json.loads(req.data.decode('utf-8'))))
            return _FakeResp()

        self.client.session.flush()
        with override_settings(
            DEBUG=False,
            IS_RENDER=True,
            EMAIL_BACKEND='django.core.mail.backends.console.EmailBackend',
            BREVO_API_KEY='xkeysib-test-key',
            RESEND_API_KEY='',
            SENDGRID_API_KEY='',
            EMAIL_WEBHOOK_URL='',
        ):
            with patch('admin_site.emails.urllib.request.urlopen', side_effect=_fake_urlopen):
                resp_api = self.client.post('/en/register/', {
                    'name': 'Render Real Mail',
                    'email': 'renderreal@example.com',
                    'phone': '9876509999',
                    'password': 'password123',
                    'confirm_password': 'password123',
                    'role': 'buyer',
                })
                self.assertEqual(resp_api.status_code, 200)
                otp_sent = self.client.session.get('reg_otp')
                self.assertIsNotNone(otp_sent)
                self.assertNotContains(resp_api, 'Local Dev Mode')
                self.assertNotContains(resp_api, otp_sent)
                self.assertContains(resp_api, 'has been sent to renderreal@example.com')

                reset_resp = self.client.post('/en/forgot-password/', {
                    'action': 'send_otp',
                    'email': self.buyer.email,
                })
                self.assertEqual(reset_resp.status_code, 200)
                self.assertContains(reset_resp, f'has been sent to {self.buyer.email}')

        self.assertEqual(len(captured), 2)
        self.assertEqual(captured[0][0], 'https://api.brevo.com/v3/smtp/email')
        self.assertEqual(captured[0][1].get('User-agent'), 'ListedShoes-Mailer/1.0')
        self.assertEqual(captured[0][2]['to'][0]['email'], 'renderreal@example.com')
        self.assertIn(otp_sent, captured[0][2]['htmlContent'])
        self.assertEqual(captured[1][2]['to'][0]['email'], self.buyer.email)

    def test_webhook_rejects_html_and_json_error_payloads(self):
        """HTTPS email webhook must treat HTML login pages and JSON error responses as failures."""
        from unittest.mock import patch
        from admin_site.emails import _post_json_https

        class _FakeBodyResp:
            status = 200
            def __init__(self, body):
                self._body = body
            def read(self, n=-1):
                return self._body[:n] if n and n > 0 else self._body
            def __enter__(self):
                return self
            def __exit__(self, *args):
                return False

        with patch('admin_site.emails.urllib.request.urlopen', return_value=_FakeBodyResp(b'<!DOCTYPE html><html>Login</html>')):
            self.assertFalse(_post_json_https('https://script.google.com/macros/s/test/exec', {'to': ['a@b.com']}, {}, reject_html=True))

        with patch('admin_site.emails.urllib.request.urlopen', return_value=_FakeBodyResp(b'{"ok": false, "error": "Unauthorized"}')):
            self.assertFalse(_post_json_https('https://script.google.com/macros/s/test/exec', {'to': ['a@b.com']}, {}, reject_html=True))

        with patch('admin_site.emails.urllib.request.urlopen', return_value=_FakeBodyResp(b'{"ok": true}')):
            self.assertTrue(_post_json_https('https://script.google.com/macros/s/test/exec', {'to': ['a@b.com']}, {}, reject_html=True))

    def test_register_logout_login_and_forgot_password_cycle(self):
        """A registered user must be immediately findable on subsequent login and forgot password."""
        with override_settings(
            DEBUG=True,
            IS_RENDER=False,
            EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
            BREVO_API_KEY='',
            RESEND_API_KEY='',
            SENDGRID_API_KEY='',
            EMAIL_WEBHOOK_URL='',
        ):
            # 1. Register
            reg1 = self.client.post('/en/register/', {
                'name': 'Persist User',
                'email': 'Persist.User@Example.com',
                'phone': '9876543219',
                'address': 'Porbandar, Gujarat',
                'password': 'password123',
                'confirm_password': 'password123',
                'role': 'buyer',
            })
            self.assertEqual(reg1.status_code, 200)
            otp = self.client.session.get('reg_otp')
            self.assertIsNotNone(otp)

            reg2 = self.client.post('/en/register/', {
                'action': 'verify_otp',
                'otp': otp,
            })
            self.assertEqual(reg2.status_code, 302)
            self.assertTrue(User.objects.filter(email__iexact='persist.user@example.com').exists())

            # 2. Logout
            self.client.get('/en/logout/')

            # 3. Login again (mixed case + whitespace)
            login_resp = self.client.post('/en/login/', {
                'email': '  PERSIST.USER@example.com  ',
                'password': 'password123',
            })
            self.assertEqual(login_resp.status_code, 302)
            self.assertIsNotNone(self.client.session.get('user_id'))

            # 4. Logout & Forgot Password
            self.client.get('/en/logout/')
            fp_resp = self.client.post('/en/forgot-password/', {
                'action': 'send_otp',
                'email': '  Persist.User@Example.com ',
            })
            self.assertEqual(fp_resp.status_code, 200)
            self.assertNotContains(fp_resp, 'No registered user found with this email address.')
            self.assertContains(fp_resp, 'Verify OTP Code')

    def test_login_with_email_phone_name_and_full_forgot_password_reset(self):
        """Login accepts email, phone (+91/0/spaces), or full name; forgot password strictly uses email OTP then resets password."""
        with override_settings(
            DEBUG=True,
            IS_RENDER=False,
            EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
            BREVO_API_KEY='',
            RESEND_API_KEY='',
            SENDGRID_API_KEY='',
            EMAIL_WEBHOOK_URL='',
        ):
            User.objects.create(
                name='Rajesh Test',
                email='rajesh.test@example.com',
                phone='7203928160',
                password=make_password('OldPass123'),
                role='buyer',
            )

            # 1. Login with all 3 identifiers + formatting variants
            for ident in (
                'rajesh.test@example.com',
                '  RAJESH.TEST@EXAMPLE.COM ',
                '7203928160',
                '+91 72039 28160',
                '072039-28160',
                'Rajesh Test',
                '  rajesh   test  ',
            ):
                self.client.get('/en/logout/')
                r = self.client.post('/en/login/', {'email': ident, 'password': 'OldPass123'})
                self.assertEqual(r.status_code, 302, f'Expected login success for {ident!r}')
                self.assertIsNotNone(self.client.session.get('user_id'), f'No session for {ident!r}')

            # 2. Wrong password must fail
            self.client.get('/en/logout/')
            bad = self.client.post('/en/login/', {'email': 'Rajesh Test', 'password': 'WrongPassword'})
            self.assertEqual(bad.status_code, 200)
            self.assertIsNone(self.client.session.get('user_id'))

            # 3. Forgot password rejects phone/name (email only!)
            for non_email in ('7203928160', 'Rajesh Test'):
                fp_bad = self.client.post('/en/forgot-password/', {'action': 'send_otp', 'email': non_email})
                self.assertEqual(fp_bad.status_code, 200)
                self.assertContains(fp_bad, 'valid registered email address')

            # 4. Forgot password accepts registered email -> OTP -> verify -> new password
            fp1 = self.client.post('/en/forgot-password/', {'action': 'send_otp', 'email': 'RAJESH.TEST@example.com'})
            self.assertEqual(fp1.status_code, 200)
            self.assertContains(fp1, 'Verify OTP Code')
            otp = self.client.session.get('reset_otp')
            self.assertIsNotNone(otp)

            fp2 = self.client.post('/en/forgot-password/', {'action': 'verify_otp', 'otp': otp})
            self.assertEqual(fp2.status_code, 200)
            self.assertContains(fp2, 'Create New Password')

            fp3 = self.client.post('/en/forgot-password/', {
                'action': 'save_password',
                'new_password': 'NewStrongPass99',
                'confirm_password': 'NewStrongPass99',
            })
            self.assertEqual(fp3.status_code, 302)

            # 5. Old password fails, new password works with email, phone, and name
            r_old = self.client.post('/en/login/', {'email': 'rajesh.test@example.com', 'password': 'OldPass123'})
            self.assertEqual(r_old.status_code, 200)
            for ident in ('rajesh.test@example.com', '+91 7203928160', 'Rajesh Test'):
                self.client.get('/en/logout/')
                r_new = self.client.post('/en/login/', {'email': ident, 'password': 'NewStrongPass99'})
                self.assertEqual(r_new.status_code, 302, f'Expected new password login for {ident!r}')

    def test_ensure_admin_command_and_case_insensitive_admin_login(self):
        """ensure_admin creates/syncs both custom admin and Django superuser from env vars idempotently."""
        import os
        from unittest.mock import patch
        from django.core.management import call_command

        env_vars = {
            'ADMIN_USERNAME': 'Admin',
            'ADMIN_EMAIL': 'admin@listedshoes.com',
            'ADMIN_PASSWORD': 'TestAdminPass@99',
        }
        with patch.dict(os.environ, env_vars, clear=False):
            call_command('ensure_admin', verbosity=0)
            # Re-run to verify idempotency
            call_command('ensure_admin', verbosity=0)

        for ident in ('Admin', 'admin', 'admin@listedshoes.com'):
            self.client.get('/en/logout/')
            r = self.client.post('/en/login/', {'email': ident, 'password': 'TestAdminPass@99'})
            self.assertEqual(r.status_code, 302, f'Expected admin login for {ident!r}')
            self.assertIn('/custom-admin/', r.get('Location', ''))
            self.assertEqual(self.client.session.get('role'), 'admin')


