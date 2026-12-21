import json
from django.core.management.base import BaseCommand
from django.utils.text import slugify
from django.contrib.auth.hashers import make_password
from User.models import User
from seller.models import Brand, Category, Shop, Shoe, ShoeVariant, ShoeImage


class Command(BaseCommand):
    help = 'Import all 48 shoes, 18 shops, and 52 brands from data.js into the real database'

    def handle(self, *args, **kwargs):
        self.stdout.write("Reading scratch_data.json...")
        try:
            with open('scratch_data.json', 'r', encoding='utf-8') as f:
                data = json.load(f)
        except Exception as e:
            self.stderr.write(f"Error opening scratch_data.json: {e}")
            return

        demo_brands = data.get('DEMO_BRANDS', [])
        demo_shops = data.get('DEMO_SHOPS', [])
        demo_products = data.get('DEMO_PRODUCTS', [])

        # ----------------------------------------------------
        # 1. IMPORT BRANDS
        # ----------------------------------------------------
        self.stdout.write(f"\n1. Importing {len(demo_brands)} Brands...")
        brand_map = {}
        for b in demo_brands:
            bname = b.get('name', '').strip()
            if not bname:
                continue
            bslug = b.get('slug') or slugify(bname)

            brand = Brand.objects.filter(name__iexact=bname).first()
            if not brand:
                brand = Brand.objects.filter(slug=bslug).first()

            if not brand:
                brand = Brand.objects.create(
                    name=bname,
                    slug=bslug,
                    description=b.get('description', f"Official {bname} footwear collection on ListedShoes."),
                    website=b.get('website', ''),
                    logo_url=b.get('image') or b.get('logo', ''),
                    is_active=True
                )
            else:
                if not brand.logo_url and (b.get('image') or b.get('logo')):
                    brand.logo_url = b.get('image') or b.get('logo')
                    brand.save()

            brand_map[bname.lower()] = brand
            brand_map[bslug.lower()] = brand

        self.stdout.write(f"Total brands in DB: {Brand.objects.count()}")

        # ----------------------------------------------------
        # 2. IMPORT SHOPS & VENDORS
        # ----------------------------------------------------
        self.stdout.write(f"\n2. Importing {len(demo_shops)} Shops & Seller Accounts...")
        shop_map = {}
        for s in demo_shops:
            sname = s.get('name', '').strip()
            if not sname:
                continue
            sslug = s.get('slug') or slugify(sname)

            # Ensure owner User exists
            owner_name = s.get('owner') or sname
            owner_email = f"{sslug.replace('-', '_')}@boutique.listedshoes.com"
            seller_user = User.objects.filter(email=owner_email).first()
            if not seller_user:
                seller_user = User.objects.create(
                    email=owner_email,
                    name=owner_name,
                    phone=f"+91 {9800000000 + len(shop_map)}",
                    address=s.get('location', 'Mumbai, India'),
                    password=make_password('SellerPass2026!'),
                    role='seller'
                )

            rating_val = float(s.get('rating', 4.9))

            shop = Shop.objects.filter(owner=seller_user).first()
            if not shop:
                shop = Shop.objects.filter(slug=sslug).first()
            if not shop:
                shop = Shop.objects.filter(name__iexact=sname).first()

            if not shop:
                shop = Shop.objects.create(
                    owner=seller_user,
                    name=sname,
                    slug=sslug,
                    description=s.get('bio', f"{sname} is a verified footwear boutique specializing in authentic kicks."),
                    location=s.get('location', 'India'),
                    logo_url=s.get('avatar', ''),
                    is_verified=s.get('verified', True),
                    status='Active',
                    rating=rating_val
                )
            else:
                if not shop.logo_url and s.get('avatar'):
                    shop.logo_url = s.get('avatar')
                    shop.save()

            shop_map[sname.lower()] = shop
            shop_map[sslug.lower()] = shop
            if s.get('id'):
                shop_map[str(s.get('id')).lower()] = shop

        self.stdout.write(f"Total shops in DB: {Shop.objects.count()}")

        # Default fallback seller & shop
        default_seller = User.objects.filter(role__in=['seller', 'admin']).first()
        default_shop = Shop.objects.first()

        # ----------------------------------------------------
        # 3. IMPORT CATEGORIES
        # ----------------------------------------------------
        self.stdout.write(f"\n3. Ensuring Categories...")
        cat_map = {}
        for c in Category.objects.all():
            cat_map[c.name.lower()] = c
            cat_map[c.slug.lower()] = c

        # ----------------------------------------------------
        # 4. IMPORT SHOES & VARIANTS
        # ----------------------------------------------------
        self.stdout.write(f"\n4. Importing {len(demo_products)} Footwear Products & Variants...")
        imported_shoes = 0
        imported_variants = 0

        for p in demo_products:
            pname = p.get('name', '').strip()
            pbrand_str = p.get('brand', 'Tready Shoes').strip()
            if not pname:
                continue

            psku = p.get('sku', '') or f"LS-{slugify(pname)[:20]}"

            # Resolve Brand
            brand_obj = brand_map.get(pbrand_str.lower())
            if not brand_obj:
                bslug = slugify(pbrand_str)
                brand_obj = Brand.objects.filter(name__iexact=pbrand_str).first()
                if not brand_obj:
                    brand_obj = Brand.objects.filter(slug=bslug).first()
                if not brand_obj:
                    brand_obj = Brand.objects.create(name=pbrand_str, slug=bslug, is_active=True)
                brand_map[pbrand_str.lower()] = brand_obj

            # Resolve Category
            cat_name = p.get('category', 'Sneakers').strip()
            cat_obj = cat_map.get(cat_name.lower())
            if not cat_obj:
                cslug = slugify(cat_name)
                cat_obj = Category.objects.filter(name__iexact=cat_name).first()
                if not cat_obj:
                    cat_obj = Category.objects.filter(slug=cslug).first()
                if not cat_obj:
                    cat_obj = Category.objects.create(name=cat_name, slug=cslug, is_active=True)
                cat_map[cat_name.lower()] = cat_obj

            # Resolve Shop & Seller
            seller_info = p.get('seller', {})
            shop_obj = None
            if isinstance(seller_info, dict):
                shop_id_key = str(seller_info.get('id', '')).lower()
                shop_name_key = str(seller_info.get('name', '')).lower()
                shop_obj = shop_map.get(shop_id_key) or shop_map.get(shop_name_key)

            if not shop_obj:
                shop_obj = default_shop
            shoe_seller = shop_obj.owner if shop_obj else default_seller

            # Pricing and Stock
            price_val = float(p.get('sellingPrice', p.get('price', 0)))
            retail_val = float(p.get('retailPrice', price_val))
            stock_val = int(p.get('stock', 5))

            images_list = p.get('images', [])
            main_image_url = images_list[0] if images_list else p.get('image', '')

            # Check if shoe already exists by SKU or name
            shoe = Shoe.objects.filter(sku=psku).first()
            if not shoe:
                shoe = Shoe.objects.filter(name=pname, brand=pbrand_str).first()

            if not shoe:
                shoe = Shoe.objects.create(
                    seller=shoe_seller,
                    shop=shop_obj,
                    brand_ref=brand_obj,
                    category_ref=cat_obj,
                    name=pname,
                    brand=pbrand_str,
                    model=p.get('model', pname),
                    colorway=p.get('colorway', ''),
                    category=cat_name,
                    condition=p.get('condition', 'New'),
                    sizes=', '.join([str(s) for s in p.get('sizes', [7, 8, 9, 10])]),
                    stock=stock_val,
                    sku=psku,
                    price=price_val,
                    retail_price=retail_val,
                    image_url=main_image_url,
                    description=p.get('description', ''),
                    is_published=True
                )
                imported_shoes += 1
            else:
                # Update links
                shoe.shop = shop_obj
                shoe.brand_ref = brand_obj
                shoe.category_ref = cat_obj
                shoe.price = price_val
                shoe.retail_price = retail_val
                if main_image_url and not shoe.image:
                    shoe.image_url = main_image_url
                shoe.save()

            # Additional Gallery Images
            if len(images_list) > 1:
                for idx, extra_img in enumerate(images_list[1:], start=1):
                    if not ShoeImage.objects.filter(shoe=shoe, image_url=extra_img).exists():
                        ShoeImage.objects.create(
                            shoe=shoe,
                            image_url=extra_img,
                            sort_order=idx
                        )

            # Create ShoeVariants
            sizes_avail = p.get('availableSizes') or p.get('sizes') or [7, 8, 9, 10]
            per_size_stock = max(1, stock_val // len(sizes_avail))

            for sz in sizes_avail:
                sz_str = f"UK {sz}" if not str(sz).startswith('UK') and not str(sz).startswith('US') else str(sz)
                sku_code = f"{psku}-{sz_str}".replace(' ', '')

                variant, v_created = ShoeVariant.objects.get_or_create(
                    shoe=shoe,
                    size=sz_str,
                    defaults={
                        'colour': shoe.colorway,
                        'sku': sku_code,
                        'price': price_val,
                        'stock': per_size_stock,
                        'is_active': True
                    }
                )
                if v_created:
                    imported_variants += 1

        self.stdout.write(self.style.SUCCESS(
            f"\nSUCCESS! Total in Database:\n"
            f"  • Brands: {Brand.objects.count()}\n"
            f"  • Categories: {Category.objects.count()}\n"
            f"  • Shops / Boutiques: {Shop.objects.count()}\n"
            f"  • Shoes: {Shoe.objects.count()} (Newly imported: {imported_shoes})\n"
            f"  • Shoe Variants: {ShoeVariant.objects.count()} (Newly imported: {imported_variants})\n"
            f"  • Gallery Images: {ShoeImage.objects.count()}"
        ))
