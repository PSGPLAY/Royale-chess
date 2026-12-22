
"""
Django settings for Royal Chess project.
"""

from pathlib import Path
import os
import warnings
from urllib.parse import urlsplit

from dotenv import load_dotenv
import dj_database_url
from django.core.exceptions import ImproperlyConfigured

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent


# ============================================================
# ENVIRONMENT
# ============================================================

_on_render = bool(os.getenv("RENDER"))

DEBUG = os.getenv(
    "DJANGO_DEBUG",
    str(not _on_render)
).lower() in ("1", "true", "yes")

if _on_render and DEBUG:
    raise ImproperlyConfigured(
        "Disable DJANGO_DEBUG on Render."
    )


# ============================================================
# SECRET KEY
# ============================================================

_INSECURE_DEV_KEY = "django-insecure-royal-chess-dev-only-key"

SECRET_KEY = os.getenv(
    "DJANGO_SECRET_KEY",
    _INSECURE_DEV_KEY
)

if not DEBUG and (
    not SECRET_KEY or SECRET_KEY == _INSECURE_DEV_KEY
):
    if _on_render:
        raise ImproperlyConfigured(
            "Set a strong DJANGO_SECRET_KEY on Render."
        )

    warnings.warn(
        "DJANGO_SECRET_KEY is not set while DEBUG is False.",
        RuntimeWarning,
    )


# ============================================================
# SECURITY
# ============================================================

SESSION_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_SECURE = not DEBUG

SECURE_PROXY_SSL_HEADER = (
    "HTTP_X_FORWARDED_PROTO",
    "https"
)

SECURE_SSL_REDIRECT = os.getenv(
    "DJANGO_SECURE_SSL_REDIRECT",
    str(not DEBUG)
).lower() in ("1", "true", "yes")

SECURE_HSTS_SECONDS = int(
    os.getenv(
        "DJANGO_HSTS_SECONDS",
        "0" if DEBUG else "31536000"
    )
)


# ============================================================
# ALLOWED HOSTS
# ============================================================

ALLOWED_HOSTS = [
    "royale-chess.onrender.com",
    "localhost",
    "127.0.0.1",
]

ALLOWED_HOSTS += [
    host.strip()
    for host in os.getenv(
        "DJANGO_ALLOWED_HOSTS", ""
    ).split(",")
    if host.strip()
]

if os.getenv("RENDER_EXTERNAL_HOSTNAME"):
    ALLOWED_HOSTS.append(
        os.environ["RENDER_EXTERNAL_HOSTNAME"]
    )


# ============================================================
# APPLICATIONS
# ============================================================

INSTALLED_APPS = [
    # ASGI / Channels
    "daphne",

    # Django apps
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",

    # Third-party apps
    "rest_framework",
    "rest_framework.authtoken",
    "corsheaders",
    "channels",

    # Royal Chess apps
    "accounts.apps.AccountsConfig",
    "gameplay.apps.GameplayConfig",
]


# ============================================================
# MIDDLEWARE
# ============================================================

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]


# ============================================================
# URLS AND TEMPLATES
# ============================================================

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"


# ============================================================
# DATABASE
# ============================================================

_database_url = os.environ.get("DATABASE_URL")

if _on_render and not _database_url:
    raise ImproperlyConfigured(
        "Set DATABASE_URL to a persistent PostgreSQL database on Render."
    )

if _on_render and urlsplit(_database_url).scheme not in (
    "postgres",
    "postgresql"
):
    raise ImproperlyConfigured(
        "DATABASE_URL must use PostgreSQL on Render."
    )

# Avoid accidentally connecting local development to production DB.
_use_remote_database = os.getenv(
    "USE_REMOTE_DATABASE", ""
).lower() in ("1", "true", "yes")

if _database_url and not _on_render and not _use_remote_database:
    _database_host = (
        urlsplit(_database_url).hostname or ""
    ).lower()

    if _database_host.endswith((".render.com", ".neon.tech")):
        _database_url = None

if _database_url:
    _database_host = (
        urlsplit(_database_url).hostname or ""
    ).lower()

    _is_neon = _database_host.endswith(".neon.tech")

    _require_ssl = (
        os.getenv(
            "DATABASE_SSL_REQUIRE", ""
        ).lower() in ("1", "true", "yes")
        or _is_neon
        or (
            ".render.com" in _database_url
            and not os.getenv("RENDER")
        )
    )

    DATABASES = {
        "default": dj_database_url.parse(
            _database_url,
            conn_max_age=600,
            conn_health_checks=True,
            ssl_require=_require_ssl,
        )
    }

    if _is_neon and "-pooler." in _database_host:
        DATABASES["default"][
            "DISABLE_SERVER_SIDE_CURSORS"
        ] = True

else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }


# ============================================================
# STATIC FILES
# ============================================================

STATIC_URL = "/static/"

STATIC_ROOT = BASE_DIR / "staticfiles"

STORAGES = {
    "default": {
        "BACKEND": "django.core.files.storage.FileSystemStorage",
    },
    "staticfiles": {
        "BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage",
    },
}


# ============================================================
# DJANGO CHANNELS / WEBSOCKETS
# ============================================================

CHANNEL_LAYERS = {
    "default": {
        "BACKEND": "channels.layers.InMemoryChannelLayer",
    }
}


# ============================================================
# PASSWORD VALIDATION
# ============================================================

AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.CommonPasswordValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.NumericPasswordValidator",
    },
]


# ============================================================
# INTERNATIONALIZATION
# ============================================================

LANGUAGE_CODE = "en-us"

TIME_ZONE = "UTC"

USE_I18N = True

USE_TZ = True

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"


# ============================================================
# DJANGO REST FRAMEWORK
# ============================================================

REST_FRAMEWORK = {
    "DEFAULT_THROTTLE_RATES": {
        "login": "30/min",
        "register": "20/hour",
        "matchmaking": "60/min",
    },

    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework.authentication.TokenAuthentication",
        "rest_framework.authentication.SessionAuthentication",
    ],

    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.AllowAny",
    ],
}


# ============================================================
# CORS CONFIGURATION
# ============================================================

# Explicitly allow local development and production frontend.

CORS_ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://royale-chess.vercel.app",
    # Origins used by the bundled Capacitor WebView.
    "https://localhost",
    "capacitor://localhost",
]

# Additional origins can be supplied through CORS_EXTRA_ORIGINS.

CORS_ALLOWED_ORIGINS += [
    origin.strip().rstrip("/")
    for origin in os.getenv(
        "CORS_EXTRA_ORIGINS", ""
    ).split(",")
    if origin.strip()
]

# Token authentication does not require cross-origin cookies.
CORS_ALLOW_CREDENTIALS = False

# Do not enable all origins in production.
CORS_ALLOW_ALL_ORIGINS = (
    DEBUG
    and os.getenv(
        "CORS_ALLOW_ALL_ORIGINS", "false"
    ).lower() in ("1", "true", "yes")
)


# ============================================================
# CSRF CONFIGURATION
# ============================================================

CSRF_TRUSTED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://royale-chess.vercel.app",
]

CSRF_TRUSTED_ORIGINS += [
    origin.strip().rstrip("/")
    for origin in os.getenv(
        "CSRF_EXTRA_ORIGINS", ""
    ).split(",")
    if origin.strip()
]
