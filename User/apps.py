from django.apps import AppConfig


def _configure_sqlite_pragmas(sender, connection, **kwargs):
    """Enable SQLite WAL mode and busy timeout for safe concurrent multi-user traffic."""
    if connection.vendor == 'sqlite':
        with connection.cursor() as cursor:
            cursor.execute('PRAGMA journal_mode=WAL;')
            cursor.execute('PRAGMA synchronous=NORMAL;')
            cursor.execute('PRAGMA busy_timeout=30000;')
            cursor.execute('PRAGMA temp_store=MEMORY;')
            cursor.execute('PRAGMA cache_size=-32000;')
            cursor.execute('PRAGMA foreign_keys=ON;')


class UserConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'User'

    def ready(self):
        from django.db.backends.signals import connection_created
        connection_created.connect(_configure_sqlite_pragmas, dispatch_uid='listedshoes_sqlite_wal')
