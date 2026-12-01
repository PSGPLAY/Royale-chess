import os
from django.contrib import admin
from django.urls import path, include

ADMIN_PATH = os.getenv('DJANGO_ADMIN_URL', 'royal-admin/').lstrip('/')

urlpatterns = [
    path(ADMIN_PATH, admin.site.urls),
    path('api/auth/', include('accounts.urls')),
    path('api/', include('gameplay.urls')),
]
