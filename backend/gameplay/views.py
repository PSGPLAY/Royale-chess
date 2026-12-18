import random
import secrets
import zlib
from datetime import timedelta
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.throttling import ScopedRateThrottle
from django.shortcuts import get_object_or_404
from django.conf import settings
from django.db import connection, transaction
from django.db.models import Q
from django.utils import timezone
from channels.layers import get_channel_layer
from asgiref.sync import async_to_sync
from .models import Match, MatchMove
from .serializers import MatchSerializer, CreateMatchSerializer, MatchmakeSerializer
from .services.chess_rules import (
    execute_server_move,
    execute_server_deploy,
    execute_server_reroll,
    execute_server_resign,
    roll_shop_slots,
)


def seat_role(request, match):
    scheme, _, token = request.META.get('HTTP_AUTHORIZATION', '').partition(' ')
    if scheme.lower() == 'match' and token:
        if secrets.compare_digest(token, match.white_access_token): return 'w'
        if secrets.compare_digest(token, match.black_access_token): return 'b'
    return None


def seat_denied():
    return Response({'error': 'A valid match seat credential is required.'}, status=status.HTTP_403_FORBIDDEN)


class MatchSeatAPIView(APIView):
    """Require proof of one of the two private match seats for match access."""
    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        match_id = kwargs.get('match_id')
        if match_id:
            match = get_object_or_404(Match, id=match_id)
            role = seat_role(request, match)
            if role is None:
                from rest_framework.exceptions import PermissionDenied
                raise PermissionDenied('A valid match seat credential is required.')
            request.match_seat_role = role


class MatchmakeView(APIView):
    """
    Chess.com-style quick matchmaking.
    Searches for an open match waiting for an opponent.
    If found, connects the two players and sets match to active.
    If none found, creates a waiting room.
    """
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'matchmaking'

    @transaction.atomic
    def post(self, request):
        serializer = MatchmakeSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        requested_mode = serializer.validated_data.get('mode', 'royale')
        # Older clients use these names for the same queues.
        mode = {'royale': 'ranked_royale', 'normal': 'unranked_normal'}.get(requested_mode, requested_mode)
        legacy_mode = {'ranked_royale': 'royale', 'unranked_normal': 'normal'}.get(mode, mode)
        queue_modes = {mode, legacy_mode}
        guest_name = serializer.validated_data.get('guest_name', '').strip()
        user = request.user if request.user.is_authenticated else None

        # Row locks cannot protect an empty queue from simultaneous joins.
        if connection.vendor == 'postgresql':
            with connection.cursor() as cursor:
                cursor.execute('SELECT pg_advisory_xact_lock(%s, %s)', [1380141139, zlib.crc32(mode.encode()) & 0x7fffffff])

        # 1. Clean up stale waiting matches and lock an open room atomically
        stale_threshold = timezone.now() - timedelta(minutes=2)
        matched = None
        p1_role = None
        p2_role = None
        matched_data = None
        matched_seat_token = None

        with transaction.atomic():
            Match.objects.filter(mode__in=queue_modes, status='waiting', created_at__lt=stale_threshold).update(status='abandoned')

            waiting_matches = Match.objects.select_for_update(skip_locked=True).filter(
                mode__in=queue_modes, status='waiting'
            ).order_by('created_at')

            # In production, prevent user from matching themselves; in DEBUG mode, allow matching for multi-device testing
            if not settings.DEBUG:
                if user:
                    waiting_matches = waiting_matches.exclude(white_player=user)
                elif guest_name:
                    waiting_matches = waiting_matches.exclude(white_guest_name=guest_name)

            matched = waiting_matches.first()

            if matched:
                # Player 1 is the player who created the waiting room
                p1_user = matched.white_player
                p1_guest = matched.white_guest_name

                # Player 2 is the player joining now
                p2_user = user
                p2_guest = guest_name or f"Guest_{random.randint(1000, 9999)}"

                # 50/50 Random pick for who gets White ('w') and Black ('b')
                p1_gets_white = random.choice([True, False])

                if p1_gets_white:
                    matched.white_player = p1_user
                    matched.white_guest_name = p1_guest
                    matched.black_player = p2_user
                    matched.black_guest_name = p2_guest
                    p1_role = 'w'
                    p2_role = 'b'
                else:
                    # Keep credentials attached to their original player as colors swap.
                    matched.white_access_token, matched.black_access_token = matched.black_access_token, matched.white_access_token
                    matched.white_player = p2_user
                    matched.white_guest_name = p2_guest
                    matched.black_player = p1_user
                    matched.black_guest_name = p1_guest
                    p1_role = 'b'
                    p2_role = 'w'

                p1_theme = getattr(getattr(p1_user, 'profile', None), 'equipped_theme_id', 'classic-code') if p1_user else 'classic-code'
                p2_theme = getattr(getattr(p2_user, 'profile', None), 'equipped_theme_id', 'classic-code') if p2_user else 'classic-code'
                matched.white_theme_id = p1_theme if p1_role == 'w' else p2_theme
                matched.black_theme_id = p1_theme if p1_role == 'b' else p2_theme

                matched.status = 'active'
                matched.clock_started_at = timezone.now()
                matched.save()
                matched_data = MatchSerializer(matched).data
                matched_seat_token = matched.black_access_token if p2_role == 'b' else matched.white_access_token

        if matched and matched_data is not None:
            # Broadcast to waiting player via Channels WebSocket after transaction commit
            channel_layer = get_channel_layer()
            if channel_layer:
                transaction.on_commit(lambda: async_to_sync(channel_layer.group_send)(
                    f"match_{matched.id}",
                    {
                        'type': 'match_start',
                        'creator_role': p1_role,
                        'joiner_role': p2_role,
                        'match': matched_data,
                    }
                ), robust=True)

            return Response({
                'status': 'connected',
                'role': p2_role,
                'match': matched_data,
                'seat_token': matched_seat_token,
                'message': 'Connected to opponent!',
            }, status=status.HTTP_200_OK)

        # No match waiting -> Create new match and wait
        is_royale = mode in ('royale', 'unranked_royale', 'ranked_royale')
        starting_fen = (
            '4k3/8/8/8/8/8/8/4K3 w - - 0 1'
            if is_royale
            else 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
        )

        match = Match.objects.create(
            mode=mode,
            white_theme_id=getattr(getattr(user, 'profile', None), 'equipped_theme_id', 'classic-code') if user else 'classic-code',
            fen=starting_fen,
            turn='w',
            white_player=user,
            white_guest_name='' if user else (guest_name or f"Guest_{random.randint(1000, 9999)}"),
            white_coins=4 if is_royale else 0,
            black_coins=4 if is_royale else 0,
            white_shop_slots=roll_shop_slots(3) if is_royale else [],
            black_shop_slots=roll_shop_slots(3) if is_royale else [],
            status='waiting',
        )

        return Response({
            'status': 'waiting',
            'role': 'w',
            'match': MatchSerializer(match).data,
            'seat_token': match.white_access_token,
            'message': 'Searching for an opponent...',
        }, status=status.HTTP_201_CREATED)


class CancelMatchmakingView(MatchSeatAPIView):
    permission_classes = [AllowAny]

    def post(self, request, match_id):
        with transaction.atomic():
            match = get_object_or_404(Match.objects.select_for_update(), id=match_id)
            if match.status == 'waiting':
                match.status = 'abandoned'
                match.save()
                return Response({'message': 'Matchmaking cancelled.'})
        return Response({'message': 'Match is not in waiting state.'}, status=status.HTTP_400_BAD_REQUEST)


class CreateMatchView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = CreateMatchSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        mode = serializer.validated_data.get('mode', 'royale')
        play_as = serializer.validated_data.get('play_as', 'w')
        guest_name = serializer.validated_data.get('guest_name', '').strip()
        if play_as == 'random':
            play_as = random.choice(['w', 'b'])

        user = request.user if request.user.is_authenticated else None

        is_royale = mode in ('royale', 'unranked_royale', 'ranked_royale')
        starting_fen = (
            '4k3/8/8/8/8/8/8/4K3 w - - 0 1'
            if is_royale
            else 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
        )

        match = Match.objects.create(
            mode=mode,
            white_theme_id=(getattr(getattr(user, 'profile', None), 'equipped_theme_id', 'classic-code') if play_as == 'w' and user else 'classic-code'),
            black_theme_id=(getattr(getattr(user, 'profile', None), 'equipped_theme_id', 'classic-code') if play_as == 'b' and user else 'classic-code'),
            fen=starting_fen,
            turn='w',
            white_player=user if play_as == 'w' else None,
            black_player=user if play_as == 'b' else None,
            white_guest_name=guest_name if (play_as == 'w' and not user) else '',
            black_guest_name=guest_name if (play_as == 'b' and not user) else '',
            white_coins=4 if is_royale else 0,
            black_coins=4 if is_royale else 0,
            white_shop_slots=roll_shop_slots(3),
            black_shop_slots=roll_shop_slots(3),
            status='active',
            clock_started_at=timezone.now(),
        )

        return Response({**MatchSerializer(match).data, 'seat_token': match.white_access_token if play_as == 'w' else match.black_access_token}, status=status.HTTP_201_CREATED)


class MatchDetailView(MatchSeatAPIView):
    permission_classes = [AllowAny]

    def get(self, request, match_id):
        match = get_object_or_404(Match, id=match_id)
        return Response(MatchSerializer(match).data)


class CheckMatchClockView(MatchSeatAPIView):
    permission_classes = [AllowAny]

    def post(self, request, match_id):
        from .services.chess_rules import check_match_clock
        with transaction.atomic():
            match = get_object_or_404(Match.objects.select_for_update(), id=match_id)
            was_active = match.status == 'active'
            check_match_clock(match)
            match_data = MatchSerializer(match).data
            ended_now = was_active and match.status != 'active'

        if ended_now:
            channel_layer = get_channel_layer()
            if channel_layer:
                async_to_sync(channel_layer.group_send)(
                    f"match_{match_id}",
                    {'type': 'match_update', 'event': 'clock', 'match': match_data},
                )
        return Response(match_data)


class SubmitMoveView(MatchSeatAPIView):
    permission_classes = [AllowAny]

    def post(self, request, match_id):
        if not hasattr(request.data, 'get'):
            return Response({'error': 'Expected a JSON object.'}, status=status.HTTP_400_BAD_REQUEST)
        from_square = request.data.get('from')
        to_square = request.data.get('to')
        promotion = request.data.get('promotion', 'q')

        if not from_square or not to_square:
            return Response(
                {'error': "Both 'from' and 'to' squares are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            match = get_object_or_404(Match.objects.select_for_update(), id=match_id)
            if request.match_seat_role != match.turn:
                return Response({'error': 'It is not your turn.'}, status=status.HTTP_403_FORBIDDEN)
            if match.status != 'active':
                return Response(
                    {'error': f'Match is already {match.status}.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            success, msg, details = execute_server_move(
                match, from_square, to_square, promotion
            )
            if not success:
                return Response({'error': msg}, status=status.HTTP_400_BAD_REQUEST)

            # Record action in match moves
            MatchMove.objects.create(
                match=match,
                move_number=match.move_count,
                player='w' if match.turn == 'b' else 'b', # player who just moved
                action_type=details['action_type'],
                piece_type=details['piece_type'],
                from_square=details['from_square'],
                to_square=details['to_square'],
                san=details.get('san', ''),
                description=details['description'],
                fen_after=match.fen,
            )

            match_data = MatchSerializer(match).data

        # Broadcast move via WebSocket
        channel_layer = get_channel_layer()
        if channel_layer:
            async_to_sync(channel_layer.group_send)(
                f"match_{match_id}",
                {
                    'type': 'match_update',
                    'event': 'move',
                    'details': details,
                    'match': match_data,
                }
            )

        return Response({
            'message': msg,
            'details': details,
            'match': match_data,
        })


class DeployPieceView(MatchSeatAPIView):
    permission_classes = [AllowAny]

    def post(self, request, match_id):
        if not hasattr(request.data, 'get'):
            return Response({'error': 'Expected a JSON object.'}, status=status.HTTP_400_BAD_REQUEST)
        player = request.match_seat_role
        piece_type = request.data.get('piece_type')
        square = request.data.get('square')

        if not piece_type or not square:
            return Response(
                {'error': "Both 'piece_type' and 'square' are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            match = get_object_or_404(Match.objects.select_for_update(), id=match_id)
            if match.status != 'active':
                return Response(
                    {'error': f'Match is already {match.status}.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            success, msg, details = execute_server_deploy(
                match, player, piece_type, square
            )
            if not success:
                return Response({'error': msg}, status=status.HTTP_400_BAD_REQUEST)

            MatchMove.objects.create(
                match=match,
                move_number=match.move_count,
                player=player,
                action_type='deploy',
                piece_type=details['piece_type'],
                to_square=details['to_square'],
                description=details['description'],
                fen_after=match.fen,
            )

            match_data = MatchSerializer(match).data

        # Broadcast deployment via WebSocket
        channel_layer = get_channel_layer()
        if channel_layer:
            async_to_sync(channel_layer.group_send)(
                f"match_{match_id}",
                {
                    'type': 'match_update',
                    'event': 'deploy',
                    'details': details,
                    'match': match_data,
                }
            )

        return Response({
            'message': msg,
            'details': details,
            'match': match_data,
        })


class RerollShopView(MatchSeatAPIView):
    permission_classes = [AllowAny]

    def post(self, request, match_id):
        if not hasattr(request.data, 'get'):
            return Response({'error': 'Expected a JSON object.'}, status=status.HTTP_400_BAD_REQUEST)
        player = request.match_seat_role

        with transaction.atomic():
            match = get_object_or_404(Match.objects.select_for_update(), id=match_id)
            if match.status != 'active':
                return Response(
                    {'error': f'Match is already {match.status}.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            success, msg, details = execute_server_reroll(match, player)
            if not success:
                return Response({'error': msg}, status=status.HTTP_400_BAD_REQUEST)

            MatchMove.objects.create(
                match=match,
                move_number=match.move_count,
                player=player,
                action_type='reroll',
                to_square='--',
                description=details['description'],
                fen_after=match.fen,
            )

            match_data = MatchSerializer(match).data

        # Broadcast reroll via WebSocket
        channel_layer = get_channel_layer()
        if channel_layer:
            async_to_sync(channel_layer.group_send)(
                f"match_{match_id}",
                {
                    'type': 'match_update',
                    'event': 'reroll',
                    'details': details,
                    'match': match_data,
                }
            )

        return Response({
            'message': msg,
            'details': details,
            'match': match_data,
        })


class ResignMatchView(MatchSeatAPIView):
    permission_classes = [AllowAny]

    def post(self, request, match_id):
        if not hasattr(request.data, 'get'):
            return Response({'error': 'Expected a JSON object.'}, status=status.HTTP_400_BAD_REQUEST)
        player = request.match_seat_role

        if player not in ('w', 'b'):
            return Response({'error': 'Player color ("w" or "b") is required.'}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            match = get_object_or_404(Match.objects.select_for_update(), id=match_id)
            success, msg, details = execute_server_resign(match, player)
            if not success:
                return Response({'error': msg}, status=status.HTTP_400_BAD_REQUEST)

            MatchMove.objects.create(
                match=match,
                move_number=match.move_count,
                player=player,
                action_type='resign',
                to_square='--',
                description=details['description'],
                fen_after=match.fen,
            )

            match_data = MatchSerializer(match).data

        channel_layer = get_channel_layer()
        if channel_layer:
            async_to_sync(channel_layer.group_send)(
                f"match_{match_id}",
                {
                    'type': 'match_update',
                    'event': 'resign',
                    'details': details,
                    'match': match_data,
                }
            )

        return Response({
            'message': msg,
            'details': details,
            'match': match_data,
        })



class UserMatchesView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        matches = (
            Match.objects.filter(Q(white_player=user) | Q(black_player=user), status='completed')
            .select_related('white_player__profile', 'black_player__profile')
            .prefetch_related('moves')
            .order_by('-updated_at')[:25]
        )
        serializer = MatchSerializer(matches, many=True)
        return Response(serializer.data)
