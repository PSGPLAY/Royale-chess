import type { FC } from 'react'
import { useState, useEffect, useCallback, useRef } from 'react'
import {
  ArrowLeft, Trophy, LogOut, Crown, Shield,
  Calendar, Eye, Swords, UserPlus,
  Clock, Flame, Users,
  CheckCircle2, Search,
  Compass, Coins, User, UserCheck, UserX,
  X, Check, ExternalLink, Share2, BarChart3,
  Sparkles, Route,
} from 'lucide-react'
import { useAuthStore, authStore } from '../../state/authStore'
import { navigationStore, useNavigationStore } from '../../state/appNavigationStore'
import { api } from '../../api/client'
import type {
  UserProfileData,
  MatchData,
  PlayerSearchResult,
  FriendsListResponse,
} from '../../api/client'
import { audioEngine } from '../../audio/audioEngine'
import { getGuestDisplayName } from '../../utils/guestSession'
import { MobileBottomNav } from '../ui/MobileBottomNav'

interface EngagementItem {
  id: string
  opponentName: string
  opponentAvatar: string
  modeTitle: string
  endReason: string
  sideLabel: 'White' | 'Black'
  moves: number
  isRoyale: boolean
  result: 'W' | 'L' | 'D'
  match: MatchData
}

interface TrophyTier {
  id: string
  name: string
  minTrophies: number
  reward: string
  image: string
}

const TROPHY_ROAD_TIERS: TrophyTier[] = [
  { id: 'bronze', name: 'Bronze', minTrophies: 0, reward: '100 coins', image: '/trophies/Bronze.png' },
  { id: 'silver', name: 'Silver', minTrophies: 200, reward: '200 coins', image: '/trophies/Sliver.png' },
  { id: 'gold', name: 'Gold', minTrophies: 400, reward: '300 coins + Bronze board', image: '/trophies/Gold.png' },
  { id: 'platinum', name: 'Platinum', minTrophies: 600, reward: '400 coins + Silver pieces', image: '/trophies/Platinum.png' },
  { id: 'ruby', name: 'Ruby', minTrophies: 850, reward: '500 coins + Ruby board', image: '/trophies/Ruby.png' },
  { id: 'diamond', name: 'Diamond', minTrophies: 1100, reward: '700 coins + Diamond frame', image: '/trophies/Diamond.png' },
  { id: 'master', name: 'Master', minTrophies: 1400, reward: '1,000 coins + Master pieces', image: '/trophies/Master.png' },
  { id: 'grandmaster', name: 'Grandmaster', minTrophies: 1700, reward: '1,500 coins + GM frame', image: '/trophies/Grand%20Master.png' },
  { id: 'champion', name: 'Champion', minTrophies: 2000, reward: '2,000 coins + Champion board', image: '/trophies/Champion.png' },
  { id: 'legend', name: 'Legend', minTrophies: 2500, reward: '3,000 coins + Legendary skin', image: '/trophies/Legend.png' },
]

function isRenderableAvatar(avatar?: string | null): avatar is string {
  return Boolean(
    avatar && (avatar.startsWith('data:image/') || avatar.startsWith('/') || avatar.startsWith('http://') || avatar.startsWith('https://'))
  )
}

export const ProfilePage: FC = () => {
  const { user, isAuthenticated } = useAuthStore()
  const { currentScreen, profileTab, viewingUsername } = useNavigationStore()

  // Viewing other player state
  const isViewingOther = Boolean(
    viewingUsername &&
    (!user || viewingUsername.toLowerCase() !== user.username.toLowerCase())
  )

  const [viewedResult, setViewedResult] = useState<{
    username: string
    profile: UserProfileData | null
    error: string | null
  }>({ username: '', profile: null, error: null })

  // Friendship state with viewed player
  const [friendshipResult, setFriendshipResult] = useState<{
    username: string
    status: 'none' | 'friends' | 'pending_sent' | 'pending_received' | 'self'
    requestId: number | null
  }>({ username: '', status: 'none', requestId: null })

  const [friendActionMsg, setFriendActionMsg] = useState<string | null>(null)
  const toastTimerRef = useRef<number | null>(null)

  const showToast = useCallback((msg: string, duration = 4000) => {
    setFriendActionMsg(msg)
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setFriendActionMsg(null), duration)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    }
  }, [])

  // Friends & Requests lists for logged-in user
  const [friendsData, setFriendsData] = useState<FriendsListResponse>({
    friends: [],
    received_requests: [],
    sent_requests: [],
  })
  const [alliesTab, setAlliesTab] = useState<'allies' | 'requests' | 'search'>('allies')

  // Player search state
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<PlayerSearchResult[]>([])
  const [isSearching, setIsSearching] = useState(false)

  // Matches and Leaderboard
  const [matchHistory, setMatchHistory] = useState<MatchData[]>([])
  const [leaderboard, setLeaderboard] = useState<UserProfileData[]>([])
  const [activeHistoryFilter, setActiveHistoryFilter] = useState<'all' | 'royale' | 'classic'>('all')
  const [roadMode, setRoadMode] = useState<'royale' | 'normal'>('royale')
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null)

  const showRankingsModal = profileTab === 'leaderboard'
  const isLoadingViewed = Boolean(
    isViewingOther && viewingUsername && viewedResult.username.toLowerCase() !== viewingUsername.toLowerCase()
  )
  const viewedProfile =
    isViewingOther && viewingUsername && viewedResult.username.toLowerCase() === viewingUsername.toLowerCase()
      ? viewedResult.profile
      : null
  const viewedError =
    isViewingOther && viewingUsername && viewedResult.username.toLowerCase() === viewingUsername.toLowerCase()
      ? viewedResult.error
      : null
  const friendshipStatus =
    isAuthenticated && isViewingOther && viewingUsername && friendshipResult.username.toLowerCase() === viewingUsername.toLowerCase()
      ? friendshipResult.status
      : 'none'
  const friendshipRequestId =
    isAuthenticated && isViewingOther && viewingUsername && friendshipResult.username.toLowerCase() === viewingUsername.toLowerCase()
      ? friendshipResult.requestId
      : null

  // 1. Fetch public profile if viewing another player's URL (e.g. royale-chess.com/pp)
  useEffect(() => {
    if (!viewingUsername || !isViewingOther) return
    let cancelled = false
    const targetUsername = viewingUsername

    api.getPublicProfile(targetUsername)
      .then((data) => {
        if (cancelled) return
        setViewedResult({ username: targetUsername, profile: data, error: null })
        if (isAuthenticated) {
          api.getFriendshipStatus(targetUsername)
            .then((res) => {
              if (!cancelled) {
                setFriendshipResult({
                  username: targetUsername,
                  status: res.status,
                  requestId: res.request_id ?? null,
                })
              }
            })
            .catch(() => {
              if (!cancelled) {
                setFriendshipResult({ username: targetUsername, status: 'none', requestId: null })
              }
            })
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setViewedResult({
            username: targetUsername,
            profile: null,
            error: err.message || 'Player profile not found.',
          })
        }
      })

    return () => {
      cancelled = true
    }
  }, [viewingUsername, isViewingOther, isAuthenticated])

  // 2. Fetch friends list & requests for logged-in user
  const loadFriends = useCallback(() => {
    if (!isAuthenticated) return
    api.getFriends()
      .then(setFriendsData)
      .catch(() => {})
  }, [isAuthenticated])

  // Initial load
  useEffect(() => {
    loadFriends()
  }, [loadFriends])

  // 2b. Refresh the visible friends list periodically.
  useEffect(() => {
    if (!isAuthenticated) return
    const interval = window.setInterval(() => {
      if (document.hidden) return
      api.getFriends()
        .then((freshData) => {
          setFriendsData((prev) => {
            const prevIds = new Set(prev.received_requests.map((r) => r.id))
            const newRequests = freshData.received_requests.filter((r) => !prevIds.has(r.id))
            if (newRequests.length > 0) {
              const names = newRequests.map((r) => r.sender_nickname || r.sender_username).join(', ')
              showToast(`📨 New friend request from ${names}!`, 6000)
            }
            return freshData
          })
        })
        .catch(() => {})
    }, 30000)
    return () => window.clearInterval(interval)
  }, [isAuthenticated, showToast])

  // 3. Search for players
  const handleSearch = useCallback((q: string) => {
    const trimmed = q.trim()
    if (!trimmed) {
      setSearchResults([])
      return
    }
    setIsSearching(true)
    api.searchPlayers(trimmed)
      .then(setSearchResults)
      .catch(() => setSearchResults([]))
      .finally(() => setIsSearching(false))
  }, [])

  // 4. Send friend request
  const handleSendFriendRequest = async (targetUsername: string) => {
    audioEngine.playButtonClick()
    if (!isAuthenticated) {
      authStore.openAuthModal()
      return
    }
    try {
      const res = await api.sendFriendRequest(targetUsername)
      showToast(res.message || 'Friend request sent!')
      const nextStatus = res.status === 'friends' ? 'friends' : 'pending_sent'
      setFriendshipResult({ username: targetUsername, status: nextStatus, requestId: res.request?.id ?? null })
      loadFriends()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not send request'
      showToast(msg)
    }
  }

  // 5. Respond to friend request (accept/reject)
  const handleRespondRequest = async (requestId: number, action: 'accept' | 'reject') => {
    audioEngine.playButtonClick()
    try {
      await api.respondFriendRequest(requestId, action)
      showToast(action === 'accept' ? 'Friend request accepted!' : 'Request declined.')
      loadFriends()
      if (viewingUsername) {
        api.getFriendshipStatus(viewingUsername).then((res) => {
          setFriendshipResult({
            username: viewingUsername,
            status: res.status,
            requestId: res.request_id ?? null,
          })
        })
      }
    } catch {
      // ignore
    }
  }

  // 6. Fetch rankings & match history
  const fetchRankings = useCallback(() => {
    api.getLeaderboard(20)
      .then(setLeaderboard)
      .catch(() => setLeaderboard([]))
  }, [])

  useEffect(() => {
    if (profileTab === 'leaderboard') {
      fetchRankings()
    }
  }, [profileTab, fetchRankings])

  useEffect(() => {
    if (currentScreen !== 'profile') return
    if (isAuthenticated) {
      api.getMatchHistory()
        .then((data) => setMatchHistory(data.filter((m) => m.status === 'completed').slice(0, 20)))
        .catch(() => setMatchHistory([]))
    }
  }, [currentScreen, isAuthenticated])

  if (currentScreen !== 'profile') return null

  // Determine which profile data to display
  const activeProfile = isViewingOther ? viewedProfile : user
  const resolvedAvatar = isRenderableAvatar(activeProfile?.avatar) ? activeProfile.avatar : '/admiral-avatar.png'
  const avatarLoadError = failedAvatarUrl === resolvedAvatar

  const displayName = isViewingOther
    ? (viewedProfile?.nickname || viewedProfile?.username || viewingUsername)
    : (user ? (user.nickname || user.username) : getGuestDisplayName())

  const normalElo = activeProfile?.normal_rating ?? 0
  const royaleElo = activeProfile?.royale_rating ?? 0
  const totalBattles = activeProfile?.total_matches ?? 0
  const wins = activeProfile?.wins ?? 0
  const winRate = activeProfile?.win_rate ?? 0
  const joinedDate = activeProfile?.created_at
    ? new Date(activeProfile.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
    : '—'
  const rankGlobal = activeProfile?.global_rank ? `#${activeProfile.global_rank}` : '—'

  // Active Trophy Road progress for selected mode (Royale vs Normal, CS2-style per-mode rank)
  const activeRoadTrophies = roadMode === 'royale' ? royaleElo : normalElo
  const currentTierIndex = TROPHY_ROAD_TIERS.reduce(
    (acc, tier, idx) => (activeRoadTrophies >= tier.minTrophies ? idx : acc),
    0
  )
  const currentTier = TROPHY_ROAD_TIERS[currentTierIndex]
  const upcomingTier = TROPHY_ROAD_TIERS[currentTierIndex + 1] ?? null

  const handleLogout = async () => {
    audioEngine.playButtonClick()
    await authStore.logout()
  }

  const handleCopyProfileLink = async () => {
    audioEngine.playButtonClick()
    const targetUsername = isViewingOther ? viewingUsername : user?.username
    if (!targetUsername) {
      authStore.openAuthModal()
      return
    }
    const url = `${window.location.origin}/${targetUsername}`
    try {
      await navigator.clipboard.writeText(url)
      showToast(`Copied profile link: /${targetUsername}`)
    } catch {
      showToast(`Profile URL: /${targetUsername}`)
    }
  }

  // Convert real matches to engagement items filtered by activeHistoryFilter
  const filteredMatches = matchHistory.filter((m) => {
    const isRoyale = m.mode.includes('royale')
    if (activeHistoryFilter === 'royale') return isRoyale
    if (activeHistoryFilter === 'classic') return !isRoyale
    return true
  })

  const displayEngagements: EngagementItem[] = !isViewingOther
    ? filteredMatches.map((m) => {
        const iAmWhite = Boolean(user && m.white_player === user.id)
        const oppName = iAmWhite
          ? (m.black_username || m.black_guest_name || 'Opponent')
          : (m.white_username || m.white_guest_name || 'Opponent')
        const isWin = (iAmWhite && m.winner === 'w') || (!iAmWhite && m.winner === 'b')
        const isDraw = m.winner === 'draw'
        const result: 'W' | 'L' | 'D' = isWin ? 'W' : isDraw ? 'D' : 'L'
        const isRoyale = m.mode.includes('royale')

        return {
          id: m.id,
          opponentName: oppName,
          opponentAvatar: isRoyale ? '👑' : '♟️',
          modeTitle: isRoyale ? 'Royale Strategy' : 'Normal Chess',
          endReason: m.end_reason || 'Completed',
          sideLabel: iAmWhite ? 'White' : 'Black',
          moves: m.move_count,
          isRoyale,
          result,
          match: m,
        }
      })
    : []

  return (
    <div className="rc-profile-screen">

      {/* ═══════════════ 1. TOP HEADER (Matches Homepage & Settings) ═════ */}
      <header className="rc-home-header">
        <div className="rc-home-header-inner">
          <div className="rc-home-header-left">
            <div
              className="rc-home-brand"
              onClick={() => navigationStore.returnToLanding()}
              title="Return to lobby"
            >
              <div className="rc-home-brand-icon">
                <Crown size={20} strokeWidth={2.4} />
              </div>
              <span className="rc-home-brand-title">Royal Chess</span>
            </div>

            <nav className="rc-home-nav">
              <button
                className="rc-home-nav-link"
                onClick={() => navigationStore.returnToLanding()}
              >
                Home
              </button>
              <button
                className="rc-home-nav-link"
                onClick={() => navigationStore.openSettingsPage()}
              >
                Settings
              </button>
            </nav>
          </div>

          <div className="rc-home-header-right">
            {isAuthenticated && user ? (
              <>
                <div className="rc-home-coins-pill" title="Coins">
                  <Coins size={15} className="rc-home-coin-icon" />
                  <span>{user.persistent_coins.toLocaleString()} Coins</span>
                </div>
                <div className="rc-home-coins-pill" title="Wins">
                  <Trophy size={15} className="rc-home-coin-icon" />
                  <span>{user.wins} Trophies</span>
                </div>
              </>
            ) : (
              <div className="rc-home-coins-pill" title="Guest Coins">
                <Coins size={15} className="rc-home-coin-icon" />
                <span>0 Coins</span>
              </div>
            )}

            <button
              className="rc-settings-lobby-icon-btn"
              onClick={() => navigationStore.returnToLanding()}
              title="Return to Main Menu"
              aria-label="Return to Main Menu"
            >
              <ArrowLeft size={16} />
            </button>

            {isAuthenticated && user ? (
              <>
                <button
                  className="rc-home-user-pill"
                  onClick={() => navigationStore.openProfilePage('overview')}
                  title="View my profile"
                >
                  <span className="rc-home-user-avatar">
                    {isRenderableAvatar(user.avatar) ? (
                      <img src={user.avatar} alt="Avatar" />
                    ) : (
                      (user.nickname || user.username).charAt(0).toUpperCase()
                    )}
                  </span>
                  <span className="rc-home-user-name">{user.nickname || user.username}</span>
                </button>
                <button
                  className="rc-profile-logout-btn"
                  onClick={handleLogout}
                  title="Log Out"
                  aria-label="Log Out"
                >
                  <LogOut size={15} />
                </button>
              </>
            ) : (
              <button
                className="rc-home-login-btn"
                onClick={() => authStore.openAuthModal()}
              >
                <User size={14} />
                <span>Log In</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ═══════════════ MAIN SCROLLABLE CONTAINER ═════════════════════════ */}
      <main className="rc-profile-container">

        {/* Action notification banner (e.g. friend request sent) */}
        {friendActionMsg && (
          <div className="rc-toast-banner">
            <CheckCircle2 size={16} />
            <span>{friendActionMsg}</span>
          </div>
        )}

        {/* If viewing another player: header tag showing it's a public dossier */}
        {isViewingOther && (
          <div className="rc-viewing-header-bar">
            <div className="rc-vh-info">
              <Eye size={15} />
              <span>Viewing <strong>@{viewingUsername}</strong>'s profile</span>
            </div>
            {isAuthenticated && (
              <button
                className="rc-btn-return-my-profile"
                onClick={() => navigationStore.openProfilePage('overview')}
              >
                ← Back to My Profile
              </button>
            )}
          </div>
        )}

        {/* Loading state when fetching other user */}
        {isLoadingViewed ? (
          <div className="rc-viewed-loading-card">
            <div className="rc-viewed-spinner" />
            <span>Loading profile for @{viewingUsername}...</span>
          </div>
        ) : viewedError ? (
          <div className="rc-viewed-error-card">
            <Compass size={36} className="rc-error-compass-icon" />
            <h3>Player Not Found</h3>
            <p>No profile was found for "<strong>{viewingUsername}</strong>".</p>
            <div className="rc-error-actions">
              <button
                className="rc-btn-duel"
                onClick={() => navigationStore.returnToLanding()}
              >
                Return to Lobby
              </button>
              {isAuthenticated && (
                <button
                  className="rc-btn-secondary"
                  onClick={() => navigationStore.openProfilePage('overview')}
                >
                  My Profile
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* ════════════ 2. HERO PROFILE HEADER ════════════════════════════ */}
            <section className="rc-hero-card">
              <div className="rc-hero-main-content">
                {/* Avatar Column */}
                <div className="rc-hero-avatar-box">
                  <div className="rc-hero-avatar-frame">
                    {!avatarLoadError ? (
                      <img
                        src={resolvedAvatar}
                        alt={displayName}
                        className="rc-hero-avatar-img"
                        onError={() => setFailedAvatarUrl(resolvedAvatar)}
                      />
                    ) : (
                      <div className="rc-hero-avatar-fallback">👑</div>
                    )}
                    <div className="rc-hero-lvl-badge">{totalBattles} GAMES</div>
                    {!isViewingOther && <div className="rc-hero-avi-online" />}
                  </div>
                </div>

                {/* Profile Bio Details */}
                <div className="rc-hero-bio-section">
                  <div className="rc-hero-name-heading">
                    <h1 className="rc-hero-username">{displayName}</h1>
                    <span className="rc-hero-title-tag">
                      {!isViewingOther && !isAuthenticated
                        ? 'GUEST'
                        : Math.max(royaleElo, normalElo) >= 1500
                          ? 'MASTER'
                          : 'PLAYER'}
                    </span>
                  </div>

                  <p className="rc-hero-motto">
                    {!isViewingOther && !isAuthenticated
                      ? 'Playing as a guest. Sign in to save trophies, coins, and match history.'
                      : activeProfile?.username
                        ? `@${activeProfile.username} • Royale & Classic 8×8 Chess`
                        : 'Royal Chess player • Royale and classic 8×8 chess.'}
                  </p>

                  <div className="rc-hero-meta-row">
                    <span className="rc-hero-meta-item">
                      <Calendar size={13} /> Joined {joinedDate}
                    </span>
                    <span className="rc-hero-meta-item">
                      <Swords size={13} /> {totalBattles} Matches
                    </span>
                    <span className="rc-hero-meta-item rc-meta-gold">
                      <Trophy size={13} /> Rank {rankGlobal} Global
                    </span>
                  </div>
                </div>

                {/* Current League Summary Pill */}
                <div className="rc-hero-league-pill">
                  <div className="rc-hlp-icon">
                    <img src={currentTier.image} alt={currentTier.name} className="rc-hlp-trophy-img" />
                  </div>
                  <div className="rc-hlp-col">
                    <span className="rc-hlp-kicker">
                      {roadMode === 'royale' ? 'ROYALE LEAGUE' : 'NORMAL LEAGUE'}
                    </span>
                    <strong className="rc-hlp-main">
                      {currentTier.name} • {activeRoadTrophies.toLocaleString()} Trophies
                    </strong>
                  </div>
                  {upcomingTier && (
                    <div className="rc-hlp-next">
                      <span className="rc-hlp-next-lbl">NEXT LEAGUE</span>
                      <span className="rc-hlp-next-val">
                        {upcomingTier.name} ({upcomingTier.minTrophies})
                      </span>
                    </div>
                  )}
                </div>

                {/* Action Buttons Column */}
                <div className="rc-hero-actions-section">
                  <div className="rc-hero-cta-buttons">
                    <button
                      className="rc-btn-duel"
                      onClick={() => navigationStore.returnToLanding()}
                      title="Play a match"
                    >
                      <Swords size={16} />
                      <span>{isViewingOther ? 'Challenge' : 'Play Match'}</span>
                    </button>

                    {isViewingOther && viewingUsername && (
                      <>
                        {friendshipStatus === 'none' && (
                          <button
                            className="rc-btn-secondary rc-btn-add-friend"
                            onClick={() => handleSendFriendRequest(viewingUsername)}
                            title="Send friend request"
                          >
                            <UserPlus size={15} />
                            <span>Add Friend</span>
                          </button>
                        )}
                        {friendshipStatus === 'pending_sent' && (
                          <button className="rc-btn-secondary rc-btn-pending" disabled>
                            <Clock size={15} />
                            <span>Sent</span>
                          </button>
                        )}
                        {friendshipStatus === 'pending_received' && friendshipRequestId && (
                          <button
                            className="rc-btn-secondary rc-btn-accept"
                            onClick={() => handleRespondRequest(friendshipRequestId, 'accept')}
                            title="Accept friend request"
                          >
                            <UserCheck size={15} />
                            <span>Accept</span>
                          </button>
                        )}
                        {friendshipStatus === 'friends' && (
                          <button className="rc-btn-secondary rc-btn-allies" disabled>
                            <Users size={15} />
                            <span>Friends</span>
                          </button>
                        )}
                      </>
                    )}

                    {!isViewingOther && !isAuthenticated && (
                      <button
                        className="rc-btn-secondary rc-btn-add-friend"
                        onClick={() => authStore.openAuthModal()}
                      >
                        <User size={15} />
                        <span>Sign In</span>
                      </button>
                    )}

                    {(isViewingOther || isAuthenticated) && (
                      <button
                        className="rc-btn-secondary"
                        onClick={handleCopyProfileLink}
                        title="Copy shareable profile link"
                      >
                        <Share2 size={15} />
                        <span>Share</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* ════════════ 3. DUAL-MODE TROPHY ROAD ═════════════════════════ */}
            <section className="rc-dash-card rc-trophy-road-card">
              <div className="rc-tr-header">
                <div className="rc-tr-title-group">
                  <div className="rc-tr-icon-badge">
                    <Route size={16} />
                  </div>
                  <div>
                    <h2 className="rc-tr-heading">Trophy Road</h2>
                    <span className="rc-tr-sub">
                      Separate ranks for Royale Mode and Normal Chess
                    </span>
                  </div>
                </div>

                {/* Mode Switcher (CS2-style per-mode rank) */}
                <div className="rc-tr-mode-tabs" role="tablist" aria-label="Trophy Road Mode">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={roadMode === 'royale'}
                    className={`rc-tr-mode-btn ${roadMode === 'royale' ? 'active-royale' : ''}`}
                    onClick={() => {
                      audioEngine.playButtonClick()
                      setRoadMode('royale')
                    }}
                  >
                    <Crown size={14} />
                    <span>Royale Road ({royaleElo})</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={roadMode === 'normal'}
                    className={`rc-tr-mode-btn ${roadMode === 'normal' ? 'active-normal' : ''}`}
                    onClick={() => {
                      audioEngine.playButtonClick()
                      setRoadMode('normal')
                    }}
                  >
                    <Shield size={14} />
                    <span>Normal Road ({normalElo})</span>
                  </button>
                </div>

                <div className="rc-tr-status-pill">
                  <span>
                    Current: <strong>{currentTier.name}</strong>
                    {upcomingTier ? ` • Upcoming: ${upcomingTier.name} (${upcomingTier.minTrophies})` : ' • Max Rank!'}
                  </span>
                </div>
              </div>

              {/* Horizontal Scrollable Trophy Road Track */}
              <div className="rc-tr-track-scroll">
                <div className="rc-tr-track">
                  {TROPHY_ROAD_TIERS.map((tier, idx) => {
                    const isUnlocked = idx < currentTierIndex
                    const isCurrent = idx === currentTierIndex
                    const isUpcoming = idx === currentTierIndex + 1

                    return (
                      <div
                        key={tier.id}
                        className={`rc-tr-step ${isCurrent ? 'is-current' : ''} ${
                          isUpcoming ? 'is-upcoming' : ''
                        } ${isUnlocked ? 'is-unlocked' : ''}`}
                      >
                        <div className="rc-tr-node-wrap">
                          {idx > 0 && (
                            <span
                              className={`rc-tr-connector left ${
                                idx <= currentTierIndex ? 'filled' : ''
                              }`}
                            />
                          )}
                          <div className="rc-tr-node-circle">
                            <img src={tier.image} alt={tier.name} className="rc-tr-trophy-img" />
                          </div>
                          {idx < TROPHY_ROAD_TIERS.length - 1 && (
                            <span
                              className={`rc-tr-connector right ${
                                idx < currentTierIndex ? 'filled' : ''
                              }`}
                            />
                          )}
                        </div>

                        <div className="rc-tr-step-card">
                          {isCurrent && <span className="rc-tr-tag current">CURRENT</span>}
                          {isUpcoming && <span className="rc-tr-tag upcoming">UPCOMING</span>}
                          {isUnlocked && <span className="rc-tr-tag unlocked">UNLOCKED</span>}
                          <strong className="rc-tr-tier-name">{tier.name}</strong>
                          <span className="rc-tr-tier-req">
                            {tier.minTrophies === 0 ? 'Start' : `${tier.minTrophies.toLocaleString()} 🏆`}
                          </span>
                          <span className="rc-tr-tier-reward">{tier.reward}</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </section>

            {/* ════════════ 4. TWO-COLUMN SIMPLE DASHBOARD ════════════════════ */}
            <section className="rc-dashboard-grid rc-simple-dashboard">

              {/* ────── LEFT COLUMN (MODE STATS & PERFORMANCE) ────── */}
              <div className="rc-dash-col-left">
                <div className="rc-dash-card rc-analytics-card">
                  <div className="rc-dash-card-header">
                    <div className="rc-dash-card-title">
                      <BarChart3 size={17} className="rc-title-gold-icon" />
                      <span>Mode Stats &amp; Performance</span>
                    </div>
                    <button
                      className="rc-pill-filter-btn active"
                      onClick={() => {
                        fetchRankings()
                        navigationStore.openProfilePage('leaderboard')
                      }}
                    >
                      Global Rankings
                    </button>
                  </div>

                  {/* Two Simple Mode Cards */}
                  <div className="rc-modes-grid">
                    <div
                      className={`rc-mode-card rc-card-royale ${roadMode === 'royale' ? 'is-selected-road' : ''}`}
                      onClick={() => setRoadMode('royale')}
                      style={{ cursor: 'pointer' }}
                    >
                      <div className="rc-mode-card-header">
                        <div className="rc-mode-icon-title">
                          <Crown size={16} className="rc-mode-icon-gold" />
                          <div>
                            <span className="rc-mode-category">FEATURED MODE</span>
                            <span className="rc-mode-name">Royale Strategy</span>
                          </div>
                        </div>
                        <span className="rc-mode-tag rc-tag-gold">
                          {activeProfile?.royale_global_rank ? `Rank #${activeProfile.royale_global_rank}` : 'RANKED'}
                        </span>
                      </div>

                      <div className="rc-mode-stats-row">
                        <div className="rc-mode-main-number">
                          <span className="rc-rating-val">{royaleElo > 0 ? royaleElo.toLocaleString() : '0'}</span>
                          <span className="rc-rating-trend rc-trend-neutral">TROPHIES</span>
                        </div>
                        <div className="rc-mode-peak-info">
                          <span className="rc-peak-lbl">WIN RATE</span>
                          <span className="rc-peak-val">{winRate}%</span>
                        </div>
                      </div>

                      <div className="rc-mode-tier-bar" aria-hidden="true">
                        <div
                          className="rc-mode-tier-fill rc-tier-gold"
                          style={{ width: `${Math.min(100, Math.max(6, Math.round((royaleElo / 2500) * 100)))}%` }}
                        />
                      </div>
                    </div>

                    <div
                      className={`rc-mode-card rc-card-normal ${roadMode === 'normal' ? 'is-selected-road' : ''}`}
                      onClick={() => setRoadMode('normal')}
                      style={{ cursor: 'pointer' }}
                    >
                      <div className="rc-mode-card-header">
                        <div className="rc-mode-icon-title">
                          <Shield size={16} className="rc-mode-icon-blue" />
                          <div>
                            <span className="rc-mode-category">STANDARD FIDE</span>
                            <span className="rc-mode-name">Normal 8×8 Chess</span>
                          </div>
                        </div>
                        <span className="rc-mode-tag rc-tag-blue">
                          {activeProfile?.normal_global_rank ? `Rank #${activeProfile.normal_global_rank}` : 'CLASSIC'}
                        </span>
                      </div>

                      <div className="rc-mode-stats-row">
                        <div className="rc-mode-main-number">
                          <span className="rc-rating-val">{normalElo > 0 ? normalElo.toLocaleString() : 'Unranked'}</span>
                          {normalElo > 0 && <span className="rc-rating-trend rc-trend-neutral">TROPHIES</span>}
                        </div>
                        <div className="rc-mode-peak-info">
                          <span className="rc-peak-lbl">WIN RATE</span>
                          <span className="rc-peak-val">{winRate}%</span>
                        </div>
                      </div>

                      <div className="rc-mode-tier-bar" aria-hidden="true">
                        <div
                          className="rc-mode-tier-fill rc-tier-blue"
                          style={{ width: `${Math.min(100, Math.max(6, Math.round((normalElo / 2500) * 100)))}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* 4 Simple Summary Metrics */}
                  <div className="rc-mini-metrics-row rc-four-metrics">
                    <div className="rc-metric-cell">
                      <Sparkles size={16} className="rc-cell-gold-icon" />
                      <span className="rc-metric-val">{royaleElo}</span>
                      <span className="rc-metric-lbl">ROYALE</span>
                    </div>
                    <div className="rc-metric-cell">
                      <Flame size={16} className="rc-cell-gold-icon" />
                      <span className="rc-metric-val">{wins}</span>
                      <span className="rc-metric-lbl">GAMES WON</span>
                    </div>
                    <div className="rc-metric-cell">
                      <Clock size={16} className="rc-cell-gold-icon" />
                      <span className="rc-metric-val">{totalBattles}</span>
                      <span className="rc-metric-lbl">MATCHES</span>
                    </div>
                    <div className="rc-metric-cell">
                      <Trophy size={16} className="rc-cell-gold-icon" />
                      <span className="rc-metric-val">{rankGlobal}</span>
                      <span className="rc-metric-lbl">GLOBAL RANK</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* ────── RIGHT COLUMN (RECENT MATCHES & FRIENDS) ────── */}
              <div className="rc-dash-col-right">
                {/* Recent Matches Card */}
                <div id="recent-matches-section" className="rc-dash-card rc-engagements-card">
                  <div className="rc-dash-card-header">
                    <div className="rc-dash-card-title">
                      <Swords size={17} className="rc-title-gold-icon" />
                      <span>Recent Matches</span>
                    </div>
                    <div className="rc-pill-filter-group">
                      <button
                        className={`rc-pill-filter-btn ${activeHistoryFilter === 'all' ? 'active' : ''}`}
                        onClick={() => setActiveHistoryFilter('all')}
                      >
                        All
                      </button>
                      <button
                        className={`rc-pill-filter-btn ${activeHistoryFilter === 'royale' ? 'active' : ''}`}
                        onClick={() => setActiveHistoryFilter('royale')}
                      >
                        Royale
                      </button>
                      <button
                        className={`rc-pill-filter-btn ${activeHistoryFilter === 'classic' ? 'active' : ''}`}
                        onClick={() => setActiveHistoryFilter('classic')}
                      >
                        Normal
                      </button>
                    </div>
                  </div>

                  <div className="rc-engagements-list">
                    {displayEngagements.length === 0 ? (
                      <div className="rc-empty-requests-msg" style={{ padding: '18px 12px' }}>
                        <span>
                          {isViewingOther
                            ? 'Match history is private to each player.'
                            : 'No completed matches yet. Play an online game to record your matches.'}
                        </span>
                      </div>
                    ) : (
                      displayEngagements.slice(0, 4).map((item) => (
                        <div key={item.id} className={`rc-engagement-row rc-eng-${item.result.toLowerCase()}`}>
                          <div className="rc-eng-badge-cell">
                            <span className={`rc-eng-res-badge rc-res-${item.result.toLowerCase()}`}>
                              {item.result === 'D' ? '½' : item.result}
                            </span>
                          </div>

                          <div className="rc-eng-opp-info">
                            <div className="rc-eng-opp-name-row">
                              <span className="rc-eng-opp-name">{displayName} vs {item.opponentName}</span>
                            </div>
                            <div className="rc-eng-mode-sub">
                              <span>{item.modeTitle}</span>
                              <span>•</span>
                              <span>{item.result === 'W' ? 'Win' : item.result === 'D' ? 'Draw' : 'Loss'}</span>
                              <span>•</span>
                              <span>{item.moves} moves</span>
                            </div>
                          </div>

                          <div className="rc-eng-actions-cell">
                            <button
                              className="rc-home-watch-btn"
                              title="Watch Match Replay"
                              onClick={() => {
                                audioEngine.playButtonClick()
                                navigationStore.openReplayPage(item.match)
                              }}
                            >
                              <Eye size={13} />
                              <span>Watch</span>
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Player search and friend requests */}
                <div className="rc-dash-card rc-allies-manager-card">
                  <div className="rc-dash-card-header">
                    <div className="rc-dash-card-title">
                      <Users size={16} className="rc-title-gold-icon" />
                      <span>Friends &amp; Players</span>
                    </div>

                    {/* Friends / Requests / Search Tab Switcher */}
                    <div className="rc-allies-tab-switcher">
                      <button
                        className={`rc-atab-btn ${alliesTab === 'allies' ? 'active' : ''}`}
                        onClick={() => setAlliesTab('allies')}
                      >
                        Friends ({friendsData.friends.length})
                      </button>
                      <button
                        className={`rc-atab-btn ${alliesTab === 'requests' ? 'active' : ''}`}
                        onClick={() => setAlliesTab('requests')}
                      >
                        Requests
                        {friendsData.received_requests.length > 0 && (
                          <span className="rc-req-badge">{friendsData.received_requests.length}</span>
                        )}
                      </button>
                      <button
                        className={`rc-atab-btn ${alliesTab === 'search' ? 'active' : ''}`}
                        onClick={() => setAlliesTab('search')}
                      >
                        Search
                      </button>
                    </div>
                  </div>

                  {/* ── Tab: Search Players ── */}
                  {alliesTab === 'search' && (
                    <div className="rc-search-tab-content">
                      <div className="rc-search-input-wrap">
                        <Search size={14} className="rc-search-input-icon" />
                        <input
                          id="player-search-box"
                          type="text"
                          value={searchQuery}
                          onChange={(e) => {
                            setSearchQuery(e.target.value)
                            handleSearch(e.target.value)
                          }}
                          placeholder="Search player by username..."
                          className="rc-search-input"
                        />
                        {searchQuery && (
                          <button
                            className="rc-search-clear"
                            onClick={() => {
                              setSearchQuery('')
                              setSearchResults([])
                            }}
                          >
                            <X size={12} />
                          </button>
                        )}
                      </div>

                      {isSearching ? (
                        <div className="rc-search-searching">
                          <div className="rc-search-spinner" />
                          <span>Searching players...</span>
                        </div>
                      ) : searchResults.length > 0 ? (
                        <div className="rc-search-results-list">
                          {searchResults.map((p) => {
                            const isMe = user && p.username.toLowerCase() === user.username.toLowerCase()
                            return (
                              <div key={p.id} className="rc-search-result-row">
                                <div className="rc-sr-user-info">
                                  <span className="rc-sr-avatar">
                                    {isRenderableAvatar(p.avatar) ? (
                                      <img src={p.avatar} alt={p.username} className="nav-avatar-img" />
                                    ) : (
                                      '♟️'
                                    )}
                                  </span>
                                  <div>
                                    <div className="rc-sr-name-row">
                                      <span className="rc-sr-name">{p.nickname || p.username}</span>
                                      <span className="rc-sr-at">@{p.username}</span>
                                      {isMe && <span className="rc-sr-me-tag">YOU</span>}
                                    </div>
                                    <span className="rc-sr-elo">{p.royale_rating || p.normal_rating} ELO • {p.win_rate}% Winrate</span>
                                  </div>
                                </div>

                                <div className="rc-sr-actions">
                                  <button
                                    className="rc-btn-sr-view"
                                    onClick={() => navigationStore.openUserProfile(p.username)}
                                    title="View player profile"
                                  >
                                    <ExternalLink size={12} />
                                    <span>Profile</span>
                                  </button>
                                  {!isMe && (
                                    <button
                                      className="rc-btn-sr-add"
                                      onClick={() => handleSendFriendRequest(p.username)}
                                      title="Send Friend Request"
                                    >
                                      <UserPlus size={12} />
                                      <span>Add</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      ) : searchQuery.trim() ? (
                        <div className="rc-search-empty">
                          <Compass size={24} />
                          <span>No players found matching "{searchQuery}".</span>
                        </div>
                      ) : (
                        <div className="rc-search-hint">
                          <span>Type any player's username or URL like <strong>/username</strong> to view their profile.</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* ── Tab: Pending Requests ── */}
                  {alliesTab === 'requests' && (
                    <div className="rc-requests-tab-content">
                      <span className="rc-req-section-lbl">INCOMING REQUESTS</span>
                      {friendsData.received_requests.length === 0 ? (
                        <div className="rc-empty-requests-msg">
                          <span>No pending friend requests received.</span>
                        </div>
                      ) : (
                        <div className="rc-requests-list">
                          {friendsData.received_requests.map((req) => (
                            <div key={req.id} className="rc-req-item-row">
                              <div className="rc-req-user-meta">
                                <span className="rc-req-avi">
                                  {isRenderableAvatar(req.sender_avatar) ? (
                                    <img src={req.sender_avatar} alt={req.sender_username} className="nav-avatar-img" />
                                  ) : (
                                    '♟️'
                                  )}
                                </span>
                                <div>
                                  <span className="rc-req-name">{req.sender_nickname || req.sender_username}</span>
                                  <span className="rc-req-sub">@{req.sender_username} • {req.sender_rating} ELO</span>
                                </div>
                              </div>

                              <div className="rc-req-btn-group">
                                <button
                                  className="rc-btn-accept-pill"
                                  onClick={() => handleRespondRequest(req.id, 'accept')}
                                  title="Accept Friend Request"
                                >
                                  <Check size={12} />
                                  <span>Accept</span>
                                </button>
                                <button
                                  className="rc-btn-decline-pill"
                                  onClick={() => handleRespondRequest(req.id, 'reject')}
                                  title="Decline"
                                >
                                  <UserX size={12} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {friendsData.sent_requests.length > 0 && (
                        <>
                          <span className="rc-req-section-lbl" style={{ marginTop: 12 }}>OUTGOING PENDING REQUESTS</span>
                          <div className="rc-requests-list">
                            {friendsData.sent_requests.map((req) => (
                              <div key={req.id} className="rc-req-item-row rc-req-sent">
                                <div className="rc-req-user-meta">
                                  <span className="rc-req-avi">
                                    {isRenderableAvatar(req.receiver_avatar) ? (
                                      <img src={req.receiver_avatar} alt={req.receiver_username} className="nav-avatar-img" />
                                    ) : (
                                      '♟️'
                                    )}
                                  </span>
                                  <div>
                                    <span className="rc-req-name">{req.receiver_nickname || req.receiver_username}</span>
                                    <span className="rc-req-sub">@{req.receiver_username} • Pending...</span>
                                  </div>
                                </div>
                                <span className="rc-req-waiting-tag">Sent</span>
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* ── Tab: Accepted Friends ── */}
                  {alliesTab === 'allies' && (
                    <div className="rc-allies-tab-content">
                      {friendsData.friends.length > 0 ? (
                        <div className="rc-allies-list">
                          {friendsData.friends.map((friend) => (
                            <div key={friend.id} className="rc-ally-row">
                              <div className="rc-ally-avi-wrap">
                                <span className="rc-ally-avi">
                                  {isRenderableAvatar(friend.avatar) ? (
                                    <img src={friend.avatar} alt={friend.username} className="nav-avatar-img" />
                                  ) : (
                                    '👤'
                                  )}
                                </span>
                                <span className="rc-ally-online-dot" />
                              </div>

                              <div className="rc-ally-details">
                                <div className="rc-ally-name-rating">
                                  <span className="rc-ally-name">{friend.nickname || friend.username}</span>
                                  <span className="rc-ally-rating">{friend.royale_rating || friend.normal_rating} ELO</span>
                                </div>
                                <span className="rc-ally-status-txt">
                                  @{friend.username} • {friend.win_rate}% Winrate
                                </span>
                              </div>

                              <div className="rc-ally-action-cell">
                                <button
                                  className="rc-btn-ally-action rc-btn-duel-small"
                                  onClick={() => navigationStore.openUserProfile(friend.username)}
                                  title="View Profile"
                                >
                                  <ExternalLink size={11} />
                                  <span>Profile</span>
                                </button>
                                <button
                                  className="rc-btn-ally-action rc-btn-watch"
                                  onClick={() => navigationStore.returnToLanding()}
                                  title="Challenge to Match"
                                >
                                  <Swords size={11} />
                                  <span>Play</span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="rc-allies-empty-box">
                          <Users size={28} className="rc-allies-empty-icon" />
                          <p>You have no friends yet. Search for players or share your profile link (for example, <strong>/{user?.username || 'username'}</strong>).</p>
                          <button
                            className="rc-btn-sr-add"
                            onClick={() => setAlliesTab('search')}
                            style={{ margin: '8px auto 0' }}
                          >
                            <Search size={13} />
                            <span>Search Players</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                

              </div>
            </section>
          </>
        )}

      </main>

      {/* ═══════════════ 5. PAGE FOOTER ═════════════════════════════════════ */}
      <footer className="rc-page-footer">
        <div className="rc-footer-left">
          <Crown size={14} className="rc-footer-icon" />
          <span>© {new Date().getFullYear()} Royal Chess. Classic 8×8 &amp; Royale Mode.</span>
        </div>
        <div className="rc-footer-right">
          <span className="rc-footer-status">
            <span className="rc-footer-online-dot" /> Live Matchmaking Ready
          </span>
        </div>
      </footer>

      {/* ═══════════════ 6. GLOBAL RANKINGS MODAL ═══════════════════════ */}
      {showRankingsModal && (
        <div
          className="rc-modal-backdrop"
          onClick={() => navigationStore.openProfilePage('overview')}
        >
          <div className="rc-rankings-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="rc-modal-header">
              <div className="rc-modal-title">
                <Trophy size={20} className="rc-title-gold-icon" />
                <h3>Global Rankings</h3>
              </div>
              <button
                className="rc-modal-close-btn"
                onClick={() => navigationStore.openProfilePage('overview')}
              >
                ✕
              </button>
            </div>

            <div className="rc-modal-body">
              <div className="rc-modal-table-header">
                <span>#</span>
                <span>Player</span>
                <span>ELO</span>
                <span>W / L</span>
                <span>Win Rate</span>
                <span>Matches</span>
              </div>

              <div className="rc-modal-table-rows">
                {leaderboard.length === 0 ? (
                  <div className="rc-empty-requests-msg" style={{ padding: '20px 12px' }}>
                    <span>No ranked players found yet.</span>
                  </div>
                ) : (
                  leaderboard.map((item, idx) => {
                    const rank = idx + 1
                    const isMe = Boolean(user && item.username === user.username)
                    return (
                      <div
                        key={item.id}
                        className={`rc-modal-row ${isMe ? 'rc-modal-row-me' : ''}`}
                      >
                        <div className="rc-modal-rank-col">
                          {rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`}
                        </div>
                        <div className="rc-modal-user-col">
                          <span
                            className="rc-modal-user-name"
                            style={{ cursor: 'pointer' }}
                            onClick={() => navigationStore.openUserProfile(item.username)}
                            title={`View @${item.username}'s profile`}
                          >
                            {item.nickname || item.username}
                            {isMe && <span className="rc-modal-you-tag">YOU</span>}
                          </span>
                          <span className="rc-modal-user-at">@{item.username}</span>
                        </div>
                        <div className="rc-modal-elo-col">{item.rating_elo}</div>
                        <div className="rc-modal-wl-col">
                          <span className="rc-wl-w">{item.wins}W</span> / <span className="rc-wl-l">{item.losses}L</span>
                        </div>
                        <div className="rc-modal-wr-col">{item.win_rate}%</div>
                        <div className="rc-modal-battles-col">{item.total_matches}</div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile App Bottom Navigation */}
      <MobileBottomNav activeTab="profile" />
    </div>
  )
}
