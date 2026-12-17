from django.db import models
from django.utils.text import slugify
from User.models import User

_BUNDLED_SHOE_IMAGES = (
    '/static/images/shoes/jordan_1_chicago.jpg',
    '/static/images/shoes/adidas_samba_og.jpg',
    '/static/images/shoes/nb_990v6_grey.jpg',
    '/static/images/shoes/nike_dunk_low.jpg',
    '/static/images/shoes/salomon_xt6.jpg',
    '/static/images/shoes/balenciaga_track_black.jpg',
    '/static/images/shoes/nike_af1_olive.jpg',
    '/static/images/shoes/nb_2002r_magnet.jpg',
    '/static/images/shoes/nike_waffle_sail.jpg',
)


def _resolve_media_or_url(image_field, external_url, default_url):
    """Return uploaded media URL only if the file exists on disk; otherwise return external/local fallback."""
    if image_field and getattr(image_field, 'name', ''):
        try:
            if image_field.storage.exists(image_field.name):
                return image_field.url
        except Exception:
            pass
    if external_url:
        return external_url
    return default_url


class Brand(models.Model):
    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(max_length=120, unique=True, blank=True)
    logo = models.ImageField(upload_to='brands/logos/', blank=True, null=True)
    logo_url = models.URLField(max_length=500, blank=True, default='')
    description = models.TextField(blank=True, default='')
    website = models.URLField(blank=True, default='')
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name

    @property
    def get_logo_url(self):
        return _resolve_media_or_url(
            self.logo,
            self.logo_url,
            'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=300&q=80',
        )

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'slug': self.slug,
            'logo': self.get_logo_url,
            'description': self.description,
            'website': self.website,
            'shoeCount': self.shoes.filter(is_published=True).count(),
        }


class Category(models.Model):
    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(max_length=120, unique=True, blank=True)
    parent = models.ForeignKey('self', on_delete=models.SET_NULL, null=True, blank=True, related_name='subcategories')
    description = models.TextField(blank=True, default='')
    image = models.ImageField(upload_to='categories/', blank=True, null=True)
    image_url = models.URLField(max_length=500, blank=True, default='')
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name_plural = 'Categories'

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name

    @property
    def get_image_url(self):
        return _resolve_media_or_url(
            self.image,
            self.image_url,
            _BUNDLED_SHOE_IMAGES[(self.id or 0) % len(_BUNDLED_SHOE_IMAGES)],
        )

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'slug': self.slug,
            'description': self.description,
            'image': self.get_image_url,
            'shoeCount': self.shoes.filter(is_published=True).count(),
        }


class Shop(models.Model):
    owner = models.OneToOneField(User, on_delete=models.CASCADE, related_name='shop')
    name = models.CharField(max_length=150)
    slug = models.SlugField(max_length=150, unique=True, blank=True)
    logo = models.ImageField(upload_to='shops/logos/', blank=True, null=True)
    logo_url = models.URLField(max_length=500, blank=True, default='')
    banner = models.ImageField(upload_to='shops/banners/', blank=True, null=True)
    banner_url = models.URLField(max_length=500, blank=True, default='')
    description = models.TextField(blank=True, default='')
    location = models.CharField(max_length=150, blank=True, default='India')
    contact_email = models.EmailField(blank=True, default='')
    contact_phone = models.CharField(max_length=30, blank=True, default='')
    is_verified = models.BooleanField(default=True)
    status = models.CharField(max_length=50, default='Active')
    rating = models.DecimalField(max_digits=3, decimal_places=2, default=4.90)
    subscription_plan = models.CharField(max_length=50, default='free')
    visibility = models.CharField(max_length=20, default='public')
    access_pin = models.CharField(max_length=20, blank=True, default='')
    allow_counter_offers = models.BooleanField(default=True)
    subdomain = models.CharField(max_length=80, unique=True, blank=True, null=True, help_text="Tenant subdomain, e.g. sneakerhub")
    custom_domain = models.CharField(max_length=200, blank=True, default='', help_text="Custom boutique domain, e.g. boutique.com")
    payout_account_holder = models.CharField(max_length=150, blank=True, default='')
    payout_account_number = models.CharField(max_length=60, blank=True, default='')
    payout_ifsc_code = models.CharField(max_length=30, blank=True, default='')
    payout_bank_name = models.CharField(max_length=100, blank=True, default='')
    payout_upi_id = models.CharField(max_length=100, blank=True, default='')
    available_balance = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    total_earnings = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        if not self.slug:
            base_slug = slugify(self.name) or f"shop-{self.owner_id}"
            slug = base_slug
            counter = 1
            while Shop.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                slug = f"{base_slug}-{counter}"
                counter += 1
            self.slug = slug
        if not self.subdomain and self.slug:
            cand = self.slug.replace('_', '-').lower()[:60]
            if not Shop.objects.filter(subdomain=cand).exclude(pk=self.pk).exists():
                self.subdomain = cand
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.name} ({self.owner.name if self.owner else 'No Owner'})"

    @property
    def shoe_quota_limit(self):
        if hasattr(self, 'subscriptions'):
            active_sub = self.subscriptions.filter(status='active').order_by('-started_at').first()
            if active_sub and active_sub.plan:
                return active_sub.plan.max_shoes if active_sub.plan.max_shoes > 0 else None
        plan = (self.subscription_plan or 'free').lower()
        if plan in ('starter', 'free'):
            return 10
        elif plan in ('growth', 'pro', 'growth_pro'):
            return 150
        elif plan in ('enterprise', 'elite', 'seller_pro'):
            return None
        return 10

    @property
    def get_logo_url(self):
        return _resolve_media_or_url(
            self.logo,
            self.logo_url,
            'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=300&q=80',
        )

    @property
    def get_banner_url(self):
        return _resolve_media_or_url(
            self.banner,
            self.banner_url,
            'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&q=80',
        )

    def to_dict(self):
        return {
            'id': f'shop-{self.id}',
            'dbId': self.id,
            'name': self.name,
            'slug': self.slug,
            'subdomain': self.subdomain or self.slug,
            'customDomain': self.custom_domain,
            'logo': self.get_logo_url,
            'banner': self.get_banner_url,
            'description': self.description,
            'location': self.location,
            'verified': self.is_verified,
            'rating': float(self.rating),
            'reviewCount': 12,
            'ownerName': self.owner.name if self.owner else '',
            'shoeCount': self.shoes.filter(is_published=True).count(),
            'subscriptionPlan': self.subscription_plan or 'free',
            'visibility': self.visibility or 'public',
            'allowCounterOffers': self.allow_counter_offers,
            'availableBalance': float(self.available_balance),
            'totalEarnings': float(self.total_earnings),
            'quotaLimit': self.shoe_quota_limit,
            'hasBankDetails': bool(self.payout_upi_id or self.payout_account_number),
            'subscriberCount': self.subscribers.count() if hasattr(self, 'subscribers') else 0,
        }


class Shoe(models.Model):
    seller = models.ForeignKey(User, on_delete=models.CASCADE, related_name='shoes', null=True, blank=True)
    shop = models.ForeignKey(Shop, on_delete=models.SET_NULL, related_name='shoes', null=True, blank=True)
    brand_ref = models.ForeignKey(Brand, on_delete=models.SET_NULL, related_name='shoes', null=True, blank=True)
    category_ref = models.ForeignKey(Category, on_delete=models.SET_NULL, related_name='shoes', null=True, blank=True)
    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, blank=True, default='')
    brand = models.CharField(max_length=100)
    model = models.CharField(max_length=150, blank=True, default='')
    colorway = models.CharField(max_length=150, blank=True, default='')
    category = models.CharField(max_length=100, default='Sneakers')
    condition = models.CharField(max_length=50, default='New')
    sizes = models.CharField(max_length=200, default='UK 8, UK 9, UK 10')
    stock = models.PositiveIntegerField(default=1)
    sku = models.CharField(max_length=100, blank=True, default='')
    price = models.DecimalField(max_digits=10, decimal_places=2)
    retail_price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    image_url = models.URLField(max_length=500, blank=True, default='')
    image = models.ImageField(upload_to='shoes/', blank=True, null=True)
    description = models.TextField(blank=True, default='')
    is_published = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        if not self.slug:
            base_slug = slugify(f"{self.brand}-{self.name}") or f"shoe-{self.id or 'item'}"
            slug = base_slug
            counter = 1
            while Shoe.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                slug = f"{base_slug}-{counter}"
                counter += 1
            self.slug = slug
        super().save(*args, **kwargs)

    def get_average_rating(self):
        reviews = list(self.reviews.all())
        if reviews:
            avg = sum(r.rating for r in reviews) / len(reviews)
            return round(avg, 1)
        return 4.9

    def get_reviews_count(self):
        return len(list(self.reviews.all()))

    @property
    def get_image_url(self):
        return _resolve_media_or_url(
            self.image,
            self.image_url,
            _BUNDLED_SHOE_IMAGES[(self.id or 0) % len(_BUNDLED_SHOE_IMAGES)],
        )

    def to_dict(self):
        # 1. Sizes from variants or sizes string (prefetched-friendly: avoids extra queries)
        variant_list = [v for v in self.variants.all() if v.is_active]
        if variant_list:
            size_list = []
            for v in variant_list:
                cleaned = v.size.strip().replace('UK', '').replace('US', '').strip()
                try:
                    val = float(cleaned) if '.' in cleaned else int(cleaned)
                    size_list.append(val)
                except ValueError:
                    size_list.append(v.size.strip())
        else:
            size_list = []
            if self.sizes:
                for sz in self.sizes.split(','):
                    cleaned = sz.strip().replace('UK', '').replace('US', '').strip()
                    if cleaned:
                        try:
                            val = float(cleaned) if '.' in cleaned else int(cleaned)
                            size_list.append(val)
                        except ValueError:
                            size_list.append(cleaned)
            if not size_list:
                size_list = [7, 8, 9, 10]

        img = self.get_image_url
        gallery = [img] + [gi.get_image_url for gi in self.images.all() if gi.get_image_url]

        # 2. Seller / Shop Info
        if self.shop:
            seller_obj = {
                'id': f'shop-{self.shop.id}',
                'dbId': self.shop.id,
                'name': self.shop.name,
                'slug': self.shop.slug,
                'location': self.shop.location,
                'verified': self.shop.is_verified,
                'rating': float(self.shop.rating or 4.9),
                'reviewCount': 15,
                'logo': self.shop.get_logo_url
            }
        else:
            seller_name = self.seller.name if self.seller else 'Listed Boutique'
            seller_obj = {
                'id': f'seller-{self.seller.id}' if self.seller else 'shop-01',
                'name': seller_name,
                'location': 'India',
                'verified': True,
                'rating': 4.95,
                'reviewCount': 10
            }

        review_list = list(self.reviews.all())
        review_count = len(review_list)
        avg_rating = round(sum(r.rating for r in review_list) / review_count, 1) if review_count > 0 else 4.9

        return {
            'id': f'db-{self.id}',
            'dbId': self.id,
            'name': self.name,
            'slug': self.slug,
            'brand': self.brand or 'Listed Shoes',
            'brandId': self.brand_ref_id,
            'category': self.category or 'Sneakers',
            'categoryId': self.category_ref_id,
            'model': self.model or self.name,
            'sku': self.sku or f'LS-{self.id:04d}',
            'colorway': self.colorway or '',
            'condition': self.condition or 'New',
            'retailPrice': float(self.retail_price) if self.retail_price else float(self.price or 0),
            'sellingPrice': float(self.price or 0),
            'price': float(self.price or 0),
            'stock': self.stock,
            'sizes': size_list,
            'availableSizes': size_list,
            'variants': [v.to_dict() for v in variant_list],
            'seller': seller_obj,
            'image': img,
            'images': gallery,
            'description': self.description or f'{self.brand} {self.name} in {self.colorway}. Verified authentic footwear listed on Listed Shoes.',
            'isPublished': self.is_published,
            'isFeatured': True,
            'isNewArrival': True,
            'rating': avg_rating,
            'reviewCount': review_count,
            'badge': 'New',
            'isDbItem': True
        }


class ShoeVariant(models.Model):
    shoe = models.ForeignKey(Shoe, on_delete=models.CASCADE, related_name='variants')
    size = models.CharField(max_length=50)
    colour = models.CharField(max_length=100, blank=True, default='')
    sku = models.CharField(max_length=100, blank=True, default='')
    price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    stock = models.PositiveIntegerField(default=1)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.shoe.name} - {self.size} (Stock: {self.stock})"

    def to_dict(self):
        clean = self.size.strip().replace('UK', '').replace('US', '').replace('EU', '').strip()
        return {
            'id': self.id,
            'size': self.size,
            'cleanSize': clean,
            'colour': self.colour,
            'sku': self.sku or f"{self.shoe.sku}-{clean}".replace(' ', ''),
            'price': float(self.price) if self.price is not None else float(self.shoe.price),
            'stock': self.stock,
            'isActive': self.is_active
        }



class ShoeImage(models.Model):
    shoe = models.ForeignKey(Shoe, on_delete=models.CASCADE, related_name='images')
    image = models.ImageField(upload_to='shoes/gallery/', blank=True, null=True)
    image_url = models.URLField(max_length=500, blank=True, default='')
    alt_text = models.CharField(max_length=200, blank=True, default='')
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['sort_order', 'id']

    @property
    def get_image_url(self):
        return _resolve_media_or_url(self.image, self.image_url, '')

    def __str__(self):
        return f"Image for {self.shoe.name} (#{self.id})"


class Inquiry(models.Model):
    STATUS_CHOICES = (
        ('Pending', 'Pending'),
        ('Responded', 'Responded'),
        ('Closed', 'Closed'),
    )

    inquiry_id = models.CharField(max_length=50, unique=True)
    buyer = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='inquiries')
    seller = models.ForeignKey(User, on_delete=models.CASCADE, related_name='received_inquiries')
    shop = models.ForeignKey(Shop, on_delete=models.SET_NULL, null=True, blank=True, related_name='inquiries')
    shoe = models.ForeignKey(Shoe, on_delete=models.SET_NULL, null=True, blank=True, related_name='inquiries')
    buyer_name = models.CharField(max_length=150)
    buyer_email = models.EmailField()
    buyer_phone = models.CharField(max_length=30, blank=True, default='')
    subject = models.CharField(max_length=200, blank=True, default='')
    message = models.TextField()
    requested_size = models.CharField(max_length=50, blank=True, default='')
    offered_price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='Pending')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Inquiry #{self.inquiry_id} from {self.buyer_name} on {self.shoe.name if self.shoe else 'Shoe'}"

    def to_dict(self):
        return {
            'id': self.inquiry_id,
            'buyerName': self.buyer_name,
            'buyerEmail': self.buyer_email,
            'buyerPhone': self.buyer_phone,
            'subject': self.subject,
            'message': self.message,
            'requestedSize': self.requested_size,
            'offeredPrice': float(self.offered_price) if self.offered_price is not None else None,
            'status': self.status,
            'date': self.created_at.strftime('%Y-%m-%d %H:%M'),
            'shoeName': self.shoe.name if self.shoe else '',
            'shoeBrand': self.shoe.brand if self.shoe else '',
            'shoeImage': self.shoe.get_image_url if self.shoe else '',
            'messages': [m.to_dict() for m in self.messages.all().order_by('created_at')]
        }


class InquiryMessage(models.Model):
    inquiry = models.ForeignKey(Inquiry, on_delete=models.CASCADE, related_name='messages')
    sender = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    sender_name = models.CharField(max_length=150)
    message = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Message by {self.sender_name} on #{self.inquiry.inquiry_id}"

    def to_dict(self):
        return {
            'id': self.id,
            'senderName': self.sender_name,
            'message': self.message,
            'date': self.created_at.strftime('%Y-%m-%d %H:%M')
        }


class Order(models.Model):
    STATUS_CHOICES = (
        ('Confirmed', 'Confirmed'),
        ('Processing', 'Processing'),
        ('Dispatched', 'Dispatched'),
        ('Delivered', 'Delivered'),
        ('Cancelled', 'Cancelled'),
        ('Return Requested', 'Return Requested'),
        ('Returned', 'Returned'),
    )

    order_id = models.CharField(max_length=50, unique=True)
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='orders')
    full_name = models.CharField(max_length=150)
    email = models.EmailField(blank=True, default='')
    phone = models.CharField(max_length=30)
    address_line = models.TextField()
    city = models.CharField(max_length=100)
    state = models.CharField(max_length=100)
    pincode = models.CharField(max_length=20)
    delivery_method = models.CharField(max_length=100, default='Standard Delivery')
    payment_method = models.CharField(max_length=100, default='UPI (Google Pay)')
    payment_status = models.CharField(max_length=50, default='Paid')
    status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='Confirmed')
    subtotal = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    shipping = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    discount = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    total = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    razorpay_order_id = models.CharField(max_length=150, blank=True, default='')
    payment_session_id = models.CharField(max_length=255, blank=True, default='')
    payment_reference_id = models.CharField(max_length=150, blank=True, default='')

    # Courier Tracking System
    courier_partner = models.CharField(max_length=100, blank=True, default='')
    tracking_number = models.CharField(max_length=150, blank=True, default='')
    tracking_url = models.CharField(max_length=500, blank=True, default='')

    # Cancellation System
    cancellation_reason = models.TextField(blank=True, default='')
    cancelled_at = models.DateTimeField(null=True, blank=True)

    # Return & Exchange System
    return_status = models.CharField(max_length=50, blank=True, default='')
    return_reason = models.TextField(blank=True, default='')
    return_requested_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Order #{self.order_id} - {self.full_name} (₹{self.total})"

    def to_dict(self):
        can_cancel = (self.status in ('Confirmed', 'Processing') and not self.cancellation_reason)
        can_return = (self.status == 'Delivered' and not self.return_status)

        return {
            'id': self.order_id,
            'date': self.created_at.strftime('%Y-%m-%d'),
            'dateTime': self.created_at.strftime('%d %b %Y, %I:%M %p'),
            'status': self.status,
            'paymentStatus': self.payment_status,
            'paymentMethod': self.payment_method,
            'deliveryMethod': self.delivery_method,
            'razorpayOrderId': self.razorpay_order_id,
            'paymentSessionId': self.payment_session_id,
            'paymentReferenceId': self.payment_reference_id,
            'courierPartner': self.courier_partner,
            'trackingNumber': self.tracking_number,
            'trackingUrl': self.tracking_url,
            'cancellationReason': self.cancellation_reason,
            'cancelledAt': self.cancelled_at.strftime('%Y-%m-%d %H:%M') if self.cancelled_at else None,
            'returnStatus': self.return_status,
            'returnReason': self.return_reason,
            'returnRequestedAt': self.return_requested_at.strftime('%Y-%m-%d %H:%M') if self.return_requested_at else None,
            'canCancel': can_cancel,
            'canReturn': can_return,
            'subtotal': float(self.subtotal),
            'shipping': float(self.shipping),
            'discount': float(self.discount),
            'total': float(self.total),
            'customer': {
                'name': self.full_name,
                'email': self.email,
                'phone': self.phone,
            },
            'shippingAddress': {
                'fullName': self.full_name,
                'phone': self.phone,
                'addressLine': self.address_line,
                'city': self.city,
                'state': self.state,
                'pincode': self.pincode,
            },
            'items': [item.to_dict() for item in self.items.all()]
        }


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='items')
    shoe = models.ForeignKey(Shoe, on_delete=models.SET_NULL, null=True, blank=True, related_name='order_items')
    seller = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='sold_items')
    name = models.CharField(max_length=200)
    brand = models.CharField(max_length=100, blank=True, default='')
    size = models.CharField(max_length=50, default='UK 8')
    price = models.DecimalField(max_digits=10, decimal_places=2)
    quantity = models.PositiveIntegerField(default=1)
    image = models.CharField(max_length=500, blank=True, default='')

    def __str__(self):
        return f"{self.quantity}x {self.name} ({self.size}) in Order #{self.order.order_id}"

    def to_dict(self):
        return {
            'id': f'db-{self.shoe.id}' if self.shoe else f'item-{self.id}',
            'shoeId': self.shoe.id if self.shoe else None,
            'name': self.name,
            'brand': self.brand,
            'size': self.size,
            'price': float(self.price),
            'quantity': self.quantity,
            'image': self.image or 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80',
        }



class WishlistItem(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='wishlist_items', null=True, blank=True)
    shoe = models.ForeignKey(Shoe, on_delete=models.CASCADE, related_name='wishlisted_by')
    session_key = models.CharField(max_length=64, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        user_name = self.user.name if self.user else f"Guest ({self.session_key[:8]})"
        return f"{user_name} - {self.shoe.name}"

    def to_dict(self):
        return {
            'id': self.id,
            'shoeId': f'db-{self.shoe.id}',
            'shoe': self.shoe.to_dict(),
            'createdAt': self.created_at.strftime('%Y-%m-%d %H:%M:%S'),
        }


class Review(models.Model):
    RATING_CHOICES = [(i, f"{i} Stars") for i in range(1, 6)]

    shoe = models.ForeignKey(Shoe, on_delete=models.CASCADE, related_name='reviews')
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='shoe_reviews')
    user_name = models.CharField(max_length=120)
    user_email = models.EmailField(blank=True, default='')
    rating = models.PositiveSmallIntegerField(default=5, choices=RATING_CHOICES)
    title = models.CharField(max_length=200, blank=True, default='')
    comment = models.TextField()
    is_verified_purchase = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user_name} - {self.rating}★ on {self.shoe.name}"

    def to_dict(self):
        return {
            'id': self.id,
            'shoeId': f"db-{self.shoe.id}",
            'shoeName': self.shoe.name,
            'userName': self.user_name,
            'rating': self.rating,
            'title': self.title,
            'comment': self.comment,
            'isVerifiedPurchase': self.is_verified_purchase,
            'createdAt': self.created_at.strftime('%b %d, %Y'),
            'avatarLetter': self.user_name[:1].upper() if self.user_name else 'U',
        }


class Coupon(models.Model):
    code = models.CharField(max_length=50, unique=True)
    description = models.CharField(max_length=200, blank=True, default='')
    discount_percent = models.PositiveIntegerField(default=0, help_text="Percentage discount, e.g. 10 for 10%")
    discount_flat = models.DecimalField(max_digits=10, decimal_places=2, default=0, help_text="Flat discount in INR, e.g. 1000")
    min_order_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    max_discount = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    is_active = models.BooleanField(default=True)
    usage_limit = models.PositiveIntegerField(default=1000)
    times_used = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.code} ({self.discount_percent}% off / ₹{self.discount_flat})"

    def to_dict(self):
        return {
            'id': self.id,
            'code': self.code,
            'description': self.description,
            'discountPercent': self.discount_percent,
            'discountFlat': float(self.discount_flat),
            'minOrderAmount': float(self.min_order_amount),
            'maxDiscount': float(self.max_discount) if self.max_discount else None,
            'isActive': self.is_active,
        }


class CartItem(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='cart_items', null=True, blank=True)
    session_key = models.CharField(max_length=64, blank=True, default='')
    shoe = models.ForeignKey(Shoe, on_delete=models.CASCADE, related_name='cart_items')
    size = models.CharField(max_length=50, default='UK 8')
    quantity = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        user_name = self.user.name if self.user else f"Guest ({self.session_key[:8]})"
        return f"{user_name} - {self.shoe.name} ({self.size}) x{self.quantity}"

    def to_dict(self):
        p_dict = self.shoe.to_dict()
        unit_price = float(self.shoe.price)
        return {
            'id': self.id,
            'productId': f'db-{self.shoe.id}',
            'dbId': self.shoe.id,
            'size': self.size,
            'quantity': self.quantity,
            'product': p_dict,
            'unitPrice': unit_price,
            'lineTotal': round(unit_price * self.quantity, 2),
            'stock': self.shoe.stock,
        }


class ShopSubscriber(models.Model):
    shop = models.ForeignKey(Shop, on_delete=models.CASCADE, related_name='subscribers', null=True, blank=True)
    shop_slug = models.CharField(max_length=150, blank=True, default='')
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='followed_shops')
    email = models.EmailField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        target = self.shop.name if self.shop else (self.shop_slug or 'ListedShoes')
        return f"{self.email} subscribed to {target}"


class SubscriptionPlan(models.Model):
    name = models.CharField(max_length=100)
    code = models.CharField(max_length=50, unique=True)
    tagline = models.CharField(max_length=200, blank=True, default='')
    monthly_price = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    yearly_price = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    max_shoes = models.IntegerField(default=10, help_text="-1 or 0 for unlimited")
    commission_rate = models.DecimalField(max_digits=5, decimal_places=2, default=8.00, help_text="Platform commission % on sales")
    features_list = models.TextField(blank=True, default='["Up to 10 shoe listings", "Standard seller dashboard", "8% platform commission"]')
    can_use_subdomain = models.BooleanField(default=True)
    can_use_custom_domain = models.BooleanField(default=False)
    has_analytics = models.BooleanField(default=False)
    priority_support = models.BooleanField(default=False)
    badge = models.CharField(max_length=50, blank=True, default='')
    is_active = models.BooleanField(default=True)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['sort_order', 'monthly_price']

    def __str__(self):
        return f"{self.name} (₹{self.monthly_price}/mo)"

    def get_features(self):
        import json
        try:
            return json.loads(self.features_list)
        except Exception:
            return [f.strip() for f in self.features_list.split('\n') if f.strip()]

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'code': self.code,
            'tagline': self.tagline,
            'monthlyPrice': float(self.monthly_price),
            'yearlyPrice': float(self.yearly_price),
            'yearlyMonthlyEquivalent': round(float(self.yearly_price) / 12, 2) if self.yearly_price > 0 else 0,
            'maxShoes': self.max_shoes,
            'isUnlimited': self.max_shoes <= 0,
            'commissionRate': float(self.commission_rate),
            'features': self.get_features(),
            'canUseSubdomain': self.can_use_subdomain,
            'canUseCustomDomain': self.can_use_custom_domain,
            'hasAnalytics': self.has_analytics,
            'prioritySupport': self.priority_support,
            'badge': self.badge,
            'isActive': self.is_active,
        }


class SellerSubscription(models.Model):
    STATUS_CHOICES = (
        ('active', 'Active'),
        ('expired', 'Expired'),
        ('cancelled', 'Cancelled'),
        ('pending', 'Pending Payment'),
    )
    BILLING_CHOICES = (
        ('monthly', 'Monthly'),
        ('yearly', 'Yearly'),
    )

    shop = models.ForeignKey(Shop, on_delete=models.CASCADE, related_name='subscriptions')
    seller = models.ForeignKey(User, on_delete=models.CASCADE, related_name='subscriptions')
    plan = models.ForeignKey(SubscriptionPlan, on_delete=models.SET_NULL, null=True, blank=True, related_name='subscribers')
    billing_cycle = models.CharField(max_length=20, choices=BILLING_CHOICES, default='monthly')
    amount_paid = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='active')
    started_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    payment_reference = models.CharField(max_length=150, blank=True, default='')
    auto_renew = models.BooleanField(default=True)

    class Meta:
        ordering = ['-started_at']

    def __str__(self):
        return f"{self.shop.name} - {self.plan.name if self.plan else self.shop.subscription_plan} ({self.status})"

    def to_dict(self):
        return {
            'id': self.id,
            'shopId': self.shop_id,
            'shopName': self.shop.name,
            'planName': self.plan.name if self.plan else self.shop.subscription_plan,
            'planCode': self.plan.code if self.plan else self.shop.subscription_plan,
            'billingCycle': self.billing_cycle,
            'amountPaid': float(self.amount_paid),
            'status': self.status,
            'startedAt': self.started_at.strftime('%Y-%m-%d %H:%M'),
            'expiresAt': self.expires_at.strftime('%Y-%m-%d') if self.expires_at else 'Lifetime',
            'autoRenew': self.auto_renew,
        }


class VendorPayout(models.Model):
    STATUS_CHOICES = (
        ('Pending', 'Pending'),
        ('Processing', 'Processing'),
        ('Completed', 'Completed'),
        ('Rejected', 'Rejected'),
    )

    payout_id = models.CharField(max_length=50, unique=True)
    shop = models.ForeignKey(Shop, on_delete=models.CASCADE, related_name='payouts')
    seller = models.ForeignKey(User, on_delete=models.CASCADE, related_name='vendor_payouts')
    amount = models.DecimalField(max_digits=12, decimal_places=2, help_text="Gross requested amount")
    platform_fee = models.DecimalField(max_digits=10, decimal_places=2, default=0.00, help_text="Fee/TDS deduction if any")
    net_payout = models.DecimalField(max_digits=12, decimal_places=2, help_text="Amount paid out to vendor")
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='Pending')
    payout_method = models.CharField(max_length=50, default='Bank Transfer')
    destination_details = models.TextField(blank=True, default='', help_text="Bank account or UPI ID used")
    transaction_reference = models.CharField(max_length=150, blank=True, default='', help_text="Bank UTR / IMPS ref")
    notes = models.TextField(blank=True, default='')
    requested_at = models.DateTimeField(auto_now_add=True)
    processed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-requested_at']

    def __str__(self):
        return f"Payout #{self.payout_id} - {self.shop.name} (₹{self.net_payout}) [{self.status}]"

    def to_dict(self):
        return {
            'id': self.payout_id,
            'shopName': self.shop.name,
            'sellerName': self.seller.name,
            'amount': float(self.amount),
            'platformFee': float(self.platform_fee),
            'netPayout': float(self.net_payout),
            'status': self.status,
            'payoutMethod': self.payout_method,
            'destination': self.destination_details,
            'transactionRef': self.transaction_reference,
            'notes': self.notes,
            'requestedAt': self.requested_at.strftime('%Y-%m-%d %H:%M'),
            'processedAt': self.processed_at.strftime('%Y-%m-%d %H:%M') if self.processed_at else None,
        }


class VendorEarningRecord(models.Model):
    shop = models.ForeignKey(Shop, on_delete=models.CASCADE, related_name='earnings')
    seller = models.ForeignKey(User, on_delete=models.CASCADE, related_name='earnings_records')
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='vendor_earnings')
    order_item = models.ForeignKey(OrderItem, on_delete=models.CASCADE, null=True, blank=True, related_name='earnings_record')
    gross_amount = models.DecimalField(max_digits=12, decimal_places=2)
    commission_rate = models.DecimalField(max_digits=5, decimal_places=2, default=5.00)
    commission_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    net_earnings = models.DecimalField(max_digits=12, decimal_places=2)
    payout = models.ForeignKey(VendorPayout, on_delete=models.SET_NULL, null=True, blank=True, related_name='settled_earnings')
    is_settled = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Earning on Order #{self.order.order_id} - {self.shop.name}: ₹{self.net_earnings}"








class Notification(models.Model):
    NOTIFICATION_TYPES = (
        ('order', 'Order Update'),
        ('inquiry', 'Price Inquiry / Offer'),
        ('concierge', 'Concierge Support'),
        ('promo', 'Promotion & Discount'),
        ('system', 'System Alert'),
    )

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='notifications')
    title = models.CharField(max_length=200)
    message = models.TextField()
    notification_type = models.CharField(max_length=50, choices=NOTIFICATION_TYPES, default='system')
    link = models.CharField(max_length=300, blank=True, default='')
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user.name if self.user else 'User'}: {self.title} ({'Read' if self.is_read else 'Unread'})"

    def to_dict(self):
        from django.utils.timesince import timesince
        return {
            'id': self.id,
            'title': self.title,
            'message': self.message,
            'type': self.notification_type,
            'link': self.link or '#',
            'isRead': self.is_read,
            'timeAgo': f"{timesince(self.created_at).split(',')[0]} ago",
            'createdAt': self.created_at.strftime('%Y-%m-%d %H:%M')
        }
