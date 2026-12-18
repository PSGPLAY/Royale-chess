"""
ASGI config for Royal Chess project.
Routes standard HTTP requests to Django, and WebSocket connections to Channels.
"""

import os
from django.core.asgi import get_asgi_application

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django_asgi_app = get_asgi_application()

from channels.routing import ProtocolTypeRouter, URLRouter
from channels.auth import AuthMiddlewareStack
from channels.security.websocket import OriginValidator
from django.conf import settings
import gameplay.routing

websocket_app = AuthMiddlewareStack(URLRouter(gameplay.routing.websocket_urlpatterns))
if not settings.DEBUG:
    websocket_app = OriginValidator(websocket_app, settings.CORS_ALLOWED_ORIGINS)

application = ProtocolTypeRouter({
    "http": django_asgi_app,
    "websocket": websocket_app,
})
