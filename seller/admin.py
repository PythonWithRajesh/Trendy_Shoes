from django.contrib import admin
from .models import (
    Brand, Category, Shop, Shoe, ShoeVariant, ShoeImage,
    Inquiry, InquiryMessage, Order, OrderItem, Review, CartItem,
    Coupon, WishlistItem, ShopSubscriber, Notification
)


@admin.register(Brand)
class BrandAdmin(admin.ModelAdmin):
    list_display = ('name', 'slug', 'is_active', 'created_at')
    list_filter = ('is_active', 'created_at')
    search_fields = ('name', 'slug', 'description')
    prepopulated_fields = {'slug': ('name',)}


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ('name', 'slug', 'parent', 'is_active', 'created_at')
    list_filter = ('is_active', 'created_at')
    search_fields = ('name', 'slug')
    prepopulated_fields = {'slug': ('name',)}


@admin.register(Shop)
class ShopAdmin(admin.ModelAdmin):
    list_display = ('name', 'owner', 'location', 'subscription_plan', 'visibility', 'is_verified', 'status', 'rating', 'created_at')
    list_filter = ('is_verified', 'status', 'subscription_plan', 'visibility', 'created_at')
    search_fields = ('name', 'owner__name', 'owner__email', 'location')
    prepopulated_fields = {'slug': ('name',)}


class ShoeVariantInline(admin.TabularInline):
    model = ShoeVariant
    extra = 1
    fields = ('size', 'colour', 'sku', 'price', 'stock', 'is_active')


class ShoeImageInline(admin.TabularInline):
    model = ShoeImage
    extra = 1
    fields = ('image', 'image_url', 'alt_text', 'sort_order')


@admin.register(Shoe)
class ShoeAdmin(admin.ModelAdmin):
    list_display = ('name', 'brand', 'shop', 'seller', 'category', 'price', 'stock', 'condition', 'is_published', 'created_at')
    list_filter = ('is_published', 'brand', 'category', 'condition', 'created_at')
    search_fields = ('name', 'brand', 'model', 'sku', 'colorway')
    list_editable = ('price', 'stock', 'is_published')
    readonly_fields = ('created_at', 'updated_at')
    inlines = [ShoeVariantInline, ShoeImageInline]
    ordering = ('-created_at',)


@admin.register(ShoeVariant)
class ShoeVariantAdmin(admin.ModelAdmin):
    list_display = ('shoe', 'size', 'colour', 'price', 'stock', 'is_active')
    list_filter = ('size', 'is_active')
    search_fields = ('shoe__name', 'size', 'sku')


class InquiryMessageInline(admin.TabularInline):
    model = InquiryMessage
    extra = 0
    readonly_fields = ('sender_name', 'message', 'created_at')
    can_delete = False


@admin.register(Inquiry)
class InquiryAdmin(admin.ModelAdmin):
    list_display = ('inquiry_id', 'buyer_name', 'seller', 'shoe', 'requested_size', 'offered_price', 'status', 'created_at')
    list_filter = ('status', 'created_at')
    search_fields = ('inquiry_id', 'buyer_name', 'buyer_email', 'shoe__name')
    list_editable = ('status',)
    readonly_fields = ('inquiry_id', 'created_at', 'updated_at')
    inlines = [InquiryMessageInline]
    ordering = ('-created_at',)

    def save_formset(self, request, form, formset, change):
        instances = formset.save(commit=False)
        for obj in instances:
            if isinstance(obj, InquiryMessage) and not obj.pk:
                obj.sender_name = obj.sender_name or getattr(request.user, 'username', 'Listed Admin')
                obj.save()
                if form.instance and form.instance.buyer_email:
                    try:
                        from admin_site.emails import send_inquiry_reply_email_async
                        send_inquiry_reply_email_async(
                            inquiry=form.instance,
                            reply_message=obj.message,
                            domain=request.get_host() or '127.0.0.1:8000'
                        )
                    except Exception:
                        pass
            else:
                obj.save()
        formset.save_m2m()


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    fields = ('name', 'brand', 'size', 'price', 'quantity', 'seller')
    readonly_fields = ('name', 'brand', 'size', 'price', 'quantity', 'seller')
    can_delete = False


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ('order_id', 'full_name', 'total', 'payment_status', 'status', 'courier_partner', 'tracking_number', 'return_status', 'created_at')
    list_filter = ('status', 'return_status', 'payment_status', 'courier_partner', 'created_at')
    search_fields = ('order_id', 'razorpay_order_id', 'tracking_number', 'courier_partner', 'full_name', 'email', 'phone', 'city')
    list_editable = ('status', 'payment_status')
    readonly_fields = ('order_id', 'razorpay_order_id', 'payment_session_id', 'payment_reference_id', 'cancelled_at', 'return_requested_at', 'created_at', 'updated_at')
    inlines = [OrderItemInline]
    ordering = ('-created_at',)


@admin.register(OrderItem)
class OrderItemAdmin(admin.ModelAdmin):
    list_display = ('order', 'name', 'brand', 'size', 'price', 'quantity', 'seller')
    list_filter = ('brand', 'size')
    search_fields = ('name', 'brand', 'order__order_id')
    ordering = ('-order__created_at',)


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ('shoe', 'user_name', 'rating', 'title', 'is_verified_purchase', 'created_at')
    list_filter = ('rating', 'is_verified_purchase', 'created_at')
    search_fields = ('shoe__name', 'user_name', 'user_email', 'title', 'comment')
    readonly_fields = ('created_at', 'updated_at')
    ordering = ('-created_at',)


@admin.register(CartItem)
class CartItemAdmin(admin.ModelAdmin):
    list_display = ('id', 'shoe', 'user', 'session_key', 'size', 'quantity', 'created_at')
    list_filter = ('size', 'created_at')
    search_fields = ('shoe__name', 'user__name', 'user__email', 'session_key')
    ordering = ('-created_at',)


@admin.register(Coupon)
class CouponAdmin(admin.ModelAdmin):
    list_display = ('code', 'discount_percent', 'discount_flat', 'min_order_amount', 'max_discount', 'is_active', 'times_used', 'usage_limit', 'created_at')
    list_filter = ('is_active', 'created_at')
    search_fields = ('code', 'description')
    list_editable = ('is_active', 'discount_percent', 'discount_flat')
    ordering = ('-created_at',)


@admin.register(WishlistItem)
class WishlistItemAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'shoe', 'session_key', 'created_at')
    list_filter = ('created_at',)
    search_fields = ('user__name', 'user__email', 'shoe__name', 'session_key')
    ordering = ('-created_at',)


@admin.register(ShopSubscriber)
class ShopSubscriberAdmin(admin.ModelAdmin):
    list_display = ('id', 'email', 'shop', 'shop_slug', 'user', 'created_at')
    list_filter = ('created_at',)
    search_fields = ('email', 'shop__name', 'shop_slug')
    ordering = ('-created_at',)






@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'title', 'notification_type', 'is_read', 'created_at')
    list_filter = ('notification_type', 'is_read', 'created_at')
    search_fields = ('user__name', 'user__email', 'title', 'message')
    list_editable = ('is_read',)
    ordering = ('-created_at',)
