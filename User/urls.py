from django.urls import path
from . import views

urlpatterns = [
    # Login
    path('login/', views.login_view, name='login'),
    path('login.html', views.login_view, name='login_html'),

    # Register
    path('register/', views.register_view, name='register'),
    path('register.html', views.register_view, name='register_html'),

    # Logout
    path('logout/', views.logout_view, name='logout'),

    # Forgot Password
    path('forgot-password/', views.forgot_password_view, name='forgot_password'),
    path('forgot-password.html', views.forgot_password_view, name='forgot_password_html'),

    # Forgot Password URL under login/
    path('login/forgot-password.html', views.forgot_password_view, name='login_forgot_password'),

    # User Profile & Avatar API
    path('profile/', views.profile_view, name='profile'),
    path('profile.html', views.profile_view, name='profile_html'),
    path('api/user/avatar/', views.user_avatar_api, name='user_avatar_api'),

    # Buyer Dashboard
    path('dashboard/', views.dashboard_view, name='dashboard'),
    path('dashboard.html', views.dashboard_view, name='dashboard_html'),

    # Payments & Invoices
    path('payments/', views.payments_view, name='payments'),
    path('payments.html', views.payments_view, name='payments_html'),
]