from django.test import TestCase
from django.contrib.auth.models import User
from gameplay.models import Match
from gameplay.services.chess_rules import finalize_match_stats


class TrophyTests(TestCase):
    def test_modes_floor_draw_and_duplicate_finalization(self):
        white = User.objects.create_user(username='white')
        black = User.objects.create_user(username='black')
        black.profile.normal_rating = 100
        black.profile.save()
        match = Match.objects.create(mode='ranked_normal', white_player=white,
                                     black_player=black, status='completed', winner='w')
        finalize_match_stats(match)
        finalize_match_stats(match)
        white.profile.refresh_from_db()
        black.profile.refresh_from_db()
        self.assertEqual(white.profile.normal_rating, 30)
        self.assertEqual(black.profile.normal_rating, 75)
        self.assertEqual(white.profile.royale_rating, 0)
        self.assertEqual(white.profile.total_matches, 1)
        royale = Match.objects.create(mode='royale', white_player=black,
                                      black_player=white, status='completed', winner='b')
        finalize_match_stats(royale)
        white.profile.refresh_from_db()
        black.profile.refresh_from_db()
        self.assertEqual(white.profile.royale_rating, 30)
        self.assertEqual(black.profile.royale_rating, 0)
        self.assertEqual(white.profile.normal_rating, 30)
        draw = Match.objects.create(mode='royale', white_player=white,
                                    black_player=black, status='completed', winner='draw')
        finalize_match_stats(draw)
        white.profile.refresh_from_db()
        self.assertEqual(white.profile.royale_rating, 30)
