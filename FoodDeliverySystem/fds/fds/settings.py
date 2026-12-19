import os
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

from dotenv import load_dotenv

# Build paths inside the project like this: BASE_DIR / 'subdir'.
BASE_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BASE_DIR.parent

load_dotenv(PROJECT_ROOT / '.env')
load_dotenv(BASE_DIR / '.env')

SECRET_KEY = os.getenv(
    'SECRET_KEY',
    'django-insecure-unl@rlw-_!_((kk=pi-pq=mo2%rjar=72i3!lm$(p&gvn!0=ts',
)

DEBUG = os.getenv('DEBUG', 'True').strip().lower() in ('1', 'true', 'yes', 'on')

raw_hosts = os.getenv(
    'ALLOWED_HOSTS',
    '127.0.0.1,localhost,testserver,anormalserver.tail47d926.ts.net,.onrender.com,.railway.app,fooddeliverysystem-227c.onrender.com',
)
render_host = os.getenv('RENDER_EXTERNAL_HOSTNAME', '').strip()
ALLOWED_HOSTS = list(
    dict.fromkeys(
        [h.strip() for h in raw_hosts.split(',') if h.strip()]
        + ([render_host] if render_host else [])
        + ['127.0.0.1', 'localhost', 'testserver']
    )
)

CSRF_TRUSTED_ORIGINS = list(
    dict.fromkeys(
        [
            origin.strip()
            for origin in os.getenv(
                'CSRF_TRUSTED_ORIGINS',
                'http://127.0.0.1:8000,http://localhost:8000,https://*.onrender.com,https://fooddeliverysystem-227c.onrender.com,https://*.railway.app,https://anormalserver.tail47d926.ts.net',
            ).split(',')
            if origin.strip()
        ]
        + ([f'https://{render_host}'] if render_host else [])
    )
)

SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')

STATIC_ROOT = BASE_DIR / 'staticfiles'

INSTALLED_APPS = [
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'fds.app',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'fds.app.auth_utils.DatabaseUserMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

# Cryptographically signed cookie sessions keep Supabase's public schema free of framework tables
SESSION_ENGINE = 'django.contrib.sessions.backends.signed_cookies'
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_AGE = 60 * 60 * 24 * 7  # 7 days

ROOT_URLCONF = 'fds.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.messages.context_processors.messages',
                'fds.app.auth_utils.current_user_context',
            ],
        },
    },
]

WSGI_APPLICATION = 'fds.wsgi.application'


def _parse_database_url(db_url: str) -> dict:
    parsed = urlparse(db_url)
    query = parse_qs(parsed.query)
    options = {}
    if 'sslmode' in query:
        options['sslmode'] = query['sslmode'][0]
    elif parsed.hostname and parsed.hostname not in ('localhost', '127.0.0.1'):
        options['sslmode'] = 'require'

    return {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': unquote(parsed.path.lstrip('/')) or 'postgres',
        'USER': unquote(parsed.username or ''),
        'PASSWORD': unquote(parsed.password or ''),
        'HOST': parsed.hostname or 'localhost',
        'PORT': str(parsed.port or 5432),
        'CONN_MAX_AGE': 60,
        'CONN_HEALTH_CHECKS': True,
        'OPTIONS': options,
    }


DATABASE_URL = os.getenv('DATABASE_URL', '').strip()
if DATABASE_URL:
    DATABASES = {'default': _parse_database_url(DATABASE_URL)}
else:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': BASE_DIR / 'db.sqlite3',
        }
    }

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

STATIC_URL = '/static/'
STORAGES = {
    'default': {
        'BACKEND': 'django.core.files.storage.FileSystemStorage',
    },
    'staticfiles': {
        'BACKEND': 'django.contrib.staticfiles.storage.StaticFilesStorage'
        if DEBUG
        else 'whitenoise.storage.CompressedStaticFilesStorage',
    },
}

LOGIN_URL = 'login'
LOGIN_REDIRECT_URL = 'home'

LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'handlers': {'console': {'class': 'logging.StreamHandler'}},
    'loggers': {'django.request': {'handlers': ['console'], 'level': 'ERROR'}},
}
