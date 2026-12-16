import json
from django.core.management.base import BaseCommand
from seller.models import SubscriptionPlan, Shop, Coupon

class Command(BaseCommand):
    help = 'Seeds initial SaaS subscription plans and backfills boutique subdomains'

    def handle(self, *args, **options):
        plans = [
            {
                'name': 'Starter Boutique',
                'code': 'starter',
                'tagline': 'Ideal for emerging curators and independent cobblers',
                'monthly_price': 0,
                'yearly_price': 0,
                'max_shoes': 10,
                'commission_rate': 8.0,
                'features_list': json.dumps([
                    "Up to 10 shoe listings",
                    "Standard ListedShoes shop page",
                    "Community support",
                    "8% marketplace commission"
                ]),
                'can_use_subdomain': True,
                'can_use_custom_domain': False,
                'has_analytics': False,
                'priority_support': False,
                'badge': 'Free Forever',
                'sort_order': 1,
            },
            {
                'name': 'Growth Pro',
                'code': 'pro',
                'tagline': 'Designed for established sneaker boutiques and retail studios',
                'monthly_price': 1499,
                'yearly_price': 14999,
                'max_shoes': 150,
                'commission_rate': 4.0,
                'features_list': json.dumps([
                    "Up to 150 shoe listings",
                    "Custom boutique subdomain",
                    "Boutique banner and branding",
                    "Full analytics and revenue insights",
                    "Priority 24/7 concierge support",
                    "4% reduced commission"
                ]),
                'can_use_subdomain': True,
                'can_use_custom_domain': True,
                'has_analytics': True,
                'priority_support': True,
                'badge': 'Most Popular',
                'sort_order': 2,
            },
            {
                'name': 'Enterprise Elite',
                'code': 'enterprise',
                'tagline': 'For multi-store sneaker empires and luxury brands',
                'monthly_price': 4999,
                'yearly_price': 49999,
                'max_shoes': 0,
                'commission_rate': 1.5,
                'features_list': json.dumps([
                    "Unlimited shoe inventory",
                    "Connect your own Custom Domain",
                    "Dedicated Account Concierge",
                    "Real-time automated bank payouts",
                    "1.5% lowest platform commission",
                    "Advanced stock API and webhooks"
                ]),
                'can_use_subdomain': True,
                'can_use_custom_domain': True,
                'has_analytics': True,
                'priority_support': True,
                'badge': 'Uncapped Growth',
                'sort_order': 3,
            }
        ]

        created_count = 0
        for p in plans:
            obj, created = SubscriptionPlan.objects.update_or_create(code=p['code'], defaults=p)
            if created:
                created_count += 1

        self.stdout.write(self.style.SUCCESS(f'Subscription plans ready. Total plans: {SubscriptionPlan.objects.count()}'))

        # Backfill subdomains
        updated_shops = 0
        for s in Shop.objects.all():
            if not s.subdomain:
                cand = (s.slug or f"shop-{s.id}").replace('_', '-').lower()[:60]
                s.subdomain = cand
                s.save(update_fields=['subdomain'])
                updated_shops += 1

        self.stdout.write(self.style.SUCCESS(f'Updated {updated_shops} shops with tenant subdomains.'))

        # Seed default promo coupons if missing
        default_coupons = [
            {
                'code': 'WELCOME10',
                'description': '10% Welcome Discount (up to ₹3,000)',
                'discount_percent': 10,
                'discount_flat': 0,
                'min_order_amount': 2000,
                'max_discount': 3000,
                'is_active': True,
            },
            {
                'code': 'SNEAKERHEAD',
                'description': '₹1,000 Off Exclusive Deadstock Drop',
                'discount_percent': 0,
                'discount_flat': 1000,
                'min_order_amount': 5000,
                'max_discount': 1000,
                'is_active': True,
            },
            {
                'code': 'VIP20',
                'description': '20% VIP Vault Club Savings (up to ₹5,000)',
                'discount_percent': 20,
                'discount_flat': 0,
                'min_order_amount': 10000,
                'max_discount': 5000,
                'is_active': True,
            },
            {
                'code': 'FIRSTPAIR',
                'description': '₹500 Off Your First Sneaker Order',
                'discount_percent': 0,
                'discount_flat': 500,
                'min_order_amount': 1500,
                'max_discount': 500,
                'is_active': True,
            },
        ]
        for cp in default_coupons:
            Coupon.objects.get_or_create(code=cp['code'], defaults=cp)
        self.stdout.write(self.style.SUCCESS(f'Promo coupons ready. Total coupons: {Coupon.objects.count()}'))
