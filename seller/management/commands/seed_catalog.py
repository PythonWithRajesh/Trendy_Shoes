import os
import json
from decimal import Decimal
from django.core.management.base import BaseCommand
from django.conf import settings
from django.utils.text import slugify
from User.models import User
from seller.models import Shoe, Brand, Category, Shop


class Command(BaseCommand):
    help = 'Seeds catalog shoes from seller/fixtures/catalog_products.json into database'

    def handle(self, *args, **options):
        # Locate fixtures file
        candidate_paths = [
            os.path.join(settings.BASE_DIR, 'seller', 'fixtures', 'catalog_products.json'),
            os.path.join(settings.BASE_DIR, 'fixtures', 'catalog_products.json'),
            os.path.join(settings.BASE_DIR, 'catalog_products.json'),
        ]
        json_file = None
        for p in candidate_paths:
            if os.path.exists(p):
                json_file = p
                break

        if not json_file:
            self.stderr.write(self.style.ERROR('catalog_products.json fixture not found!'))
            return

        with open(json_file, 'r', encoding='utf-8') as f:
            catalog_data = json.load(f)

        self.stdout.write(f'Loading {len(catalog_data)} items from {os.path.relpath(json_file, settings.BASE_DIR)}...')

        # Get or create default seller user & boutique
        default_seller = User.objects.filter(role='seller').first()
        if not default_seller:
            default_seller = User.objects.filter(role='admin').first() or User.objects.first()

        default_shop = None
        if default_seller:
            default_shop = Shop.objects.filter(owner=default_seller).first()
            if not default_shop:
                try:
                    default_shop = Shop.objects.create(
                        owner=default_seller,
                        name=f"{default_seller.name}'s Vault",
                        slug=slugify(f"{default_seller.name}-vault") or "seller-vault",
                        location="Mumbai, India",
                        is_verified=True,
                    )
                except Exception:
                    default_shop = None

        created_count = 0
        updated_count = 0

        for item in catalog_data:
            name = item.get('name', '').strip()
            brand_name = item.get('brand', 'Nike').strip()
            category_name = item.get('category', 'Sneakers').strip()
            sku = item.get('sku', '').strip()
            selling_price = item.get('sellingPrice') or item.get('price') or 9999
            retail_price = item.get('retailPrice') or selling_price
            stock = item.get('stock', 5)

            # Sizes list to comma-separated string
            sizes_val = item.get('sizes')
            if isinstance(sizes_val, list):
                sizes_str = ', '.join([f"UK {s}" for s in sizes_val])
            else:
                sizes_str = str(sizes_val or 'UK 7, UK 8, UK 9, UK 10')

            # Images
            images = item.get('images', [])
            primary_img = images[0] if (isinstance(images, list) and len(images) > 0) else (item.get('image') or '')

            # Resolve Brand and Category models safely by slug or name
            b_slug = slugify(brand_name) or 'brand'
            brand_obj = Brand.objects.filter(slug=b_slug).first() or Brand.objects.filter(name__iexact=brand_name).first()
            if not brand_obj:
                try:
                    brand_obj = Brand.objects.create(name=brand_name, slug=b_slug)
                except Exception:
                    brand_obj = Brand.objects.filter(slug=b_slug).first()

            c_slug = slugify(category_name) or 'category'
            cat_obj = Category.objects.filter(slug=c_slug).first() or Category.objects.filter(name__iexact=category_name).first()
            if not cat_obj:
                try:
                    cat_obj = Category.objects.create(name=category_name, slug=c_slug)
                except Exception:
                    cat_obj = Category.objects.filter(slug=c_slug).first()

            # Match or create Shoe
            shoe_qs = Shoe.objects.filter(sku__iexact=sku) if sku else Shoe.objects.filter(name__iexact=name)
            shoe = shoe_qs.first()

            shoe_defaults = {
                'name': name,
                'brand': brand_name,
                'brand_ref': brand_obj,
                'category': category_name,
                'category_ref': cat_obj,
                'model': item.get('model', ''),
                'colorway': item.get('colorway', ''),
                'condition': item.get('condition', 'New'),
                'sizes': sizes_str,
                'stock': stock,
                'sku': sku,
                'price': Decimal(str(selling_price)),
                'retail_price': Decimal(str(retail_price)),
                'image_url': primary_img,
                'description': item.get('description', ''),
                'is_published': True,
            }

            if not shoe:
                shoe_defaults['seller'] = default_seller
                shoe_defaults['shop'] = default_shop
                Shoe.objects.create(**shoe_defaults)
                created_count += 1
            else:
                for k, v in shoe_defaults.items():
                    setattr(shoe, k, v)
                shoe.save()
                updated_count += 1

        self.stdout.write(
            self.style.SUCCESS(
                f'Successfully processed catalog! Created: {created_count}, Updated: {updated_count}. Total in DB: {Shoe.objects.count()}'
            )
        )
