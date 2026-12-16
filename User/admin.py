from django.contrib import admin
from .models import User, UserAddress

# Register your models here.
@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'email', 'phone', 'role')
    list_filter = ('role',)
    search_fields = ('name', 'email', 'phone', 'address')
    ordering = ('-id',)


@admin.register(UserAddress)
class UserAddressAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'full_name', 'phone', 'city', 'state', 'pincode', 'address_type', 'is_default')
    list_filter = ('address_type', 'is_default', 'city', 'state')
    search_fields = ('full_name', 'phone', 'address_line', 'city', 'pincode', 'user__name', 'user__email')
    ordering = ('-is_default', '-created_at')