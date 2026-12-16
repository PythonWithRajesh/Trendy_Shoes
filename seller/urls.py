from django.urls import path
from django.views.generic import RedirectView
from . import views

urlpatterns = [
    path('', views.home, name='home'),
    path('index.html', RedirectView.as_view(pattern_name='home', permanent=True), name='index'),
    path('how-it-works/', views.how_it_works, name='how_it_works'),
    path('how-it-works.html', views.how_it_works, name='how_it_works_html'),
    path('features/', views.features, name='features'),
    path('features.html', views.features, name='features_html'),
    path('pricing/', views.pricing, name='pricing'),
    path('pricing.html', views.pricing, name='pricing_html'),
    path('contact/', views.contact_view, name='contact'),
    path('contact.html', views.contact_view, name='contact_html'),
    path('about/', views.about_view, name='about'),
    path('about.html', views.about_view, name='about_html'),
    path('about-us/', views.about_view, name='about_us'),
    path('about-us.html', views.about_view, name='about_us_html'),
    path('resources/', views.resources, name='resources'),
    path('resources.html', views.resources, name='resources_html'),
    path('terms/', views.terms_view, name='terms'),
    path('privacy-policy/', views.privacy_policy_view, name='privacy_policy'),

    # Seller Portal & Inventory
    path('seller-dashboard/', views.seller_dashboard_view, name='seller_dashboard'),
    path('seller-dashboard.html', views.seller_dashboard_view, name='seller_dashboard_html'),
    path('seller-products/', views.seller_products_view, name='seller_products'),
    path('seller-products.html', views.seller_products_view, name='seller_products_html'),
    path('seller-products/delete/<int:shoe_id>/', views.delete_shoe_view, name='delete_shoe'),
    path('seller-products/toggle/<int:shoe_id>/', views.toggle_shoe_view, name='toggle_shoe'),
    path('seller-products/update-stock/<int:shoe_id>/', views.update_stock_view, name='update_stock'),
    path('seller-products/update/<int:shoe_id>/', views.update_shoe_view, name='update_shoe'),
    path('seller-products/batch/', views.batch_shoe_action_view, name='batch_shoe_action'),
    path('seller-products/export-csv/', views.export_inventory_csv_view, name='export_inventory_csv'),
    path('add-shoe/', views.add_shoe_view, name='add_shoe'),
    path('add-shoe.html', views.add_shoe_view, name='add_shoe_html'),
    path('edit-shoe/<int:shoe_id>/', views.edit_shoe_view, name='edit_shoe'),
    path('seller/update-shop/', views.update_shop_profile_view, name='update_shop_profile'),
    path('orders/update-status/<str:order_id>/', views.update_order_status_view, name='update_order_status'),
    path('inquiries/reply/<str:inquiry_id>/', views.reply_inquiry_view, name='reply_inquiry'),
    path('inquiries/edit/<str:inquiry_id>/', views.edit_inquiry_view, name='edit_inquiry'),
    path('inquiries/delete/<str:inquiry_id>/', views.delete_inquiry_view, name='delete_inquiry'),

    # Dedicated Seller Order Fulfillment & Courier Dispatch Hub
    path('seller-orders/', views.seller_orders_view, name='seller_orders'),
    path('seller-orders.html', views.seller_orders_view, name='seller_orders_html'),
    path('seller-orders/<str:order_id>/shipping-label/', views.seller_shipping_label_view, name='seller_shipping_label'),
    path('api/seller/orders/fulfill/', views.seller_fulfill_order_api, name='seller_fulfill_order_api'),

    # Dedicated Seller Price Inquiries Hub
    path('seller-inquiries/', views.seller_inquiries_view, name='seller_inquiries'),
    path('seller-inquiries.html', views.seller_inquiries_view, name='seller_inquiries_html'),

    # Dedicated Seller Payouts & Financial Ledger Hub
    path('seller-payouts/', views.seller_payouts_view, name='seller_payouts'),
    path('seller-payouts.html', views.seller_payouts_view, name='seller_payouts_html'),

    # Dedicated Seller SaaS Subscription & Plan Hub
    path('seller-plan/', views.seller_plan_view, name='seller_plan'),
    path('seller-plan.html', views.seller_plan_view, name='seller_plan_html'),

    # Dedicated Seller Boutique & Profile Settings Hub
    path('seller-settings/', views.seller_settings_view, name='seller_settings'),
    path('seller-settings.html', views.seller_settings_view, name='seller_settings_html'),

    # Seller Inquiries Desk & Flash Sale APIs
    path('api/seller/inquiries/action/', views.seller_inquiry_action_api, name='seller_inquiry_action_api'),
    path('api/seller/shoes/apply-discount/', views.seller_apply_discount_api, name='seller_apply_discount_api'),
]
