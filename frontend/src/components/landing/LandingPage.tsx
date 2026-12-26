import type { FC } from 'react'
import { useState, useEffect, useMemo } from 'react'
import {
  Crown, Swords, Users, ArrowRight, Zap,
  Trophy, Check, LayoutGrid, Eye,
} from 'lucide-react'
import { GAME_MODES } from '../../state/gameModeConfig'
import type { GameModeId } from '../../state/gameModeConfig'
import { navigationStore } from '../../state/appNavigationStore'
import { useAuthStore } from '../../state/authStore'
import { api } from '../../api/client'
import type { MatchData, FriendsListResponse } from '../../api/client'
import { PvPModeSelectorModal } from './PvPModeSelectorModal'
import { OnlineModeSelectorModal } from '../multiplayer/OnlineModeSelectorModal'
import { multiplayerStore } from '../../state/multiplayerStore'
import { MobileBottomNav } from '../ui/MobileBottomNav'
import { AppHeader } from '../ui/AppHeader'
import { audioEngine } from '../../audio/audioEngine'
import { useEquippedThemeId } from '../3d/themes/themeStore'
import { BUILT_IN_THEMES } from '../3d/themes/registry'
import { swrFetch } from '../../utils/persistentCache'

function isRenderableAvatar(avatar?: string | null): avatar is string {
  return Boolean(
    avatar && (avatar.startsWith('data:image/') || avatar.startsWith('/') || avatar.startsWith('http://') || avatar.startsWith('https://'))
  )
}

export const LandingPage: FC = () => {
  const [isPvPModalOpen, setIsPvPModalOpen] = useState(false)
  const [isOnlineModalOpen, setIsOnlineModalOpen] = useState(false)
  const { user, isAuthenticated } = useAuthStore()

  const [recentMatches, setRecentMatches] = useState<MatchData[]>([])
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)
  const [friends, setFriends] = useState<FriendsListResponse['friends']>([])
  const equippedThemeId = useEquippedThemeId()
  const [previewAttempt, setPreviewAttempt] = useState<{ themeId: string; index: number }>({
    themeId: equippedThemeId,
    index: 0,
  })

  const activeTheme = BUILT_IN_THEMES.find((t) => t.theme_id === equippedThemeId)
  const candidatePreviewUrls = useMemo(() => {
    return activeTheme?.thumbnail_url ? [activeTheme.thumbnail_url] : []
  }, [activeTheme])

  const activeIndex = previewAttempt.themeId === equippedThemeId ? previewAttempt.index : 0
  const loadoutPreviewUrl = candidatePreviewUrls[activeIndex] ?? null

  useEffect(() => {
    if (!isAuthenticated || !user) return
    let cancelled = false
    setIsLoadingHistory(true)

    void swrFetch(
      `match_history_u_${user.id}`,
      () => api.getMatchHistory(),
      {
        ttlMs: 5 * 60 * 1000,
        onData: (data) => {
          if (!cancelled) {
            setRecentMatches(data.filter((m) => m.status === 'completed').slice(0, 5))
            setIsLoadingHistory(false)
          }
        },
        onError: (_err, hasCache) => {
          if (!cancelled) {
            if (!hasCache) setRecentMatches([])
            setIsLoadingHistory(false)
          }
        },
      }
    )

    void swrFetch(
      `friends_list_u_${user.id}`,
      () => api.getFriends(),
      {
        ttlMs: 5 * 60 * 1000,
        onData: (data) => {
          if (!cancelled) setFriends(data.friends.slice(0, 3))
        },
        onError: (_err, hasCache) => {
          if (!cancelled && !hasCache) setFriends([])
        },
      }
    )

    return () => {
      cancelled = true
    }
  }, [isAuthenticated, user?.id])

  const handleModeClick = (modeId: GameModeId) => {
    audioEngine.playButtonClick()
    if (modeId === 'blind') return

    if (modeId === 'pvp_normal' || modeId === 'pvp_royale') {
      setIsPvPModalOpen(true)
      return
    }

    navigationStore.launchGame(modeId)
  }

  const handleStartOnline = () => {
    audioEngine.playButtonClick()
    setIsOnlineModalOpen(true)
  }

  const royaleMode = GAME_MODES.find((m) => m.id === 'royale')
  const normalMode = GAME_MODES.find((m) => m.id === 'normal')

  const royaleElo = isAuthenticated && user ? user.royale_rating : null
  const normalElo = isAuthenticated && user ? user.normal_rating : null
  const totalMatches = isAuthenticated && user ? user.total_matches : 0
  const totalWins = isAuthenticated && user ? user.wins : 0
  const royaleWinsEstimate = isAuthenticated
    ? recentMatches.filter((m) => {
        if (!m.mode.includes('royale') || !user) return false
        const iAmWhite = m.white_player === user.id
        return (iAmWhite && m.winner === 'w') || (!iAmWhite && m.winner === 'b')
      }).length
    : 0

  const dailyMatchesProgress = Math.min(2, totalMatches)
  const dailyWinsProgress = Math.min(1, totalWins)
  const monthlyMatchesProgress = Math.min(10, totalMatches)
  const monthlyRoyaleProgress = Math.min(5, Math.max(royaleWinsEstimate, Math.min(totalWins, 5)))

  const displayFriends = isAuthenticated ? friends : []
  const displayMatches = isAuthenticated ? recentMatches : []

  return (
    <div className="rc-home-screen">
      {/* ═══════════════ 1. TOP NAVIGATION BAR ══════════════════════════ */}
      <AppHeader activePage="home" />

      {/* ═══════════════ 2. MAIN TWO-COLUMN CONTENT ═════════════════════ */}
      <main className="rc-home-main">
        {/* ─────── LEFT COLUMN ─────── */}
        <div className="rc-home-col-left">
          {/* Hero Card */}
          <section className="rc-home-hero-card">
            <div className="rc-home-season-badge">
              <Zap size={13} />
              <span>Season 1 • Arena Ready</span>
            </div>

            <h1 className="rc-home-hero-title">Rule the Board!</h1>

            <p className="rc-home-hero-desc">
              Play classic chess or build your army in Royale Mode. Earn coins, recruit
              powerful pieces, and outsmart your opponent!
            </p>

            <div className="rc-home-hero-ctas">
              <button
                className="rc-home-btn-gold"
                onClick={handleStartOnline}
              >
                <Swords size={18} />
                <span>Find Online Match</span>
              </button>

              <button
                className="rc-home-btn-blue"
                onClick={() => {
                  audioEngine.playButtonClick()
                  setIsPvPModalOpen(true)
                }}
              >
                <Users size={18} />
                <span>Pass &amp; Play</span>
              </button>
            </div>
          </section>

          {/* Ranked Mode Section */}
          <section className="rc-home-ranked-section">
            <h2 className="rc-home-section-heading">Ranked Mode</h2>

            <div className="rc-home-modes-row">
              {/* Royale Mode Card */}
              <div className="rc-home-mode-card">
                <div className="rc-home-mode-top">
                  <div className="rc-home-mode-title-group">
                    <div className="rc-home-mode-icon-box">
                      <LayoutGrid size={18} />
                    </div>
                    <h3 className="rc-home-mode-title">Royale Mode</h3>
                  </div>
                  <span className="rc-home-elo-badge">
                    <Trophy size={13} />
                    <span>{royaleElo !== null ? royaleElo : 'Unranked'}</span>
                  </span>
                </div>

                <p className="rc-home-mode-desc">
                  {royaleMode?.description || 'Play Royale Mode with just a king and 4 coins.'}
                </p>

                <button
                  className="rc-home-mode-btn-primary"
                  onClick={() => handleModeClick('royale')}
                >
                  <span>Start Game</span>
                  <ArrowRight size={15} />
                </button>
              </div>

              {/* Normal Mode Card */}
              <div className="rc-home-mode-card">
                <div className="rc-home-mode-top">
                  <div className="rc-home-mode-title-group">
                    <div className="rc-home-mode-icon-box">
                      <LayoutGrid size={18} />
                    </div>
                    <h3 className="rc-home-mode-title">Normal Mode</h3>
                  </div>
                  <span className="rc-home-elo-badge">
                    <Trophy size={13} />
                    <span>{normalElo !== null ? normalElo : 'Unranked'}</span>
                  </span>
                </div>

                <p className="rc-home-mode-desc">
                  {normalMode?.description || 'Standard 8×8 board, traditional 32 chess pieces, castling, en passant, and promotions.'}
                </p>

                <button
                  className="rc-home-mode-btn-soft"
                  onClick={() => handleModeClick('normal')}
                >
                  <span>Start Game</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            </div>
          </section>

          {/* Unranked Mode Section (Online Only) */}
          <section className="rc-home-ranked-section">
            <h2 className="rc-home-section-heading">Unranked Mode</h2>

            <div className="rc-home-modes-row">
              {/* Unranked Royale Mode */}
              <div className="rc-home-mode-card">
                <div className="rc-home-mode-top">
                  <div className="rc-home-mode-title-group">
                    <div className="rc-home-mode-icon-box">
                      <LayoutGrid size={18} />
                    </div>
                    <h3 className="rc-home-mode-title">Royale Mode</h3>
                  </div>
                </div>

                <p className="rc-home-mode-desc">
                  Play Royale Mode with just a king and 4 coins
                </p>

                <button
                  className="rc-home-mode-btn-primary"
                  onClick={() => {
                    audioEngine.playButtonClick()
                    multiplayerStore.startMatchmaking('unranked_royale')
                  }}
                >
                  <span>Start Game</span>
                  <ArrowRight size={15} />
                </button>
              </div>

              {/* Unranked Normal Mode */}
              <div className="rc-home-mode-card">
                <div className="rc-home-mode-top">
                  <div className="rc-home-mode-title-group">
                    <div className="rc-home-mode-icon-box">
                      <LayoutGrid size={18} />
                    </div>
                    <h3 className="rc-home-mode-title">Normal Mode</h3>
                  </div>
                </div>

                <p className="rc-home-mode-desc">
                  Standard 8×8 board, traditional 32 chess pieces, castling, en passant, and promotions.
                </p>

                <button
                  className="rc-home-mode-btn-soft"
                  onClick={() => {
                    audioEngine.playButtonClick()
                    multiplayerStore.startMatchmaking('unranked_normal')
                  }}
                >
                  <span>Start Game</span>
                  <ArrowRight size={15} />
                </button>
              </div>

              {/* Secret Queen (Online Only - Coming Soon) */}
              <div className="rc-home-mode-card">
                <div className="rc-home-mode-top">
                  <div className="rc-home-mode-title-group">
                    <div className="rc-home-mode-icon-box">
                      <LayoutGrid size={18} />
                    </div>
                    <h3 className="rc-home-mode-title">Secret Queen</h3>
                  </div>
                  <span className="rc-home-elo-badge">
                    <span>Coming Soon</span>
                  </span>
                </div>

                <p className="rc-home-mode-desc">
                  Select any one piece to secretly act as your Queen, hidden from your opponent.
                </p>

                <button
                  className="rc-home-mode-btn-soft"
                  disabled
                  style={{ opacity: 0.6, cursor: 'not-allowed' }}
                >
                  <span>Coming Soon</span>
                </button>
              </div>

              {/* Blind Mode (Online Only - Coming Soon) */}
              <div className="rc-home-mode-card">
                <div className="rc-home-mode-top">
                  <div className="rc-home-mode-title-group">
                    <div className="rc-home-mode-icon-box">
                      <LayoutGrid size={18} />
                    </div>
                    <h3 className="rc-home-mode-title">Blind Mode</h3>
                  </div>
                  <span className="rc-home-elo-badge">
                    <span>Coming Soon</span>
                  </span>
                </div>

                <p className="rc-home-mode-desc">
                  Place your first-row pieces hidden from view; enemy pieces reveal only when nearby.
                </p>

                <button
                  className="rc-home-mode-btn-soft"
                  disabled
                  style={{ opacity: 0.6, cursor: 'not-allowed' }}
                >
                  <span>Coming Soon</span>
                </button>
              </div>
            </div>
          </section>

          {/* Recent Matches Card */}
          <section className="rc-home-matches-card">
            <h2 className="rc-home-card-heading">Recent matches</h2>

            {isAuthenticated && isLoadingHistory && displayMatches.length === 0 ? (
              <div className="rc-home-history-skeleton" role="status" aria-label="Loading recent matches">
                <span className="rc-history-skeleton-label">Loading recent matches…</span>
                {Array.from({ length: 3 }, (_, index) => (
                  <div className="rc-history-skeleton-row" key={index}>
                    <i /><i /><i /><i />
                  </div>
                ))}
              </div>
            ) : displayMatches.length === 0 ? (
              <div className="rc-home-empty-matches">
                <p>
                  {isAuthenticated
                    ? 'No completed matches yet. Start a game to record your match history.'
                    : 'Sign in or start a match to track your recent games and ratings.'}
                </p>
              </div>
            ) : (
              <>
                <div className="rc-home-matches-table-wrap">
                  <table className="rc-home-matches-table">
                    <thead>
                      <tr>
                        <th>MODE</th>
                        <th>PLAYERS</th>
                        <th>RESULTS</th>
                        <th>MOVES</th>
                        <th>DATE</th>
                        <th>WATCH</th>
                      </tr>
                    </thead>
                    <tbody>
                      {displayMatches.map((match) => {
                        const isRoyale = match.mode.includes('royale')
                        const whiteName = match.white_username || match.white_guest_name || 'White'
                        const blackName = match.black_username || match.black_guest_name || 'Black'
                        const whiteScore = match.winner === 'w' ? '1' : match.winner === 'draw' ? '½' : '0'
                        const blackScore = match.winner === 'b' ? '1' : match.winner === 'draw' ? '½' : '0'
                        const formattedDate = match.created_at
                          ? new Date(match.created_at).toISOString().slice(0, 10)
                          : '—'

                        return (
                          <tr key={match.id}>
                            <td className="rc-home-td-mode">
                              {isRoyale ? 'Royale' : 'Normal'}
                            </td>
                            <td className="rc-home-td-players">
                              <span className="rc-home-player-top">{whiteName}</span>
                              <span className="rc-home-player-sub">{blackName}</span>
                            </td>
                            <td className="rc-home-td-results">
                              <span className={match.winner === 'w' ? 'rc-res-win' : 'rc-res-muted'}>
                                {whiteScore}
                              </span>
                              <span className={match.winner === 'b' ? 'rc-res-win' : 'rc-res-muted'}>
                                {blackScore}
                              </span>
                            </td>
                            <td className="rc-home-td-moves">{match.move_count}</td>
                            <td className="rc-home-td-date">{formattedDate}</td>
                            <td>
                              <button
                                type="button"
                                className="rc-home-watch-btn"
                                onClick={() => {
                                  audioEngine.playButtonClick()
                                  navigationStore.openReplayPage(match)
                                }}
                                title="Watch match replay"
                              >
                                <Eye size={13} />
                                <span>Watch</span>
                              </button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile card list for Recent Matches */}
                <div className="rc-home-matches-mobile-list">
                  {displayMatches.map((match) => {
                    const isRoyale = match.mode.includes('royale')
                    const whiteName = match.white_username || match.white_guest_name || 'White'
                    const blackName = match.black_username || match.black_guest_name || 'Black'
                    const resultText =
                      match.winner === 'w' ? '1 - 0' : match.winner === 'b' ? '0 - 1' : match.winner === 'draw' ? '½ - ½' : '—'
                    const formattedDate = match.created_at
                      ? new Date(match.created_at).toISOString().slice(0, 10)
                      : '—'

                    return (
                      <div key={`mob-${match.id}`} className="rc-home-match-mobile-card">
                        <div className="rc-hmm-info">
                          <span className="rc-hmm-meta">
                            <strong>{isRoyale ? 'Royale' : 'Normal'}</strong> • {formattedDate}
                          </span>
                          <span className="rc-hmm-players">
                            <strong>{whiteName}</strong> vs <strong>{blackName}</strong>
                          </span>
                          <span className="rc-hmm-score">
                            <span className="rc-res-win">{resultText}</span> • {match.move_count} moves
                          </span>
                        </div>
                        <button
                          type="button"
                          className="rc-home-watch-btn"
                          onClick={() => {
                            audioEngine.playButtonClick()
                            navigationStore.openReplayPage(match)
                          }}
                        >
                          <Eye size={13} />
                          <span>Watch</span>
                        </button>
                      </div>
                    )
                  })}
                </div>
              </>
            )}
          </section>
        </div>

        {/* ─────── RIGHT COLUMN ─────── */}
        <aside className="rc-home-col-right">
          {/* Active Loadout */}
          <section className="rc-home-loadout-section">
            <div className="rc-home-loadout-header">
              <h2 className="rc-home-section-heading">Active Loadout</h2>
              <button
                className="rc-home-customize-link"
                onClick={() => {
                  audioEngine.playButtonClick()
                  navigationStore.openSettingsPage('theme')
                }}
              >
                Customize
              </button>
            </div>

            <div className="rc-home-loadout-preview">
              {loadoutPreviewUrl ? (
                <div className="rc-home-loadout-image-frame">
                  <img
                    src={loadoutPreviewUrl}
                    alt={activeTheme?.name || equippedThemeId}
                    className="rc-home-loadout-img"
                    onError={() =>
                      setPreviewAttempt({ themeId: equippedThemeId, index: activeIndex + 1 })
                    }
                  />
                </div>
              ) : (
                <div className="rc-home-loadout-board-art" aria-hidden="true">
                  <div className="rc-loadout-sq light" />
                  <div className="rc-loadout-sq dark" />
                  <div className="rc-loadout-sq dark" />
                  <div className="rc-loadout-sq light" />
                  <Crown size={28} className="rc-loadout-emblem" />
                </div>
              )}
              <div className="rc-home-loadout-caption">
                <span className="rc-home-loadout-name">{activeTheme?.name || equippedThemeId}</span>
                <span className="rc-home-equipped-pill">Equipped</span>
                <span className="rc-home-loadout-sub">3D Arena &amp; Piece Set</span>
              </div>
            </div>
          </section>

          {/* Daily Quests */}
          <section className="rc-home-quest-card">
            <div className="rc-home-quest-header">
              <h3 className="rc-home-card-heading">Daily Quests</h3>
              <span className="rc-home-quest-check" aria-hidden="true">
                <Check size={13} strokeWidth={3} />
              </span>
            </div>

            <div className="rc-home-quest-list">
              <div className="rc-home-quest-item">
                <div className="rc-home-quest-row">
                  <span className="rc-home-quest-label">
                    Play 2 Matches ({dailyMatchesProgress}/2)
                  </span>
                  <span className="rc-home-quest-reward">+50 Coins</span>
                </div>
                <div className="rc-home-progress-track">
                  <div
                    className="rc-home-progress-fill gold"
                    style={{ width: `${(dailyMatchesProgress / 2) * 100}%` }}
                  />
                </div>
              </div>

              <div className="rc-home-quest-item">
                <div className="rc-home-quest-row">
                  <span className="rc-home-quest-label">
                    Win 1 Match ({dailyWinsProgress}/1)
                  </span>
                  <span className="rc-home-quest-reward">+25 Coins</span>
                </div>
                <div className="rc-home-progress-track">
                  <div
                    className="rc-home-progress-fill blue"
                    style={{ width: `${(dailyWinsProgress / 1) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Monthly Quests */}
          <section className="rc-home-quest-card">
            <div className="rc-home-quest-header">
              <h3 className="rc-home-card-heading">Monthly Quests</h3>
              <span className="rc-home-quest-check" aria-hidden="true">
                <Check size={13} strokeWidth={3} />
              </span>
            </div>

            <div className="rc-home-quest-list">
              <div className="rc-home-quest-item">
                <div className="rc-home-quest-row">
                  <span className="rc-home-quest-label">
                    Play 10 Matches ({monthlyMatchesProgress}/10)
                  </span>
                  <span className="rc-home-quest-reward">+150 Coins</span>
                </div>
                <div className="rc-home-progress-track">
                  <div
                    className="rc-home-progress-fill gold"
                    style={{ width: `${(monthlyMatchesProgress / 10) * 100}%` }}
                  />
                </div>
              </div>

              <div className="rc-home-quest-item">
                <div className="rc-home-quest-row">
                  <span className="rc-home-quest-label">
                    Win 5 Ranked Games ({monthlyRoyaleProgress}/5)
                  </span>
                  <span className="rc-home-quest-reward">+100 Coins</span>
                </div>
                <div className="rc-home-progress-track">
                  <div
                    className="rc-home-progress-fill blue"
                    style={{ width: `${(monthlyRoyaleProgress / 5) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Friends Card */}
          <section className="rc-home-friends-card">
            <h3 className="rc-home-friends-title">Friends</h3>

            {displayFriends.length === 0 ? (
              <div className="rc-home-friends-empty">
                <p>
                  {isAuthenticated
                    ? 'No friends added yet. Search for players to add them!'
                    : 'Sign in to add friends and challenge them directly.'}
                </p>
              </div>
            ) : (
              <div className="rc-home-friends-list">
                {displayFriends.map((friend) => (
                  <div key={friend.id} className="rc-home-friend-row">
                    <div className="rc-home-friend-info">
                      <div className="rc-home-friend-avi">
                        {isRenderableAvatar(friend.avatar) ? (
                          <img src={friend.avatar} alt={friend.nickname || friend.username} />
                        ) : (
                          (friend.nickname || friend.username).charAt(0).toUpperCase()
                        )}
                        <span className="rc-home-friend-dot" />
                      </div>
                      <div className="rc-home-friend-meta">
                        <span className="rc-home-friend-name">{friend.nickname || friend.username}</span>
                        <span className="rc-home-friend-elo">
                          {friend.royale_rating || friend.normal_rating} elo
                        </span>
                      </div>
                    </div>

                    <div className="rc-home-friend-actions">
                      <button
                        className="rc-home-friend-btn-profile"
                        onClick={() => navigationStore.openUserProfile(friend.username)}
                      >
                        Profile
                      </button>
                      <button
                        className="rc-home-friend-btn-play"
                        onClick={handleStartOnline}
                      >
                        Play
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              className="rc-home-view-all-btn"
              onClick={() => {
                audioEngine.playButtonClick()
                if (isAuthenticated && user) {
                  navigationStore.openProfilePage('overview', user.username)
                } else {
                  navigationStore.openProfilePage()
                }
              }}
            >
              <span>View all</span>
              <ArrowRight size={14} />
            </button>
          </section>
        </aside>
      </main>

      {/* Bottom Skyline Silhouettes (decorative, matches mockup) */}
      <div className="rc-home-skyline-left" aria-hidden="true">
        <span className="rc-sky-bar b1" />
        <span className="rc-sky-bar b2" />
        <span className="rc-sky-bar b3" />
        <span className="rc-sky-bar b4" />
      </div>
      <div className="rc-home-skyline-right" aria-hidden="true">
        <span className="rc-sky-bar b4" />
        <span className="rc-sky-bar b3" />
        <span className="rc-sky-bar b2" />
        <span className="rc-sky-bar b1" />
      </div>

      {/* 3. Person to Person Modal */}
      <PvPModeSelectorModal
        isOpen={isPvPModalOpen}
        onClose={() => setIsPvPModalOpen(false)}
      />

      {/* 4. Online Multiplayer Mode Selector Modal */}
      <OnlineModeSelectorModal
        isOpen={isOnlineModalOpen}
        onClose={() => setIsOnlineModalOpen(false)}
      />

      {/* Mobile App Bottom Navigation */}
      <MobileBottomNav activeTab="play" />
    </div>
  )
}
