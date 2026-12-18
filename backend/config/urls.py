import os
from django.contrib import admin
from django.urls import path, include
from django.http import JsonResponse
from django.db import connection, DatabaseError


def health_check(request):
    try:
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
    except DatabaseError:
        return JsonResponse({'status': 'unavailable'}, status=503)
    return JsonResponse({'status': 'ok'})

ADMIN_PATH = os.getenv('DJANGO_ADMIN_URL', 'royal-admin/').lstrip('/')

urlpatterns = [
    path('health/', health_check, name='health'),
    path(ADMIN_PATH, admin.site.urls),
    path('api/auth/', include('accounts.urls')),
    path('api/', include('gameplay.urls')),
]
