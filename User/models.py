from django.db import models


# Create your models here.
class User(models.Model):
    name = models.CharField(max_length=100)
    email = models.EmailField(unique=True)
    phone = models.CharField(max_length=15, unique=True, null=True, blank=True)
    address = models.TextField(blank=True, default='')
    password = models.CharField(max_length=128)
    role = models.CharField(max_length=20, default='buyer')  # 'buyer' or 'seller'
    profile = models.ImageField(default='', upload_to='profile/', blank=True)

    def __str__(self):
        return f"{self.name} ({self.role})"


class UserAddress(models.Model):
    ADDRESS_TYPE_CHOICES = (
        ('Home', 'Home'),
        ('Work', 'Work (Office)'),
        ('Other', 'Other'),
    )

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='saved_addresses')
    full_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=30)
    address_line = models.TextField()
    city = models.CharField(max_length=100, default='Ahmedabad')
    state = models.CharField(max_length=100, default='Gujarat')
    pincode = models.CharField(max_length=20, default='380015')
    address_type = models.CharField(max_length=30, choices=ADDRESS_TYPE_CHOICES, default='Home')
    is_default = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-is_default', '-created_at']
        verbose_name = 'User Address'
        verbose_name_plural = 'User Addresses'

    def save(self, *args, **kwargs):
        if self.is_default and self.user_id:
            UserAddress.objects.filter(user_id=self.user_id).exclude(pk=self.pk).update(is_default=False)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.full_name} ({self.address_type}) - {self.city}"

    def to_dict(self):
        return {
            'id': f"addr-{self.id}",
            'dbId': self.id,
            'fullName': self.full_name,
            'phone': self.phone,
            'addressLine': self.address_line,
            'city': self.city,
            'state': self.state,
            'pincode': self.pincode,
            'type': self.address_type,
            'isDefault': self.is_default,
        }