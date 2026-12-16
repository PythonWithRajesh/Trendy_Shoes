from django.apps import AppConfig


def _bump_catalog_cache_version(sender, **kwargs):
    """Invalidate versioned catalog caches whenever shoes, variants, images, reviews, shops, or brands change."""
    from django.core.cache import cache
    try:
        cache.incr('catalog_cache_ver')
    except ValueError:
        cache.set('catalog_cache_ver', 2, None)


class SellerConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'seller'

    def ready(self):
        from django.db.models.signals import post_save, post_delete
        from seller.models import Shoe, ShoeVariant, ShoeImage, Review, Shop, Brand, Category
        for model_cls in (Shoe, ShoeVariant, ShoeImage, Review, Shop, Brand, Category):
            post_save.connect(_bump_catalog_cache_version, sender=model_cls, dispatch_uid=f'inv_save_{model_cls.__name__}')
            post_delete.connect(_bump_catalog_cache_version, sender=model_cls, dispatch_uid=f'inv_del_{model_cls.__name__}')
