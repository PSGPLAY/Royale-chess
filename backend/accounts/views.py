import re
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.authtoken.models import Token
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.db.models import Q
from .models import PlayerProfile, FriendRequest, Theme, ThemeOwnership
from .serializers import (
    RegisterSerializer,
    PlayerProfileSerializer,
    LeaderboardSerializer,
    PlayerSearchSerializer,
    FriendRequestSerializer,
)

MAX_AVATAR_DATA_URL_LENGTH = 300_000
SAFE_LOCAL_AVATAR_RE = re.compile(r'^/[a-zA-Z0-9._-]+(?:/[a-zA-Z0-9._-]+)*$')
SAFE_PRESET_AVATAR_RE = re.compile(r'^[a-zA-Z0-9_-]{1,64}$')
SAFE_DATA_URL_RE = re.compile(r'^data:image/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$')
SAFE_HTTP_URL_RE = re.compile(r'^https?://[^\s<>"\']{1,500}$')


def is_valid_avatar(value: str) -> bool:
    if value == '':
        return True
    if len(value) > MAX_AVATAR_DATA_URL_LENGTH:
        return False
    return bool(
        SAFE_DATA_URL_RE.match(value)
        or SAFE_LOCAL_AVATAR_RE.match(value)
        or SAFE_PRESET_AVATAR_RE.match(value)
        or SAFE_HTTP_URL_RE.match(value)
    )


def get_or_create_profile(user):
    profile, _ = PlayerProfile.objects.get_or_create(
        user=user,
        defaults={'nickname': user.username},
    )
    return profile


def can_equip_theme(user, theme_id):
    return Theme.objects.filter(theme_id=theme_id, is_active=True).filter(
        Q(is_starter=True) | Q(ownerships__user=user)
    ).exists()


class ThemeCatalogView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        owned = set()
        if request.user.is_authenticated:
            owned = set(ThemeOwnership.objects.filter(user=request.user).values_list('theme_id', flat=True))
        return Response([
            {
                'theme_id': theme.theme_id, 'name': theme.name, 'rarity': theme.rarity,
                'is_starter': theme.is_starter, 'is_active': theme.is_active, 'price': theme.price,
                'owned': theme.is_starter or theme.theme_id in owned,
            }
            for theme in Theme.objects.filter(is_active=True).order_by('name')
        ])


class PurchaseThemeView(APIView):
    """Server-authoritative cosmetic theme purchase using persistent account coins."""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        from django.db import transaction

        theme_id = (request.data.get('theme_id') or '').strip()
        if not theme_id:
            return Response({'error': 'theme_id is required.'}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            theme = Theme.objects.filter(theme_id=theme_id, is_active=True).first()
            if not theme:
                return Response({'error': 'Theme not found.'}, status=status.HTTP_404_NOT_FOUND)

            profile = PlayerProfile.objects.select_for_update().get(user=request.user)
            if theme.is_starter or ThemeOwnership.objects.filter(user=request.user, theme=theme).exists():
                return Response({
                    'message': 'Theme already owned.',
                    'theme_id': theme.theme_id,
                    'owned': True,
                    'persistent_coins': profile.persistent_coins,
                })

            price = theme.price or 0
            if profile.persistent_coins < price:
                return Response(
                    {'error': f'Not enough coins. Need {price} coins.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            profile.persistent_coins -= price
            profile.save(update_fields=['persistent_coins'])
            ThemeOwnership.objects.create(user=request.user, theme=theme)

        return Response({
            'message': f'Purchased {theme.name}!',
            'theme_id': theme.theme_id,
            'owned': True,
            'persistent_coins': profile.persistent_coins,
        })


class RegisterView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'register'
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            token, _ = Token.objects.get_or_create(user=user)
            profile_serializer = PlayerProfileSerializer(get_or_create_profile(user))
            return Response({
                'token': token.key,
                'user': profile_serializer.data,
                'message': 'Account created successfully!'
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class LoginView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'login'
    permission_classes = [AllowAny]

    def post(self, request):
        if not hasattr(request.data, 'get'):
            return Response({'error': 'Expected a JSON object.'}, status=status.HTTP_400_BAD_REQUEST)
        identifier = str(request.data.get('username') or request.data.get('email') or '').strip()
        password = request.data.get('password')

        if not identifier or not password:
            return Response(
                {'error': 'Both username/email and password are required.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # 1. First attempt to authenticate directly with identifier as username
        user = authenticate(username=identifier, password=password)

        # 2. If not authenticated, check if identifier matches a registered email
        if not user:
            for candidate in User.objects.filter(email__iexact=identifier):
                user = authenticate(username=candidate.username, password=password)
                if user:
                    break

        if not user:
            return Response(
                {'error': 'Invalid credentials.'},
                status=status.HTTP_401_UNAUTHORIZED
            )

        token, _ = Token.objects.get_or_create(user=user)
        profile = get_or_create_profile(user)
        profile_serializer = PlayerProfileSerializer(profile)
        return Response({
            'token': token.key,
            'user': profile_serializer.data,
            'message': f'Welcome back, {profile.nickname or user.username}!'
        })


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        try:
            request.user.auth_token.delete()
        except Exception:
            pass
        return Response({'message': 'Logged out successfully.'})


class ProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        serializer = PlayerProfileSerializer(get_or_create_profile(request.user))
        return Response(serializer.data)

    def patch(self, request):
        if not hasattr(request.data, 'get'):
            return Response({'error': 'Expected a JSON object.'}, status=status.HTTP_400_BAD_REQUEST)
        profile = get_or_create_profile(request.user)
        nickname = request.data.get('nickname')
        avatar = request.data.get('avatar')
        equipped_theme_id = request.data.get('equipped_theme_id')

        if nickname is not None:
            cleaned_nickname = str(nickname).strip()
            if len(cleaned_nickname) > 50:
                return Response(
                    {'error': 'Nickname must be 50 characters or fewer.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            profile.nickname = cleaned_nickname
        if avatar is not None:
            cleaned_avatar = str(avatar).strip()
            if not is_valid_avatar(cleaned_avatar):
                return Response(
                    {'error': 'Invalid or oversized avatar image.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            profile.avatar = cleaned_avatar
        if equipped_theme_id is not None:
            theme_id = str(equipped_theme_id).strip()
            if not can_equip_theme(request.user, theme_id):
                return Response({'error': 'That theme is not available.'}, status=status.HTTP_400_BAD_REQUEST)
            profile.equipped_theme_id = theme_id

        profile.save()
        serializer = PlayerProfileSerializer(profile)
        return Response(serializer.data)

    def delete(self, request):
        user = request.user
        # Permanently delete the user account and cascaded profile, tokens, and friend requests
        user.delete()
        return Response({'message': 'Account deleted successfully.'}, status=status.HTTP_200_OK)


class PublicProfileView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, username):
        try:
            profile = PlayerProfile.objects.select_related('user').get(
                user__username__iexact=username,
                user__is_active=True
            )
        except PlayerProfile.DoesNotExist:
            return Response({'error': 'Player not found.'}, status=status.HTTP_404_NOT_FOUND)
        return Response(PlayerProfileSerializer(profile).data)


class LeaderboardView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        try:
            limit = int(request.query_params.get('limit', 20))
        except (TypeError, ValueError):
            return Response({'error': 'Limit must be an integer.'}, status=status.HTTP_400_BAD_REQUEST)
        limit = max(1, min(limit, 100))
        mode = request.query_params.get('mode', 'normal')
        if mode not in ('normal', 'royale'):
            return Response({'error': 'Invalid mode.'}, status=status.HTTP_400_BAD_REQUEST)
        field = 'royale_rating' if mode == 'royale' else 'normal_rating'
        top_players = PlayerProfile.objects.filter(user__is_active=True).order_by('-' + field, 'user_id')[:limit]
        serializer = LeaderboardSerializer(top_players, many=True)
        return Response(serializer.data)


class PlayerSearchView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        query = str(request.query_params.get('q', '')).strip()
        if not query:
            return Response([])

        profiles = PlayerProfile.objects.select_related('user').filter(
            user__is_active=True
        ).filter(
            Q(user__username__icontains=query) | Q(nickname__icontains=query)
        ).distinct()[:15]

        serializer = PlayerSearchSerializer(profiles, many=True)
        return Response(serializer.data)


class FriendListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user

        # 1. Accepted friend requests (active accounts only)
        accepted_reqs = FriendRequest.objects.filter(
            Q(sender=user) | Q(receiver=user),
            status='accepted',
            sender__is_active=True,
            receiver__is_active=True,
        ).select_related('sender__profile', 'receiver__profile')

        friend_profiles = []
        for req in accepted_reqs:
            friend_user = req.receiver if req.sender == user else req.sender
            friend_profiles.append(PlayerProfileSerializer(get_or_create_profile(friend_user)).data)

        # 2. Received pending requests
        received_reqs = FriendRequest.objects.filter(
            receiver=user,
            status='pending',
            sender__is_active=True,
        ).select_related('sender__profile')

        # 3. Sent pending requests
        sent_reqs = FriendRequest.objects.filter(
            sender=user,
            status='pending',
            receiver__is_active=True,
        ).select_related('receiver__profile')

        return Response({
            'friends': friend_profiles,
            'received_requests': FriendRequestSerializer(received_reqs, many=True).data,
            'sent_requests': FriendRequestSerializer(sent_reqs, many=True).data,
        })


class SendFriendRequestView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        target_username = str(request.data.get('username', '')).strip()
        if not target_username:
            return Response({'error': 'Target username is required.'}, status=status.HTTP_400_BAD_REQUEST)

        if target_username.lower() == request.user.username.lower():
            return Response({'error': 'You cannot send a friend request to yourself.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            target_user = User.objects.get(username__iexact=target_username, is_active=True)
        except User.DoesNotExist:
            return Response({'error': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)

        # Check existing request in either direction
        existing = FriendRequest.objects.filter(
            Q(sender=request.user, receiver=target_user) |
            Q(sender=target_user, receiver=request.user)
        ).first()

        if existing:
            if existing.status == 'accepted':
                return Response({'message': 'You are already allies with this commander.', 'status': 'friends'})
            if existing.sender == target_user and existing.status == 'pending':
                # Target already sent request to us -> automatically accept it!
                existing.status = 'accepted'
                existing.save()
                return Response({'message': 'Friend request accepted! You are now allies.', 'status': 'friends'})
            if existing.sender == request.user and existing.status == 'pending':
                return Response({'message': 'Friend request already pending.', 'status': 'pending_sent'})
            # If rejected previously, allow re-requesting
            existing.sender = request.user
            existing.receiver = target_user
            existing.status = 'pending'
            existing.save()
            return Response({'message': 'Friend request sent!', 'status': 'pending_sent'})

        new_req = FriendRequest.objects.create(
            sender=request.user,
            receiver=target_user,
            status='pending'
        )
        return Response({
            'message': 'Friend request sent successfully!',
            'status': 'pending_sent',
            'request': FriendRequestSerializer(new_req).data
        }, status=status.HTTP_201_CREATED)


class RespondFriendRequestView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, request_id):
        action = str(request.data.get('action', '')).strip().lower()
        if action not in ('accept', 'reject'):
            return Response({'error': 'Action must be "accept" or "reject".'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            req = FriendRequest.objects.get(id=request_id, receiver=request.user)
        except FriendRequest.DoesNotExist:
            return Response({'error': 'Friend request not found.'}, status=status.HTTP_404_NOT_FOUND)

        req.status = 'accepted' if action == 'accept' else 'rejected'
        req.save()

        return Response({
            'message': f'Friend request {req.status}.',
            'status': req.status
        })


class FriendshipStatusView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, username):
        if not request.user.is_authenticated:
            return Response({'status': 'none'})

        target_username = username.strip()
        if target_username.lower() == request.user.username.lower():
            return Response({'status': 'self'})

        try:
            target_user = User.objects.get(username__iexact=target_username, is_active=True)
        except User.DoesNotExist:
            return Response({'status': 'none'})

        existing = FriendRequest.objects.filter(
            Q(sender=request.user, receiver=target_user) |
            Q(sender=target_user, receiver=request.user)
        ).first()

        if not existing or existing.status == 'rejected':
            return Response({'status': 'none'})

        if existing.status == 'accepted':
            return Response({'status': 'friends', 'request_id': existing.id})

        if existing.sender == request.user:
            return Response({'status': 'pending_sent', 'request_id': existing.id})

        return Response({'status': 'pending_received', 'request_id': existing.id})

