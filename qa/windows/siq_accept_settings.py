import os

from config.settings.test import *  # noqa: F403

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.mysql",
        "HOST": "127.0.0.1",
        "PORT": int(os.environ["SIQ_TEST_PORT"]),
        "USER": "root",
        "PASSWORD": os.environ["SIQ_TEST_PASSWORD"],
        "NAME": "siq_accept",
        "OPTIONS": {"charset": "utf8mb4"},
    }
}
if os.environ.get("SIQ_ACCEPT_REDIS_CACHE") == "1":
    from config.settings.base import CACHES as DEV_CACHES

    CACHES = {
        "default": {
            **DEV_CACHES["default"],
            "KEY_PREFIX": "siq-accept-" + os.environ["SIQ_TEST_PORT"],
        }
    }

CORS_ALLOWED_ORIGINS = [os.environ["SIQ_BROWSER_URL"]]
CHANNEL_LAYERS = {
    "default": {
        "BACKEND": "channels_redis.core.RedisChannelLayer",
        "CONFIG": {
            "hosts": [os.environ.get("REDIS_URL", "redis://127.0.0.1:6379/0")],
            "prefix": "mall:accept:channel:" + os.environ["SIQ_TEST_PORT"],
        },
    }
}

DEBUG = True
MEDIA_ROOT = os.environ["SIQ_TEST_MEDIA_ROOT"]
