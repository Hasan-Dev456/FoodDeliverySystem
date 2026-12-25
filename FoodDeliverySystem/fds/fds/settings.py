import os
from pathlib import Path
from urllib.parse import urlparse
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv()

SECRET_KEY = "campusbites-cmpe344-dev-secret-key-2026-change-in-prod"
DEBUG = False

ALLOWED_HOSTS = ['127.0.0.1', 'localhost', 'fooddeliverysystem-227c.onrender.com']
CSRF_TRUSTED_ORIGINS = [
    'http://127.0.0.1:8000',
    'http://localhost:8000',
    'https://fooddeliverysystem-227c.onrender.com',
]
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')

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

# Signed-cookie sessions keep framework tables out of Supabase's public schema
SESSION_ENGINE = 'django.contrib.sessions.backends.signed_cookies'
SESSION_COOKIE_AGE = 60 * 60 * 24 * 7

ROOT_URLCONF = 'fds.urls'
WSGI_APPLICATION = 'fds.wsgi.application'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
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

_db = urlparse("postgresql://postgres.wnofvbwkervtlchquroy:dbms_p_002026@aws-0-ap-southeast-2.pooler.supabase.com:5432/postgres?sslmode=require")
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': _db.path[1:],
        'USER': _db.username,
        'PASSWORD': _db.password,
        'HOST': _db.hostname,
        'PORT': _db.port,
        'OPTIONS': {'sslmode': 'require'},
    }
}

STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
STORAGES = {
    'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
    'staticfiles': {'BACKEND': 'whitenoise.storage.CompressedStaticFilesStorage'},
}

LOGIN_URL = 'login'
LOGIN_REDIRECT_URL = 'home'