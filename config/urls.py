"""
URL configuration for config project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.1/topics/http/urls/
"""
from django.contrib import admin
from django.urls import include, path
from django.conf import settings
from django.conf.urls.static import static
from django.conf.urls.i18n import i18n_patterns
from django.urls import path, include

# urlpatterns = [
#     path('admin/', admin.site.urls),
#     path('', include('seller.urls')),
#     path('', include('User.urls')),
#     path('', include('admin_site.urls')),
# ]

from django.urls import path, include, re_path
from django.shortcuts import redirect
from django.http import HttpResponse
from django.views.static import serve


def favicon_view(request):
    """Serve a lightweight Tready Shoes SVG favicon so /favicon.ico never returns 404."""
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
        '<rect width="64" height="64" rx="14" fill="#1b241d"/>'
        '<text x="32" y="42" text-anchor="middle" fill="#ffffff" '
        'font-family="Georgia,serif" font-size="28" font-weight="700">LS</text>'
        '</svg>'
    )
    return HttpResponse(svg, content_type='image/svg+xml')


def redirect_clean_url(request, filename):
    lang = getattr(request, 'LANGUAGE_CODE', 'en')
    base_name = filename[:-5] if filename.endswith('.html') else filename
    if base_name in ('index', 'home'):
        target = f'/{lang}/'
    elif base_name in ('product', 'product-detail'):
        target = f'/{lang}/product/'
    else:
        target = f'/{lang}/{base_name}/'
    query = request.META.get('QUERY_STRING')
    if query:
        target += f'?{query}'
    return redirect(target, permanent=True)

urlpatterns = [
    path('favicon.ico', favicon_view, name='favicon'),
    path('i18n/', include('django.conf.urls.i18n')),
    path('api/admin/update-user/', views_admin_update_user := __import__('admin_site.views', fromlist=['admin_update_user_ajax']).admin_update_user_ajax),
    path('api/admin/update-order-status/', views_admin_update_order := __import__('admin_site.views', fromlist=['admin_update_order_status_ajax']).admin_update_order_status_ajax),
    path('api/admin/shoe/create/', views_shoe_create := __import__('admin_site.views', fromlist=['admin_shoe_create_api']).admin_shoe_create_api),
    path('api/admin/shoe/update/', views_shoe_update := __import__('admin_site.views', fromlist=['admin_shoe_update_api']).admin_shoe_update_api),
    path('api/admin/shoe/delete/', views_shoe_delete := __import__('admin_site.views', fromlist=['admin_shoe_delete_api']).admin_shoe_delete_api),
    path('api/admin/user/create/', views_user_create := __import__('admin_site.views', fromlist=['admin_user_create_api']).admin_user_create_api),
    path('api/admin/user/update/', views_user_update := __import__('admin_site.views', fromlist=['admin_user_update_api']).admin_user_update_api),
    path('api/admin/user/delete/', views_user_delete := __import__('admin_site.views', fromlist=['admin_user_delete_api']).admin_user_delete_api),
    path('api/admin/order/create/', views_order_create := __import__('admin_site.views', fromlist=['admin_order_create_api']).admin_order_create_api),
    path('api/admin/order/update/', views_order_update := __import__('admin_site.views', fromlist=['admin_order_update_api']).admin_order_update_api),
    path('api/admin/order/delete/', views_order_delete := __import__('admin_site.views', fromlist=['admin_order_delete_api']).admin_order_delete_api),
    path('api/admin/inquiry/reply/', views_inq_reply := __import__('admin_site.views', fromlist=['admin_inquiry_reply_api']).admin_inquiry_reply_api),
    path('api/admin/inquiry/delete/', views_inq_delete := __import__('admin_site.views', fromlist=['admin_inquiry_delete_api']).admin_inquiry_delete_api),
    path('api/admin/inquiry/status/', views_inq_status := __import__('admin_site.views', fromlist=['admin_inquiry_status_api']).admin_inquiry_status_api),
    # Master Custom Admin Advanced Management APIs (Coupons, Reviews, Returns, Payouts, SaaS, Restock, Exports)
    path('api/admin/coupon/create/', __import__('admin_site.views', fromlist=['admin_coupon_create_api']).admin_coupon_create_api),
    path('api/admin/coupon/update/', __import__('admin_site.views', fromlist=['admin_coupon_update_api']).admin_coupon_update_api),
    path('api/admin/coupon/delete/', __import__('admin_site.views', fromlist=['admin_coupon_delete_api']).admin_coupon_delete_api),
    path('api/admin/review/toggle-verified/', __import__('admin_site.views', fromlist=['admin_review_toggle_verified_api']).admin_review_toggle_verified_api),
    path('api/admin/review/delete/', __import__('admin_site.views', fromlist=['admin_review_delete_api']).admin_review_delete_api),
    path('api/admin/returns/action/', __import__('admin_site.views', fromlist=['admin_return_action_api']).admin_return_action_api),
    path('api/admin/payouts/action/', __import__('admin_site.views', fromlist=['admin_payout_action_api']).admin_payout_action_api),
    path('api/admin/payouts/delete/', __import__('admin_site.views', fromlist=['admin_payout_delete_api']).admin_payout_delete_api),
    path('api/admin/shop/toggle-verify/', __import__('admin_site.views', fromlist=['admin_shop_toggle_verify_api']).admin_shop_toggle_verify_api),
    path('api/admin/shop/update-saas/', __import__('admin_site.views', fromlist=['admin_shop_update_saas_api']).admin_shop_update_saas_api),
    path('api/admin/shoe/quick-restock/', __import__('admin_site.views', fromlist=['admin_shoe_quick_restock_api']).admin_shoe_quick_restock_api),
    path('api/admin/export/orders/', __import__('admin_site.views', fromlist=['admin_export_orders_csv']).admin_export_orders_csv),
    path('api/admin/export/customers/', __import__('admin_site.views', fromlist=['admin_export_customers_csv']).admin_export_customers_csv),
    path('api/admin/export/catalog/', __import__('admin_site.views', fromlist=['admin_export_catalog_csv']).admin_export_catalog_csv),

    path('api/seller/update-shop/', views_seller_update_shop := __import__('seller.views', fromlist=['update_shop_profile_view']).update_shop_profile_view),
    # Dedicated Seller Fulfillment API & Shipping Label
    path('api/seller/orders/fulfill/', __import__('seller.views', fromlist=['seller_fulfill_order_api']).seller_fulfill_order_api),
    # Dedicated Seller Inquiries Desk & Discount APIs
    path('api/seller/inquiries/action/', __import__('seller.views', fromlist=['seller_inquiry_action_api']).seller_inquiry_action_api),
    path('api/seller/shoes/apply-discount/', __import__('seller.views', fromlist=['seller_apply_discount_api']).seller_apply_discount_api),

    path('seller-orders/<str:order_id>/shipping-label/', __import__('seller.views', fromlist=['seller_shipping_label_view']).seller_shipping_label_view),

    path('api/razorpay/create-order/', views_rzp_create := __import__('admin_site.views', fromlist=['create_razorpay_order_view']).create_razorpay_order_view),
    path('api/razorpay/verify-payment/', views_rzp_verify := __import__('admin_site.views', fromlist=['verify_razorpay_payment_view']).verify_razorpay_payment_view),
    path('api/razorpay/webhook/', views_rzp_webhook := __import__('admin_site.views', fromlist=['razorpay_webhook_view']).razorpay_webhook_view),
    path('api/reviews/submit/', views_review_submit := __import__('admin_site.views', fromlist=['submit_review_view']).submit_review_view),
    path('api/reviews/<str:shoe_id>/', views_reviews_api := __import__('admin_site.views', fromlist=['shoe_reviews_api']).shoe_reviews_api),
    path('orders/<str:order_id>/invoice/', views_invoice_dl := __import__('admin_site.views', fromlist=['download_invoice_pdf_view']).download_invoice_pdf_view),
    path('api/order/<str:order_id>/invoice/', views_api_invoice_dl := __import__('admin_site.views', fromlist=['download_invoice_pdf_view']).download_invoice_pdf_view),
    path('api/orders/<str:order_id>/cancel/', views_order_cancel := __import__('admin_site.views', fromlist=['cancel_order_api']).cancel_order_api),
    path('api/orders/<str:order_id>/return/', views_order_return := __import__('admin_site.views', fromlist=['return_order_api']).return_order_api),
    path('api/orders/<str:order_id>/tracking/', views_order_track := __import__('admin_site.views', fromlist=['order_tracking_api']).order_tracking_api),
    path('api/place-order/', views_place_order := __import__('admin_site.views', fromlist=['place_order_view']).place_order_view),
    path('api/coupons/apply/', views_coupon_apply := __import__('admin_site.views', fromlist=['apply_coupon_api']).apply_coupon_api),
    path('api/cart/', views_cart_list := __import__('admin_site.views', fromlist=['cart_list_api']).cart_list_api),
    path('api/cart/add/', views_cart_add := __import__('admin_site.views', fromlist=['cart_add_api']).cart_add_api),
    path('api/cart/update/', views_cart_update := __import__('admin_site.views', fromlist=['cart_update_api']).cart_update_api),
    path('api/cart/remove/', views_cart_remove := __import__('admin_site.views', fromlist=['cart_remove_api']).cart_remove_api),
    path('api/cart/clear/', views_cart_clear := __import__('admin_site.views', fromlist=['cart_clear_api']).cart_clear_api),
    path('api/cart/sync/', views_cart_sync := __import__('admin_site.views', fromlist=['cart_sync_api']).cart_sync_api),
    path('api/notifications/', __import__('admin_site.views', fromlist=['notification_list_api']).notification_list_api),
    path('api/notifications/mark-read/', __import__('admin_site.views', fromlist=['notification_mark_read_api']).notification_mark_read_api),
    path('api/user/avatar/', __import__('User.views', fromlist=['user_avatar_api']).user_avatar_api, name='api_user_avatar'),
    path('api/wishlist/toggle/<str:shoe_id>/', views_wishlist_toggle := __import__('admin_site.views', fromlist=['wishlist_toggle_view']).wishlist_toggle_view),
    path('api/wishlist/sync/', views_wishlist_sync := __import__('admin_site.views', fromlist=['wishlist_sync_view']).wishlist_sync_view),
    path('api/addresses/', views_addr_list := __import__('admin_site.views', fromlist=['address_list_api']).address_list_api),
    path('api/addresses/add/', views_addr_add := __import__('admin_site.views', fromlist=['address_create_api']).address_create_api),
    path('api/addresses/delete/<int:addr_id>/', views_addr_del := __import__('admin_site.views', fromlist=['address_delete_api']).address_delete_api),
    path('api/addresses/set-default/<int:addr_id>/', views_addr_def := __import__('admin_site.views', fromlist=['address_set_default_api']).address_set_default_api),
    path('api/shops/subscribe/', views_shop_sub := __import__('admin_site.views', fromlist=['subscribe_shop_api']).subscribe_shop_api),
    path('api/shops/verify-pin/', views_shop_pin := __import__('admin_site.views', fromlist=['verify_shop_pin_api']).verify_shop_pin_api),
    path('api/inquiries/submit/', views_inq_submit := __import__('admin_site.views', fromlist=['submit_inquiry_view']).submit_inquiry_view),

    # SaaS Multi-tenant & Vendor Subscriptions / Payouts / REST v1 APIs
    path('api/saas/plans/', views_saas_plans := __import__('seller.saas_views', fromlist=['get_subscription_plans_api']).get_subscription_plans_api),
    path('api/saas/subscribe/', views_saas_sub := __import__('seller.saas_views', fromlist=['subscribe_plan_api']).subscribe_plan_api),
    path('api/saas/financials/', views_saas_fin := __import__('seller.saas_views', fromlist=['get_vendor_financials_api']).get_vendor_financials_api),
    path('api/saas/payouts/request/', views_saas_po := __import__('seller.saas_views', fromlist=['request_payout_api']).request_payout_api),
    path('api/saas/bank-details/update/', views_saas_bank := __import__('seller.saas_views', fromlist=['update_bank_details_api']).update_bank_details_api),
    path('api/admin/process-payout/', views_admin_po := __import__('seller.saas_views', fromlist=['admin_process_payout_api']).admin_process_payout_api),

    # Public Mobile & Developer REST API v1
    path('api/v1/products/', views_v1_prods := __import__('seller.saas_views', fromlist=['api_v1_products']).api_v1_products),
    path('api/v1/products/<str:shoe_id>/', views_v1_pdetail := __import__('seller.saas_views', fromlist=['api_v1_product_detail']).api_v1_product_detail),
    path('api/v1/shops/', views_v1_shops := __import__('seller.saas_views', fromlist=['api_v1_shops']).api_v1_shops),
    path('api/v1/shops/<str:shop_slug>/', views_v1_sdetail := __import__('seller.saas_views', fromlist=['api_v1_shop_detail']).api_v1_shop_detail),

    re_path(r'^(?:.*/)?(?P<filename>[^/]+\.html)$', redirect_clean_url),
]

urlpatterns += i18n_patterns(
    path('admin/', admin.site.urls),
    re_path(r'^(?:.*/)?(?P<filename>[^/]+\.html)$', redirect_clean_url),
    path('', include('seller.urls')),
    path('', include('User.urls')),
    path('', include('admin_site.urls')),
)

# Serve uploaded user/product media files in both DEBUG=True and production (Render)
urlpatterns += [
    re_path(r'^media/(?P<path>.*)$', serve, {'document_root': settings.MEDIA_ROOT}),
]
if settings.DEBUG:
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)
# Custom Global HTTP Error Handlers
handler404 = 'admin_site.views.custom_404_view'
handler500 = 'admin_site.views.custom_500_view'
