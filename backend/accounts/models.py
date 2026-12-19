from django.db import models
from django.contrib.auth.models import User
from django.db.models.signals import post_save
from django.dispatch import receiver


class Theme(models.Model):
    class Rarity(models.TextChoices):
        COMMON = 'common', 'Common'
        RARE = 'rare', 'Rare'
        EPIC = 'epic', 'Epic'
        LEGENDARY = 'legendary', 'Legendary'

    theme_id = models.SlugField(max_length=50, primary_key=True)
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    rarity = models.CharField(max_length=16, choices=Rarity.choices, default=Rarity.COMMON)
    is_starter = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    # Optional future shop price in persistent account coins.
    price = models.PositiveIntegerField(null=True, blank=True)

    def __str__(self):
        return self.name


class ThemeOwnership(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='theme_ownerships')
    theme = models.ForeignKey(Theme, on_delete=models.CASCADE, related_name='ownerships')
    acquired_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['user', 'theme'], name='unique_user_theme')]


class PlayerProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    nickname = models.CharField(max_length=50, blank=True)
    avatar = models.TextField(blank=True, default='pirate_captain')
    equipped_theme_id = models.CharField(max_length=50, default='classic-code')
    
    # Persistent account currency (for purchasing cosmetic skins, boards, pieces)
    persistent_coins = models.PositiveIntegerField(default=100)
    
    # Competitive ranking
    # Keep the legacy aggregate field for older clients; mode ratings are authoritative.
    rating_elo = models.PositiveIntegerField(default=0)
    normal_rating = models.PositiveIntegerField(default=0)
    royale_rating = models.PositiveIntegerField(default=0)
    
    # Statistics
    total_matches = models.PositiveIntegerField(default=0)
    wins = models.PositiveIntegerField(default=0)
    losses = models.PositiveIntegerField(default=0)
    draws = models.PositiveIntegerField(default=0)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.nickname or self.user.username} (Normal {self.normal_rating} / Royale {self.royale_rating})"

    @property
    def win_rate(self) -> float:
        if self.total_matches == 0:
            return 0.0
        return round((self.wins / self.total_matches) * 100, 1)


@receiver(post_save, sender=User)
def create_or_save_user_profile(sender, instance, created, **kwargs):
    if created:
        PlayerProfile.objects.create(
            user=instance,
            nickname=instance.username,
        )
    else:
        if hasattr(instance, 'profile'):
            instance.profile.save()


class FriendRequest(models.Model):
    STATUS_CHOICES = (
        ('pending', 'Pending'),
        ('accepted', 'Accepted'),
        ('rejected', 'Rejected'),
    )
    sender = models.ForeignKey(User, on_delete=models.CASCADE, related_name='sent_friend_requests')
    receiver = models.ForeignKey(User, on_delete=models.CASCADE, related_name='received_friend_requests')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('sender', 'receiver')
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.sender.username} -> {self.receiver.username} ({self.status})"

