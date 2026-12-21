"""
TREADY SHOES - LUXURY FOOTWEAR EMAIL NOTIFICATION SERVICE
Handles responsive HTML email dispatches for:
1. Customer Order Confirmation & Tax Invoice Link
2. Security Password Reset OTP verification
"""

import base64
import html
import json
import logging
import urllib.error
import urllib.request
from email.utils import parseaddr
from django.conf import settings
from django.core.mail import EmailMultiAlternatives

logger = logging.getLogger(__name__)


def has_real_email_provider():
    """Return True if an HTTPS Email API or non-console Django email backend is configured."""
    if any(
        getattr(settings, key, '').strip()
        for key in ('BREVO_API_KEY', 'RESEND_API_KEY', 'SENDGRID_API_KEY', 'EMAIL_WEBHOOK_URL')
    ):
        return True
    backend = getattr(settings, 'EMAIL_BACKEND', '') or ''
    return not backend.endswith('console.EmailBackend')


def _post_json_https(url, payload, headers, timeout=15, reject_html=False):
    """Send a JSON POST request over HTTPS (port 443) and return True on 2xx response."""
    data = json.dumps(payload).encode('utf-8')
    req_headers = {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'User-Agent': 'ListedShoes-Mailer/1.0',
    }
    req_headers.update(headers or {})
    req = urllib.request.Request(url, data=data, headers=req_headers, method='POST')
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            status_code = getattr(resp, 'status', 200)
            if reject_html and hasattr(resp, 'read'):
                body_bytes = resp.read(2048) or b''
                body_text = body_bytes.decode('utf-8', 'ignore').lstrip()
                lower_text = body_text.lower()
                if lower_text.startswith('<!doctype html') or lower_text.startswith('<html'):
                    logger.warning(f'Webhook {url} returned HTML login/error page instead of JSON; ensure access is set to Anyone.')
                    return False
                if body_text.startswith('{'):
                    try:
                        parsed = json.loads(body_text)
                        if isinstance(parsed, dict) and (
                            parsed.get('ok') is False
                            or parsed.get('success') is False
                            or str(parsed.get('status', '')).lower() == 'error'
                        ):
                            logger.warning(f'Webhook {url} reported failure: {parsed.get("error") or parsed.get("message") or parsed}')
                            return False
                    except Exception:
                        pass
            return 200 <= status_code < 300
    except urllib.error.HTTPError as http_err:
        err_body = ''
        try:
            err_body = http_err.read().decode('utf-8', 'ignore')[:400]
        except Exception:
            pass
        logger.warning(f'HTTPS email API HTTP {http_err.code} from {url}: {err_body}')
        raise


def _serialize_attachments(attachments):
    """Convert EmailMultiAlternatives attachment tuples into JSON-safe descriptors."""
    items = []
    for att in attachments or []:
        if not isinstance(att, (tuple, list)) or len(att) < 2:
            continue
        fname, content = att[0], att[1]
        mimetype = att[2] if len(att) > 2 else 'application/octet-stream'
        raw_bytes = content.encode('utf-8') if isinstance(content, str) else bytes(content)
        items.append({
            'name': fname,
            'content': base64.b64encode(raw_bytes).decode('ascii'),
            'type': mimetype,
        })
    return items


def _send_via_https_api(subject, plain_content, html_content, from_email, recipients, reply_to=None, attachments=None):
    """Try configured HTTPS email providers (Brevo, Resend, SendGrid, or custom webhook)."""
    sender_name, sender_addr = parseaddr(from_email or '')
    if not sender_addr:
        sender_addr = getattr(settings, 'EMAIL_HOST_USER', '') or 'rajeshlagdhir07@gmail.com'
    sender_name = sender_name or 'Tready Shoes'
    formatted_from = f'{sender_name} <{sender_addr}>'
    to_list = [r.strip() for r in (recipients or []) if r and '@' in r]
    if not to_list:
        return False

    reply_addr = ''
    if reply_to:
        _, parsed_reply = parseaddr(reply_to[0] if isinstance(reply_to, (list, tuple)) else str(reply_to))
        reply_addr = parsed_reply

    encoded_attachments = _serialize_attachments(attachments)

    # 1. Brevo Transactional Email API (HTTPS port 443)
    brevo_key = getattr(settings, 'BREVO_API_KEY', '').strip()
    if brevo_key:
        try:
            payload = {
                'sender': {'name': sender_name, 'email': sender_addr},
                'to': [{'email': addr} for addr in to_list],
                'subject': subject,
                'htmlContent': html_content or f'<pre>{html.escape(plain_content or "")}</pre>',
                'textContent': plain_content or '',
            }
            if reply_addr:
                payload['replyTo'] = {'email': reply_addr}
            if encoded_attachments:
                payload['attachment'] = [
                    {'name': a['name'], 'content': a['content']} for a in encoded_attachments
                ]
            if _post_json_https('https://api.brevo.com/v3/smtp/email', payload, {'api-key': brevo_key}):
                return True
        except Exception as exc:
            logger.warning(f'Brevo HTTPS email failed: {exc}')

    # 2. Resend Email API (HTTPS port 443)
    resend_key = getattr(settings, 'RESEND_API_KEY', '').strip()
    if resend_key:
        try:
            payload = {
                'from': formatted_from,
                'to': to_list,
                'subject': subject,
                'html': html_content or f'<pre>{html.escape(plain_content or "")}</pre>',
                'text': plain_content or '',
            }
            if reply_addr:
                payload['reply_to'] = reply_addr
            if encoded_attachments:
                payload['attachments'] = [
                    {'filename': a['name'], 'content': a['content']} for a in encoded_attachments
                ]
            if _post_json_https('https://api.resend.com/emails', payload, {'Authorization': f'Bearer {resend_key}'}):
                return True
        except Exception as exc:
            logger.warning(f'Resend HTTPS email failed: {exc}')

    # 3. SendGrid v3 Mail API (HTTPS port 443)
    sg_key = getattr(settings, 'SENDGRID_API_KEY', '').strip()
    if sg_key:
        try:
            content_blocks = []
            if plain_content:
                content_blocks.append({'type': 'text/plain', 'value': plain_content})
            if html_content:
                content_blocks.append({'type': 'text/html', 'value': html_content})
            payload = {
                'personalizations': [{'to': [{'email': addr} for addr in to_list]}],
                'from': {'email': sender_addr, 'name': sender_name},
                'subject': subject,
                'content': content_blocks or [{'type': 'text/plain', 'value': subject}],
            }
            if reply_addr:
                payload['reply_to'] = {'email': reply_addr}
            if encoded_attachments:
                payload['attachments'] = [
                    {'content': a['content'], 'type': a['type'], 'filename': a['name']}
                    for a in encoded_attachments
                ]
            if _post_json_https('https://api.sendgrid.com/v3/mail/send', payload, {'Authorization': f'Bearer {sg_key}'}):
                return True
        except Exception as exc:
            logger.warning(f'SendGrid HTTPS email failed: {exc}')

    # 4. Custom HTTPS Email Webhook (e.g. Google Apps Script Gmail relay on Render Free Tier)
    webhook_url = getattr(settings, 'EMAIL_WEBHOOK_URL', '').strip()
    if webhook_url:
        try:
            payload = {
                'secret': getattr(settings, 'EMAIL_WEBHOOK_SECRET', '').strip(),
                'from_email': formatted_from,
                'to': to_list,
                'subject': subject,
                'text': plain_content or '',
                'html': html_content or '',
                'reply_to': reply_addr,
            }
            if _post_json_https(webhook_url, payload, {}, reject_html=True):
                return True
        except Exception as exc:
            logger.warning(f'Webhook HTTPS email failed: {exc}')

    return False


def _dispatch_email_message(msg, html_content=''):
    """Deliver an EmailMultiAlternatives via test locmem, HTTPS Email API, or SMTP/console backend."""
    backend = getattr(settings, 'EMAIL_BACKEND', '') or ''
    if backend.endswith('locmem.EmailBackend'):
        msg.send(fail_silently=False)
        return True

    if _send_via_https_api(
        subject=msg.subject,
        plain_content=msg.body,
        html_content=html_content,
        from_email=msg.from_email,
        recipients=msg.to,
        reply_to=getattr(msg, 'reply_to', None),
        attachments=getattr(msg, 'attachments', None),
    ):
        return True

    if backend.endswith('console.EmailBackend'):
        # In production / Render, console backend does not deliver real mail to users.
        if getattr(settings, 'IS_RENDER', False) or not settings.DEBUG:
            return False
        msg.send(fail_silently=False)
        return True

    try:
        msg.send(fail_silently=False)
        return True
    except Exception as smtp_err:
        if getattr(settings, 'IS_RENDER', False):
            logger.error(
                f'SMTP delivery failed on Render ({smtp_err}). Note: Render Free Tier blocks outbound SMTP ports 25/465/587; '
                'configure BREVO_API_KEY or EMAIL_WEBHOOK_URL (HTTPS port 443) instead.'
            )
        raise


def send_order_confirmation_email(order, domain="127.0.0.1:8000"):
    """
    Send a luxury-branded, responsive HTML order confirmation email to the customer.
    Includes itemized breakdown, shipping details, and direct PDF invoice download link.
    """
    recipient = (order.email or '').strip()
    if not recipient or '@' not in recipient:
        logger.info(f"Order #{order.order_id} has no valid customer email. Skipping email dispatch.")
        return False

    subject = f"Order Confirmed: #{order.order_id} - Tready Shoes Luxury Marketplace"
    from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', None) or getattr(settings, 'EMAIL_HOST_USER', '')

    # Construct line items HTML
    items_html = ""
    for item in order.items.all():
        img_url = item.image or "https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=400&q=80"
        item_total = float(item.price) * int(item.quantity)
        items_html += f"""
        <tr style="border-bottom: 1px solid #e5e7eb;">
            <td style="padding: 12px 0; vertical-align: middle;">
                <table cellpadding="0" cellspacing="0" border="0">
                    <tr>
                        <td style="width: 54px; vertical-align: middle;">
                            <img src="{img_url}" alt="{item.name}" width="50" height="50" style="border-radius: 6px; object-fit: cover; display: block; border: 1px solid #e5e7eb;" />
                        </td>
                        <td style="padding-left: 12px; vertical-align: middle;">
                            <div style="font-weight: 700; font-size: 14px; color: #111827;">{item.name}</div>
                            <div style="font-size: 12px; color: #6b7280; margin-top: 2px;">{item.brand} &middot; Size: {item.size} &middot; Qty: {item.quantity}</div>
                        </td>
                    </tr>
                </table>
            </td>
            <td style="padding: 12px 0; text-align: right; vertical-align: middle; font-weight: 700; font-size: 14px; color: #111827;">
                &#8377;{item_total:,.2f}
            </td>
        </tr>
        """

    # Format dates and financial values
    order_date = order.created_at.strftime('%d %B %Y, %I:%M %p')
    subtotal = float(order.subtotal)
    shipping_val = "FREE" if float(order.shipping) == 0 else f"&#8377;{float(order.shipping):,.2f}"
    discount_html = ""
    if float(order.discount) > 0:
        discount_html = f"""
        <tr>
            <td style="padding: 4px 0; color: #059669; font-size: 13px;">Promo Discount:</td>
            <td style="padding: 4px 0; text-align: right; color: #059669; font-weight: 700; font-size: 13px;">-&#8377;{float(order.discount):,.2f}</td>
        </tr>
        """

    total_amount = float(order.total)
    orders_url = f"http://{domain}/en/orders/"
    invoice_url = f"http://{domain}/orders/{order.order_id}/invoice/"

    # Mention attached invoice in email
    invoice_attachment_note = f"""
    <div style="background-color: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; padding: 12px 16px; margin-bottom: 24px; display: flex; align-items: center;">
        <span style="font-size: 20px; margin-right: 12px;">&#128206;</span>
        <div style="font-size: 13px; color: #065f46; line-height: 1.4;">
            <strong>Official Tax Invoice Attached:</strong> A GST-compliant PDF copy (<code>ListedShoes_Invoice_{order.order_id}.pdf</code>) is attached to this email for your records.
        </div>
    </div>
    """

    # Insert note right before Action Buttons in html_content
    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Order Confirmation - Tready Shoes</title>
    </head>
    <body style="margin: 0; padding: 0; background-color: #f3f4f6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #111827;">
        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f3f4f6; padding: 30px 15px;">
            <tr>
                <td align="center">
                    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 600px; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05); border: 1px solid #e5e7eb;">
                        
                        <!-- Header Banner -->
                        <tr>
                            <td style="background-color: #1b261d; padding: 32px 30px; text-align: center;">
                                <div style="font-size: 24px; font-weight: 900; letter-spacing: 2px; color: #ffffff; margin-bottom: 6px;">TREADY SHOES</div>
                                <div style="font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 1.5px; color: #10b981;">Authentication Guaranteed &middot; Escrow Secured</div>
                            </td>
                        </tr>

                        <!-- Body Content -->
                        <tr>
                            <td style="padding: 32px 30px;">
                                <h1 style="font-size: 20px; font-weight: 800; color: #111827; margin: 0 0 10px 0;">Order Confirmed, {order.full_name}! &#127881;</h1>
                                <p style="font-size: 14px; color: #4b5563; line-height: 1.6; margin: 0 0 24px 0;">
                                    Thank you for choosing Tready Shoes. Your sneaker order <strong>#{order.order_id}</strong> has been successfully placed and received by our authentication vault specialists.
                                </p>

                                <!-- Order Metadata Card -->
                                <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f9fafb; border-radius: 8px; border: 1px solid #e5e7eb; padding: 16px; margin-bottom: 24px;">
                                    <tr>
                                        <td width="50%" style="font-size: 12px; color: #6b7280; padding-bottom: 8px;">Order Reference:</td>
                                        <td width="50%" style="font-size: 13px; font-weight: 700; color: #111827; text-align: right; padding-bottom: 8px;">#{order.order_id}</td>
                                    </tr>
                                    <tr>
                                        <td style="font-size: 12px; color: #6b7280; padding-bottom: 8px;">Order Date:</td>
                                        <td style="font-size: 12px; font-weight: 600; color: #111827; text-align: right; padding-bottom: 8px;">{order_date}</td>
                                    </tr>
                                    <tr>
                                        <td style="font-size: 12px; color: #6b7280; padding-bottom: 8px;">Payment Mode:</td>
                                        <td style="font-size: 12px; font-weight: 600; color: #111827; text-align: right; padding-bottom: 8px;">{order.payment_method}</td>
                                    </tr>
                                    <tr>
                                        <td style="font-size: 12px; color: #6b7280;">Payment Status:</td>
                                        <td style="font-size: 12px; font-weight: 700; color: #059669; text-align: right;">{order.payment_status}</td>
                                    </tr>
                                </table>

                                <!-- Items Section -->
                                <h2 style="font-size: 15px; font-weight: 800; color: #111827; margin: 0 0 12px 0; text-transform: uppercase; letter-spacing: 0.5px;">Items in Your Order</h2>
                                <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 20px;">
                                    {items_html}
                                </table>

                                <!-- Financial Breakdown -->
                                <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top: 1.5px solid #e5e7eb; padding-top: 14px; margin-bottom: 24px;">
                                    <tr>
                                        <td style="padding: 4px 0; color: #6b7280; font-size: 13px;">Items Subtotal:</td>
                                        <td style="padding: 4px 0; text-align: right; color: #111827; font-weight: 600; font-size: 13px;">&#8377;{subtotal:,.2f}</td>
                                    </tr>
                                    {discount_html}
                                    <tr>
                                        <td style="padding: 4px 0; color: #6b7280; font-size: 13px;">Insured Express Shipping:</td>
                                        <td style="padding: 4px 0; text-align: right; color: #111827; font-weight: 600; font-size: 13px;">{shipping_val}</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 10px 0 0 0; color: #111827; font-size: 16px; font-weight: 800;">Total Paid (Incl. GST):</td>
                                        <td style="padding: 10px 0 0 0; text-align: right; color: #1b261d; font-size: 18px; font-weight: 900;">&#8377;{total_amount:,.2f}</td>
                                    </tr>
                                </table>

                                <!-- Delivery Address Card -->
                                <div style="background-color: #f9fafb; border-radius: 8px; border: 1px solid #e5e7eb; padding: 16px; margin-bottom: 24px;">
                                    <div style="font-size: 12px; font-weight: 700; color: #6b7280; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 6px;">Shipping & Delivery Destination</div>
                                    <div style="font-size: 14px; font-weight: 700; color: #111827;">{order.full_name} ({order.phone})</div>
                                    <div style="font-size: 13px; color: #4b5563; line-height: 1.5; margin-top: 2px;">
                                        {order.address_line}<br/>
                                        {order.city}, {order.state} - {order.pincode}
                                    </div>
                                </div>

                                {invoice_attachment_note}

                                <!-- Action Buttons -->
                                <table width="100%" cellpadding="0" cellspacing="0" border="0" style="text-align: center; margin-bottom: 20px;">
                                    <tr>
                                        <td align="center">
                                            <a href="{orders_url}?track={order.order_id}" target="_blank" style="display: inline-block; background-color: #1b261d; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 700; padding: 12px 24px; border-radius: 6px; margin: 4px;">
                                                &#128666; Track Order Shipment
                                            </a>
                                            <a href="{invoice_url}" target="_blank" style="display: inline-block; background-color: #059669; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 700; padding: 12px 24px; border-radius: 6px; margin: 4px;">
                                                &#128196; Download PDF Invoice
                                            </a>
                                        </td>
                                    </tr>
                                </table>

                            </td>
                        </tr>

                        <!-- Footer -->
                        <tr>
                            <td style="background-color: #f9fafb; border-top: 1px solid #e5e7eb; padding: 24px 30px; text-align: center; font-size: 11.5px; color: #9ca3af; line-height: 1.6;">
                                <p style="margin: 0 0 6px 0;">
                                    Questions regarding authentication or delivery? Contact our 24/7 concierge at <a href="mailto:support@listedshoes.com" style="color: #059669; text-decoration: none; font-weight: 600;">support@listedshoes.com</a>.
                                </p>
                                <p style="margin: 0;">
                                    &copy; 2026 Tready Shoes Marketplace Pvt Ltd. All rights reserved.
                                </p>
                            </td>
                        </tr>

                    </table>
                </td>
            </tr>
        </table>
    </body>
    </html>
    """

    plain_content = f"""
    TREADY SHOES - ORDER CONFIRMATION
    ========================================
    Order ID: #{order.order_id}
    Order Date: {order_date}
    Customer: {order.full_name}
    Total Amount: INR {total_amount:,.2f}
    Payment Mode: {order.payment_method} ({order.payment_status})

    Shipping Address:
    {order.address_line}, {order.city}, {order.state} - {order.pincode}

    Note: An official PDF Invoice (ListedShoes_Invoice_{order.order_id}.pdf) has been attached to this email.

    Track your Order:
    {orders_url}?track={order.order_id}

    Download Invoice online:
    {invoice_url}

    Thank you for shopping on Tready Shoes!
    Support: support@listedshoes.com
    """

    try:
        msg = EmailMultiAlternatives(subject, plain_content, from_email, [recipient])
        msg.attach_alternative(html_content, "text/html")

        # Generate and attach actual PDF invoice directly
        try:
            from admin_site.invoice_generator import generate_invoice_pdf
            pdf_bytes = generate_invoice_pdf(order)
            if pdf_bytes:
                filename = f"ListedShoes_Invoice_{order.order_id}.pdf"
                msg.attach(filename, pdf_bytes, "application/pdf")
                logger.info(f"Attached PDF invoice ({len(pdf_bytes)} bytes) to confirmation email for #{order.order_id}")
        except Exception as pdf_err:
            logger.warning(f"Failed to generate/attach PDF invoice for #{order.order_id}: {pdf_err}")

        if _dispatch_email_message(msg, html_content):
            logger.info(f"Order confirmation email sent successfully to {recipient} for Order #{order.order_id}")
            return True
        return False
    except Exception as e:
        logger.warning(f"Could not send order confirmation email to {recipient}: {str(e)}")
        return False


def send_order_status_update_email(order, new_status, domain="127.0.0.1:8000"):
    """
    Send a luxury status-update email to the customer whenever the order advances:
    Processing (in vault) -> Dispatched (in transit) -> Delivered / Cancelled / Returned.
    Includes milestone progress, courier AWB tracking link, and attached PDF invoice.
    """
    recipient = (order.email or '').strip()
    if not recipient or '@' not in recipient:
        logger.info(f"Order #{order.order_id} has no valid customer email. Skipping status email dispatch.")
        return False

    from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', None) or getattr(settings, 'EMAIL_HOST_USER', '')

    # Status configuration: color, icon, badge title, and customer-facing message
    status_config = {
        'Confirmed': {
            'subject': f"Order Confirmed: #{order.order_id} - Tready Shoes",
            'badge': "ORDER CONFIRMED",
            'color': "#059669",
            'bg': "#d1fae5",
            'icon': "&#9989;",
            'headline': f"Your Order #{order.order_id} is Confirmed!",
            'message': (
                f"Great news! Your order #{order.order_id} has been confirmed by our Tready Shoes team. "
                "We are preparing your pair to move into our authentication vault for quality & authenticity inspection."
            ),
            'next_step': "You will receive another email update as soon as your order enters Processing and Dispatch."
        },
        'Processing': {
            'subject': f"Order Update: #{order.order_id} is Now in Authentication Vault",
            'badge': "VAULT VERIFICATION & PROCESSING",
            'color': "#d97706",
            'bg': "#fef3c7",
            'icon': "&#9881;",
            'headline': "Your Shoes are Being Verified in our Vault!",
            'message': (
                "Your sneakers have moved into our authentication vault. Our sneakerheads and verified authenticators "
                "are performing a 12-point inspection (stitching, box label, UV check, and materials) before packaging."
            ),
            'next_step': "Once authentication is certified, your package will be sealed and handed to our insured courier."
        },
        'Dispatched': {
            'subject': f"Shipment Dispatched: #{order.order_id} is On Its Way!",
            'badge': "DISPATCHED & IN TRANSIT",
            'color': "#2563eb",
            'bg': "#dbeafe",
            'icon': "&#128666;",
            'headline': "Your Authentic Sneakers Have Dispatched!",
            'message': (
                "Great news! Your pair has cleared vault authentication and has been dispatched with our express "
                "courier partner. You can track its journey in real-time right to your doorstep."
            ),
            'next_step': "Please ensure someone is available at the delivery address to receive and sign for the package."
        },
        'Delivered': {
            'subject': f"Order Delivered: #{order.order_id} has Arrived!",
            'badge': "DELIVERED SUCCESSFULLY",
            'color': "#059669",
            'bg': "#d1fae5",
            'icon': "&#9989;",
            'headline': "Enjoy Your New Kicks!",
            'message': (
                "Our courier partner has confirmed that your package for Order #{order.order_id} has been delivered. "
                "We hope you love your sneakers! Every pair remains backed by Tready Shoes Buyer Protection."
            ),
            'next_step': "You have a 48-hour inspection window to request a return or size exchange if needed."
        },
        'Cancelled': {
            'subject': f"Order Cancelled: #{order.order_id}",
            'badge': "ORDER CANCELLED",
            'color': "#dc2626",
            'bg': "#fee2e2",
            'icon': "&#10060;",
            'headline': "Order #{order.order_id} Has Been Cancelled",
            'message': (
                f"Your order #{order.order_id} has been cancelled. "
                + (f"Reason provided: {order.cancellation_reason}. " if order.cancellation_reason else "")
                + "If you made an online payment, a full refund has been initiated to your original payment method."
            ),
            'next_step': "Refunds typically reflect in your bank account or UPI within 3-5 business days."
        },
        'Return Requested': {
            'subject': f"Return Request Received: #{order.order_id}",
            'badge': "RETURN IN PROCESS",
            'color': "#7c3aed",
            'bg': "#ede9fe",
            'icon': "&#128260;",
            'headline': "Return Request Registered",
            'message': (
                f"We received your return request for Order #{order.order_id}. "
                + (f"Reason: {order.return_reason}. " if order.return_reason else "")
                + "Our logistics team is scheduling a doorstep reverse pickup."
            ),
            'next_step': "Please keep the shoes in original box with all authentication tags intact."
        },
        'Returned': {
            'subject': f"Return Completed: #{order.order_id}",
            'badge': "RETURN COMPLETED & REFUNDED",
            'color': "#4b5563",
            'bg': "#f3f4f6",
            'icon': "&#128230;",
            'headline': "Return Inspection Complete",
            'message': (
                f"The returned item for Order #{order.order_id} has arrived at our warehouse and passed inspection. "
                "Your refund has been released."
            ),
            'next_step': "We hope to see you back on Tready Shoes soon!"
        }
    }

    cfg = status_config.get(new_status, {
        'subject': f"Order Update: #{order.order_id} is now {new_status}",
        'badge': new_status.upper(),
        'color': "#1b261d",
        'bg': "#e5e7eb",
        'icon': "&#128276;",
        'headline': f"Order #{order.order_id} Status: {new_status}",
        'message': f"The status of your footwear order has been updated to {new_status}.",
        'next_step': "Track live progress on your account dashboard."
    })

    subject = cfg['subject']
    track_url = f"http://{domain}/en/orders/?track={order.order_id}"
    invoice_url = f"http://{domain}/orders/{order.order_id}/invoice/"

    # Tracking block (courier partner and AWB)
    courier_html = ""
    courier_plain = ""
    if order.courier_partner or order.tracking_number:
        courier_name = order.courier_partner or "Blue Dart Express"
        awb_num = order.tracking_number or "LS-AWB-PENDING"
        courier_html = f"""
        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f8fafc; border-radius: 8px; border: 1.5px dashed #94a3b8; padding: 16px; margin-bottom: 24px;">
            <tr>
                <td width="50%" style="font-size: 12px; color: #64748b; padding-bottom: 6px;">Courier Partner:</td>
                <td width="50%" style="font-size: 13px; font-weight: 700; color: #0f172a; text-align: right; padding-bottom: 6px;">{courier_name}</td>
            </tr>
            <tr>
                <td style="font-size: 12px; color: #64748b;">Waybill / AWB Number:</td>
                <td style="font-size: 13px; font-weight: 800; font-family: monospace; color: #2563eb; text-align: right;">{awb_num}</td>
            </tr>
        </table>
        """
        courier_plain = f"""
    Courier Partner: {courier_name}
    Waybill (AWB): {awb_num}
        """

    # Line items summary
    items_list_html = ""
    for it in order.items.all():
        img_url = it.image or "https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=400&q=80"
        items_list_html += f"""
        <tr>
            <td style="padding: 8px 0; width: 44px; vertical-align: middle;">
                <img src="{img_url}" width="40" height="40" style="border-radius: 6px; object-fit: cover; display: block; border: 1px solid #e5e7eb;" />
            </td>
            <td style="padding: 8px 12px; vertical-align: middle;">
                <div style="font-weight: 700; font-size: 13px; color: #111827;">{it.name}</div>
                <div style="font-size: 11.5px; color: #6b7280;">Size: UK {it.size} &middot; Qty: {it.quantity}</div>
            </td>
            <td style="padding: 8px 0; text-align: right; vertical-align: middle; font-weight: 700; font-size: 13px; color: #111827;">
                &#8377;{(float(it.price) * int(it.quantity)):,.2f}
            </td>
        </tr>
        """

    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>{subject}</title>
    </head>
    <body style="margin: 0; padding: 0; background-color: #f3f4f6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #111827;">
        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f3f4f6; padding: 30px 15px;">
            <tr>
                <td align="center">
                    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 600px; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05); border: 1px solid #e5e7eb;">
                        
                        <!-- Header Banner -->
                        <tr>
                            <td style="background-color: #1b261d; padding: 28px 30px; text-align: center;">
                                <div style="font-size: 22px; font-weight: 900; letter-spacing: 2px; color: #ffffff; margin-bottom: 4px;">TREADY SHOES</div>
                                <div style="font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 1.5px; color: #10b981;">Authenticity Verified &middot; Live Tracking</div>
                            </td>
                        </tr>

                        <!-- Status Badge Strip -->
                        <tr>
                            <td style="background-color: {cfg['bg']}; padding: 14px 30px; text-align: center; border-bottom: 1px solid #e5e7eb;">
                                <span style="display: inline-block; font-size: 12px; font-weight: 800; letter-spacing: 1px; color: {cfg['color']}; text-transform: uppercase;">
                                    {cfg['icon']} {cfg['badge']}
                                </span>
                            </td>
                        </tr>

                        <!-- Body Content -->
                        <tr>
                            <td style="padding: 32px 30px;">
                                <h1 style="font-size: 20px; font-weight: 800; color: #111827; margin: 0 0 10px 0;">{cfg['headline']}</h1>
                                <p style="font-size: 14px; color: #4b5563; line-height: 1.6; margin: 0 0 20px 0;">
                                    Hello <strong>{order.full_name}</strong>,
                                    <br/><br/>
                                    {cfg['message']}
                                </p>

                                {courier_html}

                                <!-- Next Steps Card -->
                                <div style="background-color: #f9fafb; border-left: 4px solid {cfg['color']}; padding: 14px 16px; border-radius: 4px; margin-bottom: 24px;">
                                    <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: #6b7280; margin-bottom: 4px;">What Happens Next?</div>
                                    <div style="font-size: 13px; color: #374151; line-height: 1.5;">{cfg['next_step']}</div>
                                </div>

                                <!-- Order Quick Summary -->
                                <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top: 1px solid #e5e7eb; border-bottom: 1px solid #e5e7eb; padding: 12px 0; margin-bottom: 24px;">
                                    <tr>
                                        <td style="font-size: 12px; color: #6b7280;">Order Reference:</td>
                                        <td style="font-size: 12.5px; font-weight: 700; color: #111827; text-align: right;">#{order.order_id}</td>
                                    </tr>
                                    <tr>
                                        <td style="font-size: 12px; color: #6b7280; padding-top: 6px;">Total Amount:</td>
                                        <td style="font-size: 12.5px; font-weight: 800; color: #1b261d; text-align: right; padding-top: 6px;">&#8377;{float(order.total):,.2f}</td>
                                    </tr>
                                    <tr>
                                        <td style="font-size: 12px; color: #6b7280; padding-top: 6px;">Destination:</td>
                                        <td style="font-size: 12px; color: #4b5563; text-align: right; padding-top: 6px;">{order.city}, {order.state} - {order.pincode}</td>
                                    </tr>
                                </table>

                                <!-- Items List -->
                                <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 24px;">
                                    {items_list_html}
                                </table>

                                <!-- Action Buttons -->
                                <table width="100%" cellpadding="0" cellspacing="0" border="0" style="text-align: center; margin-bottom: 10px;">
                                    <tr>
                                        <td align="center">
                                            <a href="{track_url}" target="_blank" style="display: inline-block; background-color: #1b261d; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 700; padding: 13px 26px; border-radius: 6px; margin: 4px;">
                                                &#128666; Track Live Shipment
                                            </a>
                                            <a href="{invoice_url}" target="_blank" style="display: inline-block; background-color: #f3f4f6; color: #111827; border: 1px solid #d1d5db; text-decoration: none; font-size: 14px; font-weight: 700; padding: 12px 24px; border-radius: 6px; margin: 4px;">
                                                &#128196; View Invoice
                                            </a>
                                        </td>
                                    </tr>
                                </table>

                            </td>
                        </tr>

                        <!-- Footer -->
                        <tr>
                            <td style="background-color: #f9fafb; border-top: 1px solid #e5e7eb; padding: 22px 30px; text-align: center; font-size: 11.5px; color: #9ca3af; line-height: 1.6;">
                                <p style="margin: 0 0 6px 0;">
                                    Have questions about your delivery? Reply to this email or reach us at <a href="mailto:support@listedshoes.com" style="color: #059669; text-decoration: none; font-weight: 600;">support@listedshoes.com</a>.
                                </p>
                                <p style="margin: 0;">
                                    &copy; 2026 Tready Shoes Marketplace Pvt Ltd. All rights reserved.
                                </p>
                            </td>
                        </tr>

                    </table>
                </td>
            </tr>
        </table>
    </body>
    </html>
    """

    plain_content = f"""
    TREADY SHOES - ORDER STATUS UPDATE
    ========================================
    Status: {new_status.upper()}
    Order ID: #{order.order_id}
    Customer: {order.full_name}

    {cfg['message']}
    {courier_plain}
    What happens next:
    {cfg['next_step']}

    Track Live Status:
    {track_url}

    Download PDF Invoice:
    {invoice_url}

    Support: support@listedshoes.com
    """

    try:
        msg = EmailMultiAlternatives(subject, plain_content, from_email, [recipient])
        msg.attach_alternative(html_content, "text/html")

        # Also attach PDF invoice for convenience when processing/dispatched
        if new_status in ('Processing', 'Dispatched'):
            try:
                from admin_site.invoice_generator import generate_invoice_pdf
                pdf_bytes = generate_invoice_pdf(order)
                if pdf_bytes:
                    msg.attach(f"ListedShoes_Invoice_{order.order_id}.pdf", pdf_bytes, "application/pdf")
            except Exception as pdf_err:
                logger.warning(f"Could not attach PDF invoice to status email: {pdf_err}")

        if _dispatch_email_message(msg, html_content):
            logger.info(f"Order status update email ({new_status}) sent successfully to {recipient} for Order #{order.order_id}")
            return True
        return False
    except Exception as e:
        logger.warning(f"Could not send order status email ({new_status}) to {recipient}: {str(e)}")
        return False


def send_password_reset_otp_email(user, otp_code):
    """
    Send a secure 6-digit OTP email to the user for password reset.
    """
    recipient = (user.email or '').strip()
    if not recipient or '@' not in recipient:
        return False

    subject = f"Your Password Reset Verification Code: {otp_code} - Tready Shoes"
    from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', None) or getattr(settings, 'EMAIL_HOST_USER', '')

    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f3f4f6; margin: 0; padding: 20px;">
        <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
                <td align="center">
                    <div style="max-width: 520px; background-color: #ffffff; border-radius: 10px; border: 1px solid #e5e7eb; padding: 30px; box-shadow: 0 4px 12px rgba(0,0,0,0.05); text-align: center;">
                        <div style="font-size: 20px; font-weight: 900; letter-spacing: 2px; color: #1b261d; margin-bottom: 20px;">TREADY SHOES</div>
                        <h2 style="font-size: 18px; color: #111827; margin-bottom: 10px;">Password Reset Request</h2>
                        <p style="font-size: 13.5px; color: #4b5563; line-height: 1.5; margin-bottom: 24px;">
                            Hello {user.name}, we received a request to reset your password. Use the verification code below to complete the reset.
                        </p>
                        <div style="background-color: #f9fafb; border: 2px dashed #059669; border-radius: 8px; padding: 18px; margin-bottom: 24px;">
                            <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #6b7280; margin-bottom: 6px;">One-Time Verification Code (OTP)</div>
                            <div style="font-size: 32px; font-weight: 900; letter-spacing: 8px; color: #059669; font-family: monospace;">{otp_code}</div>
                        </div>
                        <p style="font-size: 12px; color: #6b7280; line-height: 1.5; margin-bottom: 0;">
                            This code is valid for 10 minutes. If you did not request a password reset, please ignore this email or contact support immediately.
                        </p>
                    </div>
                </td>
            </tr>
        </table>
    </body>
    </html>
    """

    plain_content = f"""
    TREADY SHOES - PASSWORD RESET CODE
    ==================================
    Hello {user.name},

    Your One-Time Password (OTP) to reset your account password is:

    {otp_code}

    This code will expire in 10 minutes. If you did not request this, please ignore.

    Tready Shoes Security Team
    """

    try:
        msg = EmailMultiAlternatives(subject, plain_content, from_email, [recipient])
        msg.attach_alternative(html_content, "text/html")
        return _dispatch_email_message(msg, html_content)
    except Exception as e:
        logger.warning(f"Could not send OTP email to {recipient}: {str(e)}")
        return False


def _safe_thread_runner(target_fn, *args, **kwargs):
    """Run background email task with clean database connection cleanup."""
    from django.db import close_old_connections, connection
    close_old_connections()
    try:
        target_fn(*args, **kwargs)
    except Exception as e:
        logger.warning(f"Background email thread error: {e}")
    finally:
        try:
            connection.close()
        except Exception:
            pass


_EMAIL_EXECUTOR = None


def _submit_async_email(target_fn, *args, **kwargs):
    """Queue an email task in a bounded worker pool so traffic spikes cannot spawn unbounded threads."""
    global _EMAIL_EXECUTOR
    import sys
    if 'test' in sys.argv:
        return target_fn(*args, **kwargs)

    from concurrent.futures import ThreadPoolExecutor
    if _EMAIL_EXECUTOR is None:
        _EMAIL_EXECUTOR = ThreadPoolExecutor(max_workers=8, thread_name_prefix="ListedShoesEmail")
    _EMAIL_EXECUTOR.submit(_safe_thread_runner, target_fn, *args, **kwargs)
    return True


def send_order_confirmation_email_async(order, domain="127.0.0.1:8000"):
    """
    Dispatch order confirmation email with attached PDF invoice non-blockingly
    in a bounded worker pool to prevent HTTP response latency.
    """
    return _submit_async_email(send_order_confirmation_email, order, domain)


def send_order_status_update_email_async(order, new_status, domain="127.0.0.1:8000"):
    """
    Dispatch order milestone status update email non-blockingly in a bounded worker pool.
    """
    return _submit_async_email(send_order_status_update_email, order, new_status, domain)


def send_inquiry_reply_email(inquiry, reply_message, subject=None, domain="127.0.0.1:8000"):
    """
    Send an official concierge reply email to the user when administrator responds to their contact inquiry.
    """
    if not inquiry or not inquiry.buyer_email:
        return False

    recipient = inquiry.buyer_email
    customer_name = inquiry.buyer_name or "Valued Customer"
    inquiry_ref = inquiry.inquiry_id

    mail_subject = subject if subject else f"Re: {inquiry.subject or 'Your Inquiry'} - Tready Shoes Concierge [Ref #{inquiry_ref}]"
    from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', 'Tready Shoes <support@listedshoes.com>')

    formatted_reply = reply_message.replace('\n', '<br/>')
    formatted_original = (inquiry.message or '').replace('\n', '<br/>')

    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>{mail_subject}</title>
    </head>
    <body style="margin: 0; padding: 0; background-color: #f6f5f2; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b;">
        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f6f5f2; padding: 32px 16px;">
            <tr>
                <td align="center">
                    <div style="max-width: 600px; width: 100%; background-color: #ffffff; border-radius: 12px; border: 1px solid #e2ded5; overflow: hidden; box-shadow: 0 4px 18px rgba(0,0,0,0.05); text-align: left;">
                        <!-- Header Banner -->
                        <div style="background-color: #1b241d; padding: 24px 32px; border-bottom: 2px solid #10b981;">
                            <div style="font-size: 11px; font-weight: 800; letter-spacing: 1.5px; color: #10b981; text-transform: uppercase; margin-bottom: 4px;">CONCIERGE RESPONSE</div>
                            <h1 style="color: #ffffff; font-size: 20px; font-weight: 800; margin: 0; letter-spacing: 0.5px;">Tready Shoes Client Care</h1>
                        </div>

                        <!-- Content Area -->
                        <div style="padding: 32px;">
                            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #f1f5f9; padding-bottom: 14px; margin-bottom: 20px;">
                                <div>
                                    <div style="font-size: 11px; text-transform: uppercase; font-weight: 700; color: #64748b;">Inquiry Reference</div>
                                    <div style="font-size: 14px; font-weight: 800; color: #0f172a; font-family: monospace;">#{inquiry_ref}</div>
                                </div>
                                <div style="text-align: right;">
                                    <span style="display: inline-block; background-color: #eaf6ef; color: #10b981; padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: 800; text-transform: uppercase;">Responded</span>
                                </div>
                            </div>

                            <p style="font-size: 15px; line-height: 1.6; color: #1e293b; margin-top: 0;">
                                Dear <strong>{customer_name}</strong>,
                            </p>
                            <p style="font-size: 14px; line-height: 1.6; color: #475569;">
                                Thank you for reaching out to Tready Shoes. Our concierge team has reviewed your inquiry, and here is our response:
                            </p>

                            <!-- Concierge Official Reply Box -->
                            <div style="background-color: #f8fafc; border-left: 4px solid #10b981; padding: 18px 20px; border-radius: 0 8px 8px 0; margin: 20px 0; font-size: 14.5px; line-height: 1.65; color: #0f172a;">
                                {formatted_reply}
                            </div>

                            <!-- Customer's Original Message Quote -->
                            <div style="background-color: #faf9f6; border: 1px dashed #e2ded5; border-radius: 8px; padding: 16px; margin: 24px 0;">
                                <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: #64748b; margin-bottom: 6px;">Your Original Inquiry &middot; <i>{inquiry.subject or 'General Request'}</i></div>
                                <div style="font-size: 13px; color: #64748b; font-style: italic; line-height: 1.5;">
                                    "{formatted_original}"
                                </div>
                            </div>

                            <p style="font-size: 13.5px; line-height: 1.5; color: #64748b; margin-bottom: 0;">
                                If you have any additional questions or need further assistance, please feel free to reply directly to this email or visit our marketplace at <a href="http://{domain}/" style="color: #10b981; text-decoration: none; font-weight: 600;">ListedShoes.com</a>.
                            </p>
                        </div>

                        <!-- Footer -->
                        <div style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 20px 32px; text-align: center; font-size: 12px; color: #94a3b8;">
                            <div>&copy; 2026 Tready Shoes Inc. &middot; Verified Authentic Sneaker Marketplace</div>
                            <div style="margin-top: 4px;">Ahmedabad, Gujarat, India &middot; Concierge Escrow & Authentication Support</div>
                        </div>
                    </div>
                </td>
            </tr>
        </table>
    </body>
    </html>
    """

    plain_content = f"""
    TREADY SHOES - CONCIERGE RESPONSE
    ==================================
    Inquiry Ref: #{inquiry_ref}
    Hello {customer_name},

    Thank you for reaching out to Tready Shoes. Our team has reviewed your inquiry:

    -------------------------------------------------------
    OFFICIAL CONCIERGE RESPONSE:
    {reply_message}
    -------------------------------------------------------

    YOUR ORIGINAL MESSAGE:
    "{inquiry.message}"

    If you have further questions, feel free to reply directly to this email.

    Warm regards,
    Tready Shoes Concierge Team
    http://{domain}/
    """

    try:
        msg = EmailMultiAlternatives(mail_subject, plain_content, from_email, [recipient])
        msg.attach_alternative(html_content, "text/html")
        if _dispatch_email_message(msg, html_content):
            logger.info(f"Successfully sent inquiry reply email to {recipient} for #{inquiry_ref}")
            return True
        return False
    except Exception as e:
        logger.warning(f"Could not send inquiry reply email to {recipient}: {str(e)}")
        return False


def send_inquiry_reply_email_async(inquiry, reply_message, subject=None, domain="127.0.0.1:8000"):
    """
    Dispatch inquiry reply email asynchronously in bounded worker pool to prevent UI latency.
    """
    return _submit_async_email(send_inquiry_reply_email, inquiry, reply_message, subject, domain)


def send_registration_otp_email(recipient_email, recipient_name, otp_code, domain="127.0.0.1:8000"):
    """
    Send a luxury-branded 6-digit OTP verification email for new account registration.
    """
    recipient = (recipient_email or '').strip()
    if not recipient or '@' not in recipient:
        logger.warning(f"Invalid registration recipient email: {recipient}")
        return False

    name = recipient_name or "Footwear Collector"
    mail_subject = f"Your Account Verification Code: {otp_code} - Tready Shoes"
    from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', None) or getattr(settings, 'EMAIL_HOST_USER', '') or 'Tready Shoes <support@listedshoes.com>'

    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>{mail_subject}</title>
    </head>
    <body style="margin: 0; padding: 0; background-color: #f4f1ea; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1b241d;">
        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f4f1ea; padding: 32px 16px;">
            <tr>
                <td align="center">
                    <div style="max-width: 520px; width: 100%; background-color: #ffffff; border-radius: 12px; border: 1px solid #e5dfd3; overflow: hidden; box-shadow: 0 4px 20px rgba(27,36,29,0.06); text-align: left;">
                        <!-- Header Banner -->
                        <div style="background-color: #1b241d; padding: 24px 32px; border-bottom: 3px solid #10b981; text-align: center;">
                            <div style="font-size: 11px; font-weight: 800; letter-spacing: 2px; color: #10b981; text-transform: uppercase; margin-bottom: 4px;">SECURE REGISTRATION</div>
                            <h1 style="color: #ffffff; font-size: 22px; font-weight: 800; margin: 0; letter-spacing: 1px;">TREADY SHOES</h1>
                        </div>

                        <!-- Content Area -->
                        <div style="padding: 32px 28px;">
                            <h2 style="font-size: 18px; font-weight: 700; color: #1b241d; margin: 0 0 12px;">Welcome to Tready Shoes, {name}!</h2>
                            <p style="font-size: 14px; line-height: 1.6; color: #4b5563; margin: 0 0 24px;">
                                Thank you for creating your account with us. To verify your email address and activate your luxury footwear marketplace profile, please enter the 6-digit verification code below:
                            </p>

                            <!-- OTP Box -->
                            <div style="background-color: #f7f9f6; border: 2px dashed #10b981; border-radius: 10px; padding: 20px; text-align: center; margin-bottom: 24px;">
                                <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; font-weight: 700; color: #047857; margin-bottom: 6px;">ONE-TIME VERIFICATION CODE</div>
                                <div style="font-size: 36px; font-weight: 900; letter-spacing: 10px; color: #1b241d; font-family: 'Courier New', Courier, monospace; padding-left: 10px;">{otp_code}</div>
                            </div>

                            <p style="font-size: 12.5px; line-height: 1.5; color: #6b7280; margin: 0 0 16px;">
                                This code is strictly confidential and expires in <strong>15 minutes</strong>. Never share this code with anyone.
                            </p>
                            <p style="font-size: 12px; line-height: 1.5; color: #9ca3af; margin: 0;">
                                If you did not initiate this registration, please disregard this email.
                            </p>
                        </div>

                        <!-- Footer -->
                        <div style="background-color: #fdfcf9; border-top: 1px solid #f0ede6; padding: 18px 28px; text-align: center; font-size: 12px; color: #879288;">
                            &copy; 2026 Tready Shoes Inc. &middot; Verified Footwear Marketplace &middot; Ahmedabad, Gujarat
                        </div>
                    </div>
                </td>
            </tr>
        </table>
    </body>
    </html>
    """

    plain_content = f"""
    TREADY SHOES - ACCOUNT VERIFICATION
    ===================================
    Hello {name},

    Thank you for registering with Tready Shoes.
    Your 6-digit email verification code is:

    --> {otp_code} <--

    This code is valid for 15 minutes. Enter this code on the registration page to activate your account.

    If you did not initiate this registration, please ignore this email.

    Warm regards,
    The Tready Shoes Team
    http://{domain}/
    """

    try:
        msg = EmailMultiAlternatives(mail_subject, plain_content, from_email, [recipient])
        msg.attach_alternative(html_content, "text/html")
        if _dispatch_email_message(msg, html_content):
            logger.info(f"Successfully sent registration OTP email to {recipient}")
            return True
        return False
    except Exception as e:
        logger.warning(f"Could not send registration OTP email to {recipient}: {str(e)}")
        print(f"\n[DEV FALLBACK] REGISTRATION OTP for {recipient}: {otp_code}\n")
        return False


def send_registration_otp_email_async(recipient_email, recipient_name, otp_code, domain="127.0.0.1:8000"):
    """
    Dispatch registration OTP email in bounded worker pool.
    """
    return _submit_async_email(send_registration_otp_email, recipient_email, recipient_name, otp_code, domain)


def send_saas_subscription_email(subscription, domain="127.0.0.1:8000"):
    """
    Send a luxury-branded, responsive HTML SaaS subscription activation & upgrade confirmation email.
    Dispatched when a seller/boutique subscribes to or upgrades their SaaS tier.
    """
    seller = getattr(subscription, 'seller', None)
    shop = getattr(subscription, 'shop', None)

    recipient = ''
    if seller and getattr(seller, 'email', None):
        recipient = str(seller.email).strip()
    elif shop and getattr(shop, 'contact_email', None):
        recipient = str(shop.contact_email).strip()

    if not recipient or '@' not in recipient:
        logger.warning(f"SaaS subscription #{subscription.id} has no valid recipient email. Skipping.")
        return False

    seller_name = getattr(seller, 'name', None) or (shop.name if shop else "Merchant Partner")
    shop_name = shop.name if shop else "Your Boutique"
    plan = getattr(subscription, 'plan', None)

    plan_name = plan.name if plan else (shop.subscription_plan.title() if shop else "Merchant Plan")
    billing_cycle = (getattr(subscription, 'billing_cycle', '') or 'monthly').capitalize()
    amount_paid = float(getattr(subscription, 'amount_paid', 0) or 0)
    amount_display = f"&#8377;{amount_paid:,.2f}" if amount_paid > 0 else "Free / Starter"

    payment_ref = getattr(subscription, 'payment_reference', '') or f"SUB-{subscription.id:06d}"

    # Expiration date formatting
    expires_at = getattr(subscription, 'expires_at', None)
    if expires_at:
        try:
            expires_str = expires_at.strftime('%d %B %Y')
        except Exception:
            expires_str = str(expires_at)
    else:
        expires_str = "Lifetime / Active Ongoing"

    # Quota, commission, perks
    if plan:
        quota_display = "Unlimited Active Shoes" if plan.max_shoes <= 0 else f"{plan.max_shoes} Active Shoes"
        commission_display = f"{float(plan.commission_rate):.1f}% per order"
        custom_domain_display = "Enabled (Custom Boutique Domain)" if plan.can_use_custom_domain else "Standard Subdomain"
        analytics_display = "Advanced Analytics & Financial Ledger" if plan.has_analytics else "Standard Metrics"
        support_display = "24/7 Priority Dedicated Concierge" if plan.priority_support else "Standard Merchant Support"
        features = plan.get_features()
    else:
        quota_display = "10 Active Shoes"
        commission_display = "8.0% per order"
        custom_domain_display = "Standard Subdomain"
        analytics_display = "Standard Metrics"
        support_display = "Standard Merchant Support"
        features = ["Standard Catalog Listing", "Boutique Storefront"]

    features_html = "".join([
        f"""
        <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 9px 0; width: 24px; vertical-align: top; color: #10b981; font-weight: 800; font-size: 15px;">&#10003;</td>
            <td style="padding: 9px 0; font-size: 13.5px; color: #374151; line-height: 1.5;">{feat}</td>
        </tr>
        """ for feat in features
    ])

    dashboard_url = f"http://{domain}/en/seller-dashboard/"
    plan_url = f"http://{domain}/en/seller-plan/"
    catalog_url = f"http://{domain}/en/seller-products/"

    mail_subject = f"🎉 SaaS Subscription Activated: {plan_name} - Tready Shoes Merchant Suite"
    from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', None) or getattr(settings, 'EMAIL_HOST_USER', '') or 'Tready Shoes <support@listedshoes.com>'

    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>{mail_subject}</title>
    </head>
    <body style="margin: 0; padding: 0; background-color: #f4f1ea; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1b241d;">
        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f4f1ea; padding: 32px 16px;">
            <tr>
                <td align="center">
                    <div style="max-width: 600px; width: 100%; background-color: #ffffff; border-radius: 12px; border: 1px solid #e5dfd3; overflow: hidden; box-shadow: 0 4px 20px rgba(27,36,29,0.06); text-align: left;">
                        
                        <!-- Header Banner -->
                        <div style="background-color: #1b241d; padding: 28px 32px; border-bottom: 3px solid #10b981; text-align: center;">
                            <div style="font-size: 11px; font-weight: 800; letter-spacing: 2px; color: #10b981; text-transform: uppercase; margin-bottom: 6px;">MERCHANT SUITE &middot; TIER ACTIVATED</div>
                            <h1 style="color: #ffffff; font-size: 24px; font-weight: 900; margin: 0; letter-spacing: 1.5px;">TREADY SHOES</h1>
                            <div style="font-size: 12px; color: #9ca3af; margin-top: 4px;">Exclusive Footwear Partner Network</div>
                        </div>

                        <!-- Content Area -->
                        <div style="padding: 32px 30px;">
                            <h2 style="font-size: 20px; font-weight: 800; color: #1b241d; margin: 0 0 10px;">Subscription Activated, {seller_name}! &#127881;</h2>
                            <p style="font-size: 14px; line-height: 1.6; color: #4b5563; margin: 0 0 24px;">
                                Congratulations! Your merchant SaaS plan for boutique <strong>{shop_name}</strong> has been successfully upgraded to <strong>{plan_name}</strong>. Your updated inventory limits, reduced platform commissions, and boutique privileges are now live.
                            </p>

                            <!-- Plan Metadata Summary Card -->
                            <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 20px; margin-bottom: 24px;">
                                <table width="100%" cellpadding="0" cellspacing="0" border="0">
                                    <tr>
                                        <td style="padding: 6px 0; font-size: 12.5px; color: #64748b;">Boutique Shop:</td>
                                        <td style="padding: 6px 0; font-size: 13.5px; font-weight: 700; color: #0f172a; text-align: right;">{shop_name}</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 6px 0; font-size: 12.5px; color: #64748b;">Subscribed Plan:</td>
                                        <td style="padding: 6px 0; font-size: 13.5px; font-weight: 800; color: #10b981; text-align: right;">
                                            <span style="background-color: #ecfdf5; border: 1px solid #a7f3d0; padding: 2px 8px; border-radius: 4px; font-size: 12px;">{plan_name} ({billing_cycle})</span>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 6px 0; font-size: 12.5px; color: #64748b;">Amount Paid:</td>
                                        <td style="padding: 6px 0; font-size: 13.5px; font-weight: 700; color: #0f172a; text-align: right;">{amount_display}</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 6px 0; font-size: 12.5px; color: #64748b;">Payment Reference:</td>
                                        <td style="padding: 6px 0; font-size: 12px; font-family: monospace; font-weight: 600; color: #475569; text-align: right;">#{payment_ref}</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 6px 0; font-size: 12.5px; color: #64748b;">Plan Expiry / Renewal:</td>
                                        <td style="padding: 6px 0; font-size: 12.5px; font-weight: 600; color: #0f172a; text-align: right;">{expires_str}</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 6px 0; font-size: 12.5px; color: #64748b;">Account Status:</td>
                                        <td style="padding: 6px 0; font-size: 12.5px; font-weight: 700; color: #059669; text-align: right;">Active &middot; Escrow Secured</td>
                                    </tr>
                                </table>
                            </div>

                            <!-- Unlocked Quotas & Tier Benefits -->
                            <h3 style="font-size: 14px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: #1b241d; margin: 0 0 12px;">Active Quota & Merchant Perks</h3>
                            <div style="background-color: #f7f9f6; border-left: 4px solid #10b981; border-radius: 0 8px 8px 0; padding: 16px 20px; margin-bottom: 24px;">
                                <table width="100%" cellpadding="0" cellspacing="0" border="0">
                                    <tr>
                                        <td style="padding: 5px 0; font-size: 13px; color: #4b5563;">Shoe Listing Quota:</td>
                                        <td style="padding: 5px 0; font-size: 13px; font-weight: 700; color: #1b241d; text-align: right;">{quota_display}</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 5px 0; font-size: 13px; color: #4b5563;">Platform Commission Rate:</td>
                                        <td style="padding: 5px 0; font-size: 13px; font-weight: 700; color: #059669; text-align: right;">{commission_display}</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 5px 0; font-size: 13px; color: #4b5563;">Storefront Domain:</td>
                                        <td style="padding: 5px 0; font-size: 13px; font-weight: 600; color: #1b241d; text-align: right;">{custom_domain_display}</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 5px 0; font-size: 13px; color: #4b5563;">Analytics Suite:</td>
                                        <td style="padding: 5px 0; font-size: 13px; font-weight: 600; color: #1b241d; text-align: right;">{analytics_display}</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 5px 0; font-size: 13px; color: #4b5563;">Merchant Concierge:</td>
                                        <td style="padding: 5px 0; font-size: 13px; font-weight: 600; color: #1b241d; text-align: right;">{support_display}</td>
                                    </tr>
                                </table>
                            </div>

                            <!-- Feature Breakdown Checklist -->
                            <h3 style="font-size: 14px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: #1b241d; margin: 0 0 8px;">Included Plan Features</h3>
                            <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 28px;">
                                {features_html}
                            </table>

                            <!-- Action Buttons -->
                            <div style="text-align: center; margin: 28px 0 16px;">
                                <a href="{dashboard_url}" style="display: inline-block; background-color: #10b981; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 700; padding: 13px 28px; border-radius: 8px; margin-right: 8px; box-shadow: 0 2px 8px rgba(16,185,129,0.3);">
                                    Go to Seller Dashboard &rarr;
                                </a>
                                <a href="{catalog_url}" style="display: inline-block; background-color: #1b241d; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 13px 22px; border-radius: 8px;">
                                    Manage Products
                                </a>
                            </div>

                            <p style="font-size: 12.5px; line-height: 1.5; color: #6b7280; text-align: center; margin: 20px 0 0;">
                                You can view your live quota and renewal settings anytime at <a href="{plan_url}" style="color: #10b981; font-weight: 600; text-decoration: none;">Seller SaaS Settings</a>.
                            </p>
                        </div>

                        <!-- Footer -->
                        <div style="background-color: #fdfcf9; border-top: 1px solid #f0ede6; padding: 20px 28px; text-align: center; font-size: 12px; color: #879288;">
                            <div>&copy; 2026 Tready Shoes Inc. &middot; Verified Merchant & Multi-Vendor Network &middot; Ahmedabad, Gujarat</div>
                            <div style="margin-top: 5px;">This is an automated subscription confirmation sent to {recipient}.</div>
                        </div>
                    </div>
                </td>
            </tr>
        </table>
    </body>
    </html>
    """

    plain_content = f"""
    TREADY SHOES - MERCHANT SUITE SAAS ACTIVATION
    =============================================
    Hello {seller_name},

    Your boutique "{shop_name}" has successfully subscribed to {plan_name} ({billing_cycle})!

    SUBSCRIPTION DETAILS:
    ---------------------------------------------
    - Plan: {plan_name} ({billing_cycle})
    - Amount Paid: {amount_display}
    - Payment Ref: #{payment_ref}
    - Expiration / Renewal: {expires_str}
    - Status: Active & Escrow-Secured

    ACTIVE QUOTA & PERKS:
    ---------------------------------------------
    - Shoe Listing Quota: {quota_display}
    - Commission Rate: {commission_display}
    - Storefront Domain: {custom_domain_display}
    - Analytics Suite: {analytics_display}
    - Support Level: {support_display}

    MANAGE YOUR BOUTIQUE:
    - Seller Dashboard: {dashboard_url}
    - Plan & Quotas: {plan_url}
    - Product Catalog: {catalog_url}

    Warm regards,
    Tready Shoes Concierge & Merchant Operations
    http://{domain}/
    """

    try:
        msg = EmailMultiAlternatives(mail_subject, plain_content, from_email, [recipient])
        msg.attach_alternative(html_content, "text/html")
        if _dispatch_email_message(msg, html_content):
            logger.info(f"Successfully sent SaaS subscription upgrade email to {recipient} for plan {plan_name}")
            return True
        return False
    except Exception as e:
        logger.warning(f"Could not send SaaS subscription email to {recipient}: {str(e)}")
        print(f"\n[DEV FALLBACK] SAAS SUBSCRIPTION EMAIL for {recipient}: Plan={plan_name}, Amount={amount_display}, Ref={payment_ref}\n")
        return False


def send_saas_subscription_email_async(subscription, domain="127.0.0.1:8000"):
    """
    Dispatch SaaS plan upgrade email asynchronously in bounded worker pool to prevent UI latency.
    """
    return _submit_async_email(send_saas_subscription_email, subscription, domain)


def send_contact_notification_email(
    name,
    email,
    message_text,
    phone="",
    category="General Inquiries",
    subject="",
    order_ref="",
    inquiry_id="",
    domain="127.0.0.1:8000",
):
    """
    Forward a submitted contact form message to the site owner/support email
    (CONTACT_RECIPIENT_EMAIL or EMAIL_HOST_USER) with reply_to set to the sender.
    """
    recipient_raw = (
        getattr(settings, 'CONTACT_RECIPIENT_EMAIL', '') or
        getattr(settings, 'EMAIL_HOST_USER', '')
    ).strip()
    recipients = [r.strip() for r in recipient_raw.split(',') if '@' in r.strip()]

    if not recipients:
        logger.warning("Contact notification skipped: no CONTACT_RECIPIENT_EMAIL or EMAIL_HOST_USER configured.")
        return False

    sender_name = (name or 'Website Visitor').strip()
    sender_email = (email or '').strip()
    sender_phone = (phone or '').strip() or 'Not provided'
    topic = (category or 'General Inquiries').strip()
    subject_line = (subject or '').strip() or 'Concierge Contact Request'
    ref_item = (order_ref or '').strip() or 'Not provided'
    inq_ref = (inquiry_id or '').strip() or 'N/A'
    body_text = (message_text or '').strip()

    mail_subject = f"[Tready Shoes Contact] [{topic}] {subject_line} (#{inq_ref})"
    from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', None) or getattr(settings, 'EMAIL_HOST_USER', '') or 'Tready Shoes <noreply@listedshoes.com>'
    reply_to = [sender_email] if '@' in sender_email else None

    esc_name = html.escape(sender_name)
    esc_email = html.escape(sender_email)
    esc_phone = html.escape(sender_phone)
    esc_topic = html.escape(topic)
    esc_subject = html.escape(subject_line)
    esc_order_ref = html.escape(ref_item)
    esc_inq_ref = html.escape(inq_ref)
    esc_message = html.escape(body_text).replace('\n', '<br/>')

    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>{html.escape(mail_subject)}</title>
    </head>
    <body style="margin: 0; padding: 0; background-color: #f4f1ea; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1b241d;">
        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f4f1ea; padding: 32px 16px;">
            <tr>
                <td align="center">
                    <div style="max-width: 600px; width: 100%; background-color: #ffffff; border-radius: 12px; border: 1px solid #e5dfd3; overflow: hidden; box-shadow: 0 4px 20px rgba(27,36,29,0.06); text-align: left;">
                        <div style="background-color: #1b241d; padding: 24px 32px; border-bottom: 3px solid #10b981;">
                            <div style="font-size: 11px; font-weight: 800; letter-spacing: 1.5px; color: #10b981; text-transform: uppercase; margin-bottom: 4px;">NEW CONTACT FORM SUBMISSION</div>
                            <h1 style="color: #ffffff; font-size: 20px; font-weight: 800; margin: 0;">Tready Shoes Support Inbox</h1>
                        </div>

                        <div style="padding: 28px 32px;">
                            <table width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size: 14px; border-collapse: collapse; margin-bottom: 20px;">
                                <tr style="border-bottom: 1px solid #f1f5f9;">
                                    <td style="padding: 8px 0; color: #64748b; font-weight: 700; width: 150px;">Reference ID</td>
                                    <td style="padding: 8px 0; color: #0f172a; font-family: monospace; font-weight: 800;">#{esc_inq_ref}</td>
                                </tr>
                                <tr style="border-bottom: 1px solid #f1f5f9;">
                                    <td style="padding: 8px 0; color: #64748b; font-weight: 700;">Full Name</td>
                                    <td style="padding: 8px 0; color: #0f172a; font-weight: 700;">{esc_name}</td>
                                </tr>
                                <tr style="border-bottom: 1px solid #f1f5f9;">
                                    <td style="padding: 8px 0; color: #64748b; font-weight: 700;">Email Address</td>
                                    <td style="padding: 8px 0; color: #0f172a;"><a href="mailto:{esc_email}" style="color: #047857; text-decoration: none; font-weight: 600;">{esc_email}</a></td>
                                </tr>
                                <tr style="border-bottom: 1px solid #f1f5f9;">
                                    <td style="padding: 8px 0; color: #64748b; font-weight: 700;">Phone Number</td>
                                    <td style="padding: 8px 0; color: #0f172a;">{esc_phone}</td>
                                </tr>
                                <tr style="border-bottom: 1px solid #f1f5f9;">
                                    <td style="padding: 8px 0; color: #64748b; font-weight: 700;">Inquiry Topic</td>
                                    <td style="padding: 8px 0; color: #0f172a;">{esc_topic}</td>
                                </tr>
                                <tr style="border-bottom: 1px solid #f1f5f9;">
                                    <td style="padding: 8px 0; color: #64748b; font-weight: 700;">Subject</td>
                                    <td style="padding: 8px 0; color: #0f172a;">{esc_subject}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 0; color: #64748b; font-weight: 700;">Order / Product</td>
                                    <td style="padding: 8px 0; color: #0f172a;">{esc_order_ref}</td>
                                </tr>
                            </table>

                            <div style="background-color: #f8fafc; border-left: 4px solid #10b981; padding: 16px 20px; border-radius: 0 8px 8px 0; font-size: 14px; line-height: 1.65; color: #0f172a;">
                                <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: #64748b; margin-bottom: 6px;">Customer Message</div>
                                {esc_message}
                            </div>

                            <p style="font-size: 12.5px; color: #64748b; margin: 20px 0 0;">
                                You can reply directly to this email to respond to <strong>{esc_name}</strong> ({esc_email}).
                            </p>
                        </div>

                        <div style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 16px 32px; text-align: center; font-size: 12px; color: #94a3b8;">
                            Sent from Tready Shoes Contact Form &middot; http://{html.escape(str(domain))}/
                        </div>
                    </div>
                </td>
            </tr>
        </table>
    </body>
    </html>
    """

    plain_content = f"""
TREADY SHOES - NEW CONTACT FORM SUBMISSION
==========================================
Reference ID : #{inq_ref}
Full Name    : {sender_name}
Email        : {sender_email}
Phone        : {sender_phone}
Topic        : {topic}
Subject      : {subject_line}
Order/Product: {ref_item}

MESSAGE:
------------------------------------------
{body_text}
------------------------------------------

Reply to this email to respond directly to {sender_name} <{sender_email}>.
Source: http://{domain}/
"""

    try:
        msg = EmailMultiAlternatives(
            mail_subject,
            plain_content,
            from_email,
            recipients,
            reply_to=reply_to,
        )
        msg.attach_alternative(html_content, "text/html")
        if _dispatch_email_message(msg, html_content):
            logger.info(f"Contact notification email sent to {recipients} for #{inq_ref} from {sender_email}")
            return True
        return False
    except Exception as e:
        logger.error(f"Could not send contact notification email to {recipients}: {str(e)}")
        print(f"\n[DEV FALLBACK] CONTACT MESSAGE #{inq_ref} from {sender_name} <{sender_email}>: {body_text}\n")
        return False


def send_contact_notification_email_async(
    name,
    email,
    message_text,
    phone="",
    category="General Inquiries",
    subject="",
    order_ref="",
    inquiry_id="",
    domain="127.0.0.1:8000",
):
    """
    Dispatch contact form notification email in bounded worker pool.
    """
    return _submit_async_email(
        send_contact_notification_email,
        name=name,
        email=email,
        message_text=message_text,
        phone=phone,
        category=category,
        subject=subject,
        order_ref=order_ref,
        inquiry_id=inquiry_id,
        domain=domain,
    )

