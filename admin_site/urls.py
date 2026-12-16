from django.urls import path
from . import views

urlpatterns = [
    # Boutique & product clean routes
    path('s/<slug:shop_slug>/', views.shop_detail_view, name='shop_by_slug'),
    path('s/<slug:shop_slug>/shoe/<slug:shoe_slug>/', views.product_detail_view, name='product_by_slug'),

    # Marketplace & Products
    path('marketplace/', views.marketplace_view, name='marketplace'),
    path('marketplace.html', views.marketplace_view, name='marketplace_html'),
    path('product/', views.product_detail_view, name='product_detail'),
    path('product/<str:shoe_id>/', views.product_detail_view, name='product_detail_by_id'),
    path('product.html', views.product_detail_view, name='product_detail_html'),
    path('product-detail/', views.product_detail_view, name='product_detail_alt'),
    path('product-detail/<str:shoe_id>/', views.product_detail_view, name='product_detail_alt_by_id'),
    path('product-detail.html', views.product_detail_view, name='product_detail_alt_html'),

    # Shops & Boutiques
    path('shops/', views.shops_view, name='shops'),
    path('shops.html', views.shops_view, name='shops_html'),
    path('shop/', views.shop_detail_view, name='shop_detail_short'),
    path('shop-detail/', views.shop_detail_view, name='shop_detail'),
    path('shop-detail.html', views.shop_detail_view, name='shop_detail_html'),

    # Brands
    path('brands/', views.brands_view, name='brands'),
    path('brands.html', views.brands_view, name='brands_html'),
    path('brand-detail/', views.brand_detail_view, name='brand_detail'),
    path('brand-detail.html', views.brand_detail_view, name='brand_detail_html'),

    # Prices
    path('prices/', views.prices_view, name='prices'),
    path('prices.html', views.prices_view, name='prices_html'),

    # Cart & Checkout
    path('cart/', views.cart_view, name='cart'),
    path('cart.html', views.cart_view, name='cart_html'),
    path('api/cart/', views.cart_list_api, name='api_cart_list'),
    path('api/cart/add/', views.cart_add_api, name='api_cart_add'),
    path('api/cart/update/', views.cart_update_api, name='api_cart_update'),
    path('api/cart/remove/', views.cart_remove_api, name='api_cart_remove'),
    path('api/cart/clear/', views.cart_clear_api, name='api_cart_clear'),
    path('api/cart/sync/', views.cart_sync_api, name='api_cart_sync'),

    # Notifications APIs
    path('api/notifications/', views.notification_list_api, name='api_notification_list'),
    path('api/notifications/mark-read/', views.notification_mark_read_api, name='api_notification_mark_read'),
    path('checkout/', views.checkout_view, name='checkout'),
    path('place-order/', views.place_order_view, name='place_order'),
    path('api/place-order/', views.place_order_view, name='api_place_order'),
    path('api/addresses/', views.address_list_api, name='api_address_list'),
    path('api/addresses/add/', views.address_create_api, name='api_address_add'),
    path('api/addresses/delete/<int:addr_id>/', views.address_delete_api, name='api_address_delete'),
    path('api/addresses/set-default/<int:addr_id>/', views.address_set_default_api, name='api_address_set_default'),
    path('api/razorpay/create-order/', views.create_razorpay_order_view, name='rzp_create_order'),
    path('api/razorpay/verify-payment/', views.verify_razorpay_payment_view, name='rzp_verify_payment'),
    path('api/razorpay/webhook/', views.razorpay_webhook_view, name='rzp_webhook'),

    # Wishlist & Orders
    path('wishlist/', views.wishlist_view, name='wishlist'),
    path('wishlist.html', views.wishlist_view, name='wishlist_html'),
    path('wishlist/toggle/<str:shoe_id>/', views.wishlist_toggle_view, name='wishlist_toggle'),
    path('wishlist/remove/<str:shoe_id>/', views.wishlist_remove_view, name='wishlist_remove'),
    path('wishlist/clear/', views.wishlist_clear_view, name='wishlist_clear'),
    path('wishlist/sync/', views.wishlist_sync_view, name='wishlist_sync'),
    path('wishlist/move-to-cart/<str:shoe_id>/', views.wishlist_move_to_cart_view, name='wishlist_move_to_cart'),
    path('orders/', views.orders_view, name='orders'),
    path('orders.html', views.orders_view, name='orders_html'),
    path('orders/<str:order_id>/invoice/', views.download_invoice_pdf_view, name='download_invoice_pdf'),
    path('api/order/<str:order_id>/invoice/', views.download_invoice_pdf_view, name='api_download_invoice_pdf'),
    path('api/orders/<str:order_id>/cancel/', views.cancel_order_api, name='api_cancel_order'),
    path('api/orders/<str:order_id>/return/', views.return_order_api, name='api_return_order'),
    path('api/orders/<str:order_id>/tracking/', views.order_tracking_api, name='api_order_tracking'),

    # Inquiry & Reviews & Coupons & Shop Actions
    path('submit-inquiry/', views.submit_inquiry_view, name='submit_inquiry'),
    path('api/inquiries/submit/', views.submit_inquiry_view, name='api_submit_inquiry'),
    path('api/shops/subscribe/', views.subscribe_shop_api, name='api_subscribe_shop'),
    path('api/shops/verify-pin/', views.verify_shop_pin_api, name='api_verify_shop_pin'),
    path('api/reviews/submit/', views.submit_review_view, name='submit_review'),
    path('api/coupons/apply/', views.apply_coupon_api, name='apply_coupon_api'),

    # Dashboards
    path('dashboard/', views.dashboard_view, name='dashboard'),
    path('dashboard.html', views.dashboard_view, name='dashboard_html'),
    path('seller-dashboard/', views.seller_dashboard_view, name='seller_dashboard'),
    path('seller-dashboard.html', views.seller_dashboard_view, name='seller_dashboard_html'),
    path('seller-products/', views.seller_products_view, name='seller_products'),
    path('seller-products.html', views.seller_products_view, name='seller_products_html'),
    path('add-shoe/', views.add_shoe_view, name='add_shoe'),
    path('add-shoe.html', views.add_shoe_view, name='add_shoe_html'),

    # Master Custom Admin Portal
    path('custom-admin/', views.custom_admin_view, name='custom_admin'),
    path('custom-admin.html', views.custom_admin_view, name='custom_admin_html'),
    path('custom_admin/', views.custom_admin_view, name='custom_admin_alt'),
    path('admin-portal/', views.custom_admin_view, name='admin_portal'),
    path('admin-portal.html', views.custom_admin_view, name='admin_portal_html'),
    path('api/admin/update-user/', views.admin_update_user_ajax, name='admin_update_user_ajax'),
    path('api/admin/update-order-status/', views.admin_update_order_status_ajax, name='admin_update_order_status_ajax'),

    # Master Custom Admin Portal CRUD APIs (Shoes, Users, Orders)
    path('api/admin/shoe/create/', views.admin_shoe_create_api, name='admin_shoe_create_api'),
    path('api/admin/shoe/update/', views.admin_shoe_update_api, name='admin_shoe_update_api'),
    path('api/admin/shoe/delete/', views.admin_shoe_delete_api, name='admin_shoe_delete_api'),
    path('api/admin/user/create/', views.admin_user_create_api, name='admin_user_create_api'),
    path('api/admin/user/update/', views.admin_user_update_api, name='admin_user_update_api'),
    path('api/admin/user/delete/', views.admin_user_delete_api, name='admin_user_delete_api'),
    path('api/admin/order/create/', views.admin_order_create_api, name='admin_order_create_api'),
    path('api/admin/order/update/', views.admin_order_update_api, name='admin_order_update_api'),
    path('api/admin/order/delete/', views.admin_order_delete_api, name='admin_order_delete_api'),
    path('api/admin/inquiry/reply/', views.admin_inquiry_reply_api, name='admin_inquiry_reply_api'),
    path('api/admin/inquiry/delete/', views.admin_inquiry_delete_api, name='admin_inquiry_delete_api'),
    path('api/admin/inquiry/status/', views.admin_inquiry_status_api, name='admin_inquiry_status_api'),

    # Master Custom Admin Coupon CRUD APIs
    path('api/admin/coupon/create/', views.admin_coupon_create_api, name='admin_coupon_create_api'),
    path('api/admin/coupon/update/', views.admin_coupon_update_api, name='admin_coupon_update_api'),
    path('api/admin/coupon/delete/', views.admin_coupon_delete_api, name='admin_coupon_delete_api'),

    # Master Custom Admin Review Moderation APIs
    path('api/admin/review/delete/', views.admin_review_delete_api, name='admin_review_delete_api'),
    path('api/admin/review/toggle-verified/', views.admin_review_toggle_verified_api, name='admin_review_toggle_verified_api'),

    # Master Custom Admin Return & Refund Management APIs
    path('api/admin/returns/action/', views.admin_return_action_api, name='admin_return_action_api'),

    # Master Custom Admin Vendor Payouts & Settlements APIs
    path('api/admin/payouts/action/', views.admin_payout_action_api, name='admin_payout_action_api'),
    path('api/admin/payouts/delete/', views.admin_payout_delete_api, name='admin_payout_delete_api'),

    # Master Custom Admin Boutique SaaS & Verification APIs (Step 5)
    path('api/admin/shop/toggle-verify/', views.admin_shop_toggle_verify_api, name='admin_shop_toggle_verify_api'),
    path('api/admin/shop/update-saas/', views.admin_shop_update_saas_api, name='admin_shop_update_saas_api'),

    # Master Custom Admin Catalog Inline Restock API (Step 6)
    path('api/admin/shoe/quick-restock/', views.admin_shoe_quick_restock_api, name='admin_shoe_quick_restock_api'),

    # Master Custom Admin 1-Click CSV Export APIs (Step 7)
    path('api/admin/export/orders/', views.admin_export_orders_csv, name='admin_export_orders_csv'),
    path('api/admin/export/customers/', views.admin_export_customers_csv, name='admin_export_customers_csv'),
    path('api/admin/export/catalog/', views.admin_export_catalog_csv, name='admin_export_catalog_csv'),
]
