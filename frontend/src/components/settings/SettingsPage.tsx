import type { FC } from 'react'
import { useState, useEffect, useRef } from 'react'
import {
  Crown, Trophy, Bell,
  User, Palette, Volume2, Timer, Shield, Check, CheckCircle2,
  Upload, ChevronDown
} from 'lucide-react'
import { useAuthStore, authStore } from '../../state/authStore'
import { navigationStore, useNavigationStore } from '../../state/appNavigationStore'
import { audioSettingsStore, useAudioSettings } from '../../audio/audioSettingsStore'
import { audioEngine } from '../../audio/audioEngine'
import { api } from '../../api/client'
import { getEquippedThemeId, setEquippedThemeId } from '../3d/themes/themeStore'
import { boardStore } from '../../state/boardStore'
import { networkStore } from '../../state/networkStore'
import { offlineQueueStore } from '../../state/offlineQueueStore'
import { BUILT_IN_THEMES } from '../3d/themes/registry'
import type { ThemeCatalogItem } from '../3d/themes/types'
import { MobileBottomNav } from '../ui/MobileBottomNav'
import { AppHeader } from '../ui/AppHeader'

type SettingsTab = 'profile' | 'theme' | 'audio' | 'gameplay' | 'account' | 'notifications'

interface SavedUserSettings {
  selectedPortrait?: string
  honorificTitle?: string
  playerBio?: string
  homeFlag?: string
  discordTag?: string
  twitchUrl?: string
  twitterHandle?: string
  boardTheme?: string
  pieceCarving?: string
  uiHue?: string
  contrastDepth?: number
  sfxLibrary?: string
  checkAlarm?: boolean
  lowClockChime?: boolean
  autoQueen?: boolean
  preMoves?: boolean
  highlightLegal?: boolean
  clickConfirmation?: boolean
  cameraMode?: 'locked' | 'free' | 'topDown'
  notifFriendReq?: boolean
  notifMatchInvite?: boolean
  notifSound?: boolean
}

function isRenderableAvatar(avatar?: string | null): avatar is string {
  return Boolean(
    avatar && (avatar.startsWith('data:image/') || avatar.startsWith('/') || avatar.startsWith('http://') || avatar.startsWith('https://'))
  )
}

function loadSavedSettings(): SavedUserSettings {
  try {
    const saved = localStorage.getItem('rc_user_settings')
    return saved ? (JSON.parse(saved) as SavedUserSettings) : {}
  } catch {
    return {}
  }
}

export const SettingsPage: FC = () => {
  const { user, isAuthenticated } = useAuthStore()
  const { settingsTab = 'profile' } = useNavigationStore()
  const activeTab = settingsTab
  const audioSettings = useAudioSettings()

  const fileInputRef = useRef<HTMLInputElement>(null)
  const toastTimerRef = useRef<number | null>(null)
  const [savedInitial] = useState<SavedUserSettings>(() => loadSavedSettings())

  // Form states
  const [draftAvatar, setDraftAvatar] = useState<string | null>(null)
  const [draftDisplayName, setDraftDisplayName] = useState<string | null>(null)
  const [honorificTitle, setHonorificTitle] = useState(savedInitial.honorificTitle || 'Grandmaster II')
  const [playerBio, setPlayerBio] = useState(
    savedInitial.playerBio || 'Chess tactician • Royale Mode enthusiast • Playing tactical chess games.'
  )
  const [homeFlag, setHomeFlag] = useState(savedInitial.homeFlag || 'IN India')
  const [flagshipSkin] = useState('Golden Crown Crest')
  const [discordTag, setDiscordTag] = useState(savedInitial.discordTag || '')
  const [twitchUrl, setTwitchUrl] = useState(savedInitial.twitchUrl || '')
  const [twitterHandle, setTwitterHandle] = useState(savedInitial.twitterHandle || '')

  // Theme states
  const [draftTheme, setDraftTheme] = useState<string | null>(null)
  const [themeCatalog, setThemeCatalog] = useState<{ userId: number; items: ThemeCatalogItem[]; error?: string } | null>(null)
  const [catalogAttempt, setCatalogAttempt] = useState(0)
  useEffect(() => {
    if (!isAuthenticated || !user?.id) return
    let cancelled = false
    api.getThemeCatalog().then((items) => {
      if (!cancelled) setThemeCatalog({ userId: user.id, items })
    }).catch(() => {
      if (!cancelled) setThemeCatalog({ userId: user.id, items: [], error: 'Could not load theme ownership.' })
    })
    return () => { cancelled = true }
  }, [isAuthenticated, user?.id, catalogAttempt])
  const currentCatalog = themeCatalog?.userId === user?.id ? themeCatalog : null
  const [uiHue, setUiHue] = useState(savedInitial.uiHue || 'gold')
  const [contrastDepth, setContrastDepth] = useState(savedInitial.contrastDepth ?? 92)

  // Live-derived values from user profile unless player made local edits
  const cachedAvatar = typeof localStorage !== 'undefined' ? localStorage.getItem('rc_user_avatar') : null
  const avatarImage =
    draftAvatar ??
    (isRenderableAvatar(user?.avatar)
      ? user.avatar
      : isRenderableAvatar(cachedAvatar)
        ? cachedAvatar
        : '/admiral-avatar.png')
  const displayName = draftDisplayName ?? (user?.nickname || user?.username || 'Player')
  const equippedTheme = draftTheme ?? (user?.equipped_theme_id || getEquippedThemeId())

  // Audio states
  const [masterVol, setMasterVol] = useState(Math.round(audioSettings.masterVolume * 100))
  const [sfxVol, setSfxVol] = useState(Math.round(audioSettings.sfxVolume * 100))
  const [sfxLibrary, setSfxLibrary] = useState(savedInitial.sfxLibrary || 'classic_wood')
  const [checkAlarm, setCheckAlarm] = useState(savedInitial.checkAlarm ?? true)
  const [lowClockChime, setLowClockChime] = useState(savedInitial.lowClockChime ?? true)

  // Gameplay states
  const [autoQueen, setAutoQueen] = useState(savedInitial.autoQueen ?? false)
  const [preMoves, setPreMoves] = useState(savedInitial.preMoves ?? true)
  const [highlightLegal, setHighlightLegal] = useState(savedInitial.highlightLegal ?? true)
  const [clickConfirmation, setClickConfirmation] = useState(savedInitial.clickConfirmation ?? false)
  const [cameraMode, setCameraMode] = useState<'locked' | 'free' | 'topDown'>(
    savedInitial.cameraMode === 'free' || savedInitial.cameraMode === 'topDown' ? savedInitial.cameraMode : 'locked'
  )

  // Notifications states
  const [notifFriendReq, setNotifFriendReq] = useState(savedInitial.notifFriendReq ?? true)
  const [notifMatchInvite, setNotifMatchInvite] = useState(savedInitial.notifMatchInvite ?? true)
  const [notifSound, setNotifSound] = useState(savedInitial.notifSound ?? true)

  // Feedback toast
  const [toastMsg, setToastMsg] = useState<string | null>(null)

  const [savedPrefsSnapshot, setSavedPrefsSnapshot] = useState<string>(() =>
    JSON.stringify({
      honorificTitle,
      playerBio,
      homeFlag,
      discordTag,
      twitchUrl,
      twitterHandle,
      uiHue,
      contrastDepth,
      masterVol,
      sfxVol,
      sfxLibrary,
      checkAlarm,
      lowClockChime,
      autoQueen,
      preMoves,
      highlightLegal,
      clickConfirmation,
      cameraMode,
      notifFriendReq,
      notifMatchInvite,
      notifSound,
    })
  )

  const currentPrefsSnapshot = JSON.stringify({
    honorificTitle,
    playerBio,
    homeFlag,
    discordTag,
    twitchUrl,
    twitterHandle,
    uiHue,
    contrastDepth,
    masterVol,
    sfxVol,
    sfxLibrary,
    checkAlarm,
    lowClockChime,
    autoQueen,
    preMoves,
    highlightLegal,
    clickConfirmation,
    cameraMode,
    notifFriendReq,
    notifMatchInvite,
    notifSound,
  })

  const hasChanges =
    draftAvatar !== null ||
    draftDisplayName !== null ||
    draftTheme !== null ||
    currentPrefsSnapshot !== savedPrefsSnapshot

  const showToast = (msg: string, duration = 3500) => {
    setToastMsg(msg)
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), duration)
  }

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    }
  }, [])

  // Trigger file selection for profile picture upload
  const handleTriggerUpload = () => {
    fileInputRef.current?.click()
  }

  // Handle image upload and client-side resize
  const handleAvatarFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.size > 4 * 1024 * 1024) {
      showToast('Image exceeds 4MB limit.', 3000)
      return
    }

    const reader = new FileReader()
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string
      if (!dataUrl) return

      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        const MAX_SIZE = 256
        let width = img.width
        let height = img.height

        if (width > height) {
          if (width > MAX_SIZE) {
            height = Math.round((height * MAX_SIZE) / width)
            width = MAX_SIZE
          }
        } else {
          if (height > MAX_SIZE) {
            width = Math.round((width * MAX_SIZE) / height)
            height = MAX_SIZE
          }
        }

        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height)
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.85)
          setDraftAvatar(compressedDataUrl)
          showToast('Custom profile picture uploaded! Click Save to apply.')
        }
      }
      img.src = dataUrl
    }
    reader.readAsDataURL(file)
  }

  const handleUseDefaultAvatar = () => {
    audioEngine.playButtonClick()
    setDraftAvatar('/admiral-avatar.png')
    showToast('Default profile picture selected! Click Save to apply.')
  }

  // Handle saving changes
  const handleSaveChanges = async () => {
    audioEngine.playButtonClick()
    const settingsPayload = {
      avatarImage,
      displayName,
      honorificTitle,
      playerBio,
      homeFlag,
      flagshipSkin,
      discordTag,
      twitchUrl,
      twitterHandle,
      uiHue,
      contrastDepth,
      masterVol,
      sfxVol,
      sfxLibrary,
      checkAlarm,
      lowClockChime,
      autoQueen,
      preMoves,
      highlightLegal,
      clickConfirmation,
      cameraMode,
      notifFriendReq,
      notifMatchInvite,
      notifSound,
    }

    try {
      localStorage.setItem('rc_user_settings', JSON.stringify(settingsPayload))
      localStorage.setItem('rc_user_avatar', avatarImage)

      audioSettingsStore.setVolume(masterVol / 100)
      audioSettingsStore.setSfxVolume(sfxVol / 100)

      if (isAuthenticated && user) {
        const profilePayload = {
          nickname: displayName.trim(),
          avatar: avatarImage,
          equipped_theme_id: equippedTheme,
        }
        if (!networkStore.getState().isOnline) {
          authStore.updateUser({ ...user, ...profilePayload })
          offlineQueueStore.enqueue('profile_update', profilePayload)
          setEquippedThemeId(equippedTheme)
          boardStore.setCameraMode(cameraMode)
          setSavedPrefsSnapshot(currentPrefsSnapshot)
          setDraftAvatar(null)
          setDraftDisplayName(null)
          setDraftTheme(null)
          showToast('Saved locally — will sync when online')
          return
        }
        const updatedProfile = await api.updateProfile(profilePayload)
        authStore.updateUser(updatedProfile)
      }

      setEquippedThemeId(equippedTheme)
      boardStore.setCameraMode(cameraMode)

      setSavedPrefsSnapshot(currentPrefsSnapshot)
      setDraftAvatar(null)
      setDraftDisplayName(null)
      setDraftTheme(null)
      showToast('Settings saved successfully!')
    } catch {
      showToast('Failed to save settings.')
    }
  }

  // Handle discarding changes
  const handleDiscard = () => {
    audioEngine.playButtonClick()
    setDraftAvatar(null)
    setDraftDisplayName(null)
    setDraftTheme(null)
    try {
      const snap = JSON.parse(savedPrefsSnapshot) as Record<string, unknown>
      setHonorificTitle((snap.honorificTitle as string) || 'Grandmaster II')
      setPlayerBio((snap.playerBio as string) || '')
      setHomeFlag((snap.homeFlag as string) || 'IN India')
      setDiscordTag((snap.discordTag as string) || '')
      setTwitchUrl((snap.twitchUrl as string) || '')
      setTwitterHandle((snap.twitterHandle as string) || '')
      setUiHue((snap.uiHue as string) || 'gold')
      setContrastDepth((snap.contrastDepth as number) ?? 92)
      const mv = (snap.masterVol as number) ?? 70
      const sv = (snap.sfxVol as number) ?? 80
      setMasterVol(mv)
      setSfxVol(sv)
      audioSettingsStore.setVolume(mv / 100)
      audioSettingsStore.setSfxVolume(sv / 100)
      setSfxLibrary((snap.sfxLibrary as string) || 'classic_wood')
      setCheckAlarm((snap.checkAlarm as boolean) ?? true)
      setLowClockChime((snap.lowClockChime as boolean) ?? true)
      setAutoQueen((snap.autoQueen as boolean) ?? false)
      setPreMoves((snap.preMoves as boolean) ?? true)
      setHighlightLegal((snap.highlightLegal as boolean) ?? true)
      setClickConfirmation((snap.clickConfirmation as boolean) ?? false)
      const cm = snap.cameraMode === 'free' || snap.cameraMode === 'topDown' ? snap.cameraMode : 'locked'
      setCameraMode(cm)
      boardStore.setCameraMode(cm)
      setNotifFriendReq((snap.notifFriendReq as boolean) ?? true)
      setNotifMatchInvite((snap.notifMatchInvite as boolean) ?? true)
      setNotifSound((snap.notifSound as boolean) ?? true)
    } catch {
      // ignore
    }
    showToast('Changes reverted.', 2500)
  }

  const handleTabChange = (tab: SettingsTab) => {
    audioEngine.playButtonClick()
    navigationStore.openSettingsPage(tab)
  }

  const currentElo = user?.royale_rating || user?.normal_rating || user?.rating_elo || 0
  const nextTier = Math.max(500, Math.ceil((currentElo + 1) / 500) * 500)
  const tierProgress = Math.min(100, Math.round(((currentElo % 500) / 500) * 100))
  const rankTierName =
    currentElo >= 2000 ? 'Grandmaster'
    : currentElo >= 1500 ? 'Master'
    : currentElo >= 1000 ? 'Expert'
    : currentElo >= 500 ? 'Tactician'
    : 'Challenger'

  return (
    <div className="rc-settings-screen">
      {/* ═══════════════ SHARED TOP HEADER ═══════════════ */}
      <AppHeader activePage="settings" />

      {/* ═══════════════ SUB-HEADER BAR ═══════════════ */}
      <div className="rc-settings-subbar">
        <div className="rc-subbar-titles">
          <span className="rc-subbar-tag">PLAYER SETTINGS</span>
          <h2 className="rc-subbar-heading">Account Settings</h2>
        </div>
        {hasChanges && (
          <div className="rc-subbar-actions">
            <button className="rc-btn-discard" onClick={handleDiscard}>
              Discard
            </button>
            <button className="rc-btn-save-gold" onClick={handleSaveChanges}>
              <Check size={16} />
              <span>Save Changes</span>
            </button>
          </div>
        )}
      </div>

      {/* Action Toast */}
      {toastMsg && (
        <div className="rc-toast-banner" style={{ margin: '12px auto', maxWidth: 1180 }}>
          <CheckCircle2 size={16} />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* ═══════════════ MAIN TWO-COLUMN BODY ═══════════════ */}
      <main className="rc-settings-main-wrap">
        <div className="rc-settings-grid">

          {/* ────── LEFT SIDEBAR NAVIGATION ────── */}
          <aside className="rc-settings-sidebar">
            <nav className="rc-settings-nav-list">
              <button
                className={`rc-snav-btn ${activeTab === 'profile' ? 'active' : ''}`}
                onClick={() => handleTabChange('profile')}
              >
                <div className="rc-snav-left">
                  <User size={16} />
                  <span>Profile &amp; Identity</span>
                </div>
                {activeTab === 'profile' && <span className="rc-snav-dot-gold" />}
              </button>

              <button
                className={`rc-snav-btn ${activeTab === 'theme' ? 'active' : ''}`}
                onClick={() => handleTabChange('theme')}
              >
                <div className="rc-snav-left">
                  <Palette size={16} />
                  <span>Theme &amp; Board</span>
                </div>
                <span className="rc-snav-badge-pill">4 New</span>
              </button>

              <button
                className={`rc-snav-btn ${activeTab === 'audio' ? 'active' : ''}`}
                onClick={() => handleTabChange('audio')}
              >
                <div className="rc-snav-left">
                  <Volume2 size={16} />
                  <span>Audio &amp; Sound FX</span>
                </div>
              </button>

              <button
                className={`rc-snav-btn ${activeTab === 'gameplay' ? 'active' : ''}`}
                onClick={() => handleTabChange('gameplay')}
              >
                <div className="rc-snav-left">
                  <Timer size={16} />
                  <span>Gameplay &amp; Clocks</span>
                </div>
              </button>

              <button
                className={`rc-snav-btn ${activeTab === 'account' ? 'active' : ''}`}
                onClick={() => handleTabChange('account')}
              >
                <div className="rc-snav-left">
                  <Shield size={16} />
                  <span>Account &amp; Security</span>
                </div>
                <span className="rc-snav-dot-green" />
              </button>

              <button
                className={`rc-snav-btn ${activeTab === 'notifications' ? 'active' : ''}`}
                onClick={() => handleTabChange('notifications')}
              >
                <div className="rc-snav-left">
                  <Bell size={16} />
                  <span>Notifications</span>
                </div>
              </button>
            </nav>

            {/* Bottom Rank Card */}
            <div className="rc-armory-rank-box">
              <div className="rc-arb-header">
                <span className="rc-arb-title">RATING &amp; RANK</span>
                <Trophy size={14} className="rc-arb-icon" />
              </div>

              <div className="rc-arb-rank-row">
                <div className="rc-arb-rank-icon"><Crown size={18} /></div>
                <div>
                  <h4 className="rc-arb-rank-name">{rankTierName}</h4>
                  <span className="rc-arb-rank-sub">
                    ELO: {currentElo.toLocaleString()} {user?.global_rank ? `• #${user.global_rank}` : ''}
                  </span>
                </div>
              </div>

              <div className="rc-arb-progress-track">
                <div className="rc-arb-progress-fill" style={{ width: `${tierProgress}%` }} />
              </div>
              <span className="rc-arb-tier-next">{Math.max(0, nextTier - currentElo)} ELO to reach {nextTier}</span>
            </div>
          </aside>

          {/* ────── RIGHT CONTENT PANEL ────── */}
          <section className="rc-settings-content">

            {/* ════ TAB 1: PROFILE & IDENTITY ════ */}
            <div className={`rc-settings-tab-pane ${activeTab === 'profile' ? 'is-active-tab' : ''}`}>

                {/* Card 1: Avatar */}
                <div className="rc-pane-card">
                  <h3 className="rc-pane-title">Profile Picture &amp; Avatar</h3>
                  <p className="rc-pane-sub">
                    Upload a custom profile picture or use the default avatar.
                  </p>

                  <div className="rc-avatar-config-row">
                    {/* Active preview */}
                    <div className="rc-active-avatar-wrap">
                      <img
                        src={isRenderableAvatar(avatarImage) ? avatarImage : '/admiral-avatar.png'}
                        alt="Profile"
                        className="rc-active-avi-img"
                        onError={() => setDraftAvatar('/admiral-avatar.png')}
                      />
                      <span className="rc-avi-active-tag">ACTIVE</span>
                    </div>

                    <input
                      type="file"
                      ref={fileInputRef}
                      accept="image/png, image/jpeg, image/webp"
                      style={{ display: 'none' }}
                      onChange={handleAvatarFileUpload}
                    />

                    <div className="rc-avi-config-controls">
                      <div className="rc-avi-btn-row">
                        <button className="rc-btn-gold-pill" onClick={handleTriggerUpload}>
                          <Upload size={14} />
                          <span>Upload Custom</span>
                        </button>
                        <button className="rc-btn-outline-pill" onClick={handleUseDefaultAvatar}>
                          <Crown size={14} />
                          <span>Use Default</span>
                        </button>
                        <span className="rc-avi-limit-txt">Max 4MB (PNG, JPG, WEBP)</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card 2: Captains Identity & Credentials */}
                <div className="rc-pane-card">
                  <h3 className="rc-pane-title">Profile &amp; Identity</h3>

                  <div className="rc-fields-two-col">
                    <div className="rc-field-group">
                      <label className="rc-field-label">DISPLAY NAME</label>
                      <div className="rc-input-with-icon">
                        <input
                          type="text"
                          value={displayName}
                          onChange={(e) => setDraftDisplayName(e.target.value)}
                          className="rc-pane-input"
                        />
                        <CheckCircle2 size={15} className="rc-input-check-icon" />
                      </div>
                      <span className="rc-field-hint">Visible in global lobbies and leaderboards.</span>
                    </div>
      
                  </div>

                  {/* Player Bio */}
                  <div className="rc-field-group" style={{ marginTop: 14 }}>
                    <div className="rc-label-with-count">
                      <label className="rc-field-label">PLAYER BIO</label>
                      <span className="rc-char-counter">{playerBio.length} / 240 chars</span>
                    </div>
                    <textarea
                      value={playerBio}
                      onChange={(e) => setPlayerBio(e.target.value.slice(0, 240))}
                      rows={3}
                      className="rc-pane-textarea"
                    />
                  </div>

                  <div className="rc-fields-two-col" style={{ marginTop: 14 }}>
                    <div className="rc-field-group">
                      <label className="rc-field-label">COUNTRY / REGION</label>
                      <div className="rc-select-wrap">
                        <select
                          value={homeFlag}
                          onChange={(e) => setHomeFlag(e.target.value)}
                          className="rc-pane-select"
                        >
                          <option>NP Nepal</option>
                          <option>IN India</option>
                          <option>US United States</option>
                          <option>GB United Kingdom</option>
                          <option>JP Japan</option>
                          <option>CA Canada</option>
                        </select>
                        <ChevronDown size={14} className="rc-select-chevron" />
                      </div>
                    </div>
                  </div>

                  {/* Social Links */}
                  <div className="rc-field-group" style={{ marginTop: 14 }}>
                    <label className="rc-field-label">SOCIAL LINKS</label>
                    <div className="rc-socials-grid">
                      <div className="rc-social-input-wrap">
                        <span className="rc-social-prefix">D</span>
                        <input
                          type="text"
                          value={discordTag}
                          onChange={(e) => setDiscordTag(e.target.value)}
                          className="rc-social-input"
                          placeholder="Discord / Tag"
                        />
                      </div>
                      <div className="rc-social-input-wrap">
                        <span className="rc-social-prefix">T</span>
                        <input
                          type="text"
                          value={twitchUrl}
                          onChange={(e) => setTwitchUrl(e.target.value)}
                          className="rc-social-input"
                          placeholder="Twitch channel"
                        />
                      </div>
                      <div className="rc-social-input-wrap">
                        <span className="rc-social-prefix">𝕏</span>
                        <input
                          type="text"
                          value={twitterHandle}
                          onChange={(e) => setTwitterHandle(e.target.value)}
                          className="rc-social-input"
                          placeholder="X handle"
                        />
                      </div>
                    </div>
                  </div>
                </div>

              </div>

            {/* ════ TAB 2: THEME & BOARD ════ */}
            <div className={`rc-settings-tab-pane ${activeTab === 'theme' ? 'is-active-tab' : ''}`}>
                <div className="rc-pane-card">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                    <div>
                      <h3 className="rc-pane-title">Theme &amp; Board Appearance</h3>
                      <p className="rc-pane-sub">
                        Choose your 3D board &amp; piece theme and UI accent.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.playButtonClick()
                        navigationStore.openShopPage()
                      }}
                      style={{
                        background: '#1d4ed8',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: 10,
                        padding: '8px 16px',
                        fontSize: 13,
                        fontWeight: 800,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      Find More
                    </button>
                  </div>

                  <span className="rc-avi-section-lbl" style={{ marginTop: 14 }}>THEMES</span>
                  <div className="rc-board-themes-grid">
                    {BUILT_IN_THEMES.filter((theme) => theme.is_active).map((theme) => {
                      const catalogItem = currentCatalog?.items.find((item) => item.theme_id === theme.theme_id)
                      const canEquip = isAuthenticated ? Boolean(catalogItem?.owned) : theme.is_starter
                      return (
                      <button
                        type="button"
                        key={theme.theme_id}
                        disabled={!canEquip}
                        className={`rc-board-theme-card ${equippedTheme === theme.theme_id ? 'selected' : ''}`}
                        onClick={() => {
                          audioEngine.playButtonClick()
                          setDraftTheme(theme.theme_id)
                        }}
                      >
                        <h5 className="rc-btheme-name">{theme.name}</h5>
                        <img src={theme.thumbnail_url} alt={theme.name} className="rc-btheme-preview" />
                        <span className="rc-btheme-desc">{theme.description || 'Use the built-in 3D pieces.'}</span>
                        <span className="rc-btheme-desc">{catalogItem?.rarity || theme.rarity} · {canEquip ? 'Available' : 'Locked'}</span>
                        {equippedTheme === theme.theme_id && <span className="rc-board-active-tag">Selected</span>}
                      </button>
                      )
                    })}
                  </div>
                  {isAuthenticated && currentCatalog?.error && (
                    <p>{currentCatalog.error} <button type="button" onClick={() => {
                      setThemeCatalog(null)
                      setCatalogAttempt((attempt) => attempt + 1)
                    }}>Retry</button></p>
                  )}

                  
                </div>
              </div>

            {/* ════ TAB 3: AUDIO & SOUND FX ════ */}
            <div className={`rc-settings-tab-pane ${activeTab === 'audio' ? 'is-active-tab' : ''}`}>
                <div className="rc-pane-card">
                  <h3 className="rc-pane-title">Audio &amp; Sound Effects</h3>
                  <p className="rc-pane-sub">
                    Configure master volume and move sound effects.
                  </p>

                  <div className="rc-audio-sliders-list" style={{ marginTop: 14 }}>
                    <div className="rc-slider-row">
                      <div className="rc-slider-label-row">
                        <span className="rc-sl-label">Master Volume</span>
                        <span className="rc-sl-val">{masterVol}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={masterVol}
                        onChange={(e) => {
                          const v = Number(e.target.value)
                          setMasterVol(v)
                          audioSettingsStore.setVolume(v / 100)
                        }}
                        onMouseUp={() => audioEngine.playMove()}
                        onTouchEnd={() => audioEngine.playMove()}
                        className="rc-pane-slider rc-slider-gold"
                      />
                    </div>

                    <div className="rc-slider-row">
                      <div className="rc-slider-label-row">
                        <span className="rc-sl-label">Move &amp; Capture Sound Effects</span>
                        <span className="rc-sl-val">{sfxVol}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={sfxVol}
                        onChange={(e) => {
                          const v = Number(e.target.value)
                          setSfxVol(v)
                          audioSettingsStore.setSfxVolume(v / 100)
                        }}
                        onMouseUp={() => audioEngine.playMove()}
                        onTouchEnd={() => audioEngine.playMove()}
                        className="rc-pane-slider rc-slider-green"
                      />
                    </div>
                  </div>

                  <div className="rc-field-group" style={{ marginTop: 16 }}>
                    <label className="rc-field-label">SOUND EFFECTS PACK</label>
                    <div className="rc-select-wrap">
                      <select
                        value={sfxLibrary}
                        onChange={(e) => {
                          setSfxLibrary(e.target.value)
                          audioEngine.playCapture()
                        }}
                        className="rc-pane-select"
                      >
                        <option value="classic_wood">Classic Wooden Pieces</option>
                        <option value="naval_cannonade">Arcade &amp; Impact</option>
                        <option value="heavy_stone">Heavy Stone &amp; Marble</option>
                      </select>
                      <ChevronDown size={14} className="rc-select-chevron" />
                    </div>
                  </div>

                  {/* Audio Toggles */}
                  <div className="rc-toggles-list" style={{ marginTop: 16 }}>
                    <div className="rc-toggle-card">
                      <div>
                        <h5 className="rc-toggle-title">Check &amp; Checkmate Sound Alert</h5>
                        <p className="rc-toggle-sub">Plays a sound alert and visual highlight when king is in check.</p>
                      </div>
                      <label className="rc-switch">
                        <input
                          type="checkbox"
                          checked={checkAlarm}
                          onChange={(e) => {
                            setCheckAlarm(e.target.checked)
                            if (e.target.checked) audioEngine.playCheck()
                          }}
                        />
                        <span className="rc-slider-round" />
                      </label>
                    </div>

                    <div className="rc-toggle-card">
                      <div>
                        <h5 className="rc-toggle-title">Low Time Warning Sound</h5>
                        <p className="rc-toggle-sub">Plays an alert chime during final 10 seconds of move timer.</p>
                      </div>
                      <label className="rc-switch">
                        <input
                          type="checkbox"
                          checked={lowClockChime}
                          onChange={(e) => {
                            setLowClockChime(e.target.checked)
                            if (e.target.checked) audioEngine.playPromotion()
                          }}
                        />
                        <span className="rc-slider-round" />
                      </label>
                    </div>
                  </div>

                </div>
              </div>

            {/* ════ TAB 4: GAMEPLAY & CLOCKS ════ */}
            <div className={`rc-settings-tab-pane ${activeTab === 'gameplay' ? 'is-active-tab' : ''}`}>
                <div className="rc-pane-card">
                  <h3 className="rc-pane-title">Gameplay &amp; Clock Controls</h3>
                  <p className="rc-pane-sub">
                    Configure board assistance, pre-moves, and pawn promotion.
                  </p>

                  <div className="rc-field-group" style={{ marginTop: 18 }}>
                    <label className="rc-field-label">CAMERA MODE</label>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                        gap: 10,
                        marginTop: 6,
                      }}
                    >
                      {([
                        { id: 'locked', label: 'Default', desc: 'Fixed elevated tactical view' },
                        { id: 'free', label: 'Free Movement', desc: 'Drag and zoom freely in 3D' },
                        { id: 'topDown', label: 'Top-Down', desc: 'Classic overhead board angle' },
                      ] as const).map((opt) => {
                        const isSelected = cameraMode === opt.id
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              audioEngine.playButtonClick()
                              setCameraMode(opt.id)
                              boardStore.setCameraMode(opt.id)
                            }}
                            style={{
                              textAlign: 'left',
                              padding: '12px 14px',
                              borderRadius: 12,
                              border: isSelected ? '2px solid #1d4ed8' : '1.5px solid #cbd5e1',
                              background: isSelected ? '#eff6ff' : '#ffffff',
                              cursor: 'pointer',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 4,
                            }}
                          >
                            <span style={{ fontSize: 13.5, fontWeight: 800, color: isSelected ? '#1d4ed8' : '#0f172a' }}>
                              {opt.label}
                            </span>
                            <span style={{ fontSize: 11.5, color: '#64748b', lineHeight: 1.3 }}>
                              {opt.desc}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="rc-toggles-list" style={{ marginTop: 16 }}>
                    <div className="rc-toggle-card">
                      <div>
                        <h5 className="rc-toggle-title">Auto-Queen on Promotion</h5>
                        <p className="rc-toggle-sub">Automatically promote pawns to Queen without showing a dialog.</p>
                      </div>
                      <label className="rc-switch">
                        <input
                          type="checkbox"
                          checked={autoQueen}
                          onChange={(e) => setAutoQueen(e.target.checked)}
                        />
                        <span className="rc-slider-round" />
                      </label>
                    </div>

                    <div className="rc-toggle-card">
                      <div>
                        <h5 className="rc-toggle-title">Pre-Moves Allowed</h5>
                        <p className="rc-toggle-sub">Queue moves during your opponent's turn with zero clock delay.</p>
                      </div>
                      <label className="rc-switch">
                        <input
                          type="checkbox"
                          checked={preMoves}
                          onChange={(e) => setPreMoves(e.target.checked)}
                        />
                        <span className="rc-slider-round" />
                      </label>
                    </div>

                    <div className="rc-toggle-card">
                      <div>
                        <h5 className="rc-toggle-title">Highlight Legal Moves</h5>
                        <p className="rc-toggle-sub">Display legal move indicators and capture squares on piece selection.</p>
                      </div>
                      <label className="rc-switch">
                        <input
                          type="checkbox"
                          checked={highlightLegal}
                          onChange={(e) => setHighlightLegal(e.target.checked)}
                        />
                        <span className="rc-slider-round" />
                      </label>
                    </div>

                    <div className="rc-toggle-card">
                      <div>
                        <h5 className="rc-toggle-title">Click / Tap Confirmation</h5>
                        <p className="rc-toggle-sub">Require a secondary confirmation click before submitting moves.</p>
                      </div>
                      <label className="rc-switch">
                        <input
                          type="checkbox"
                          checked={clickConfirmation}
                          onChange={(e) => setClickConfirmation(e.target.checked)}
                        />
                        <span className="rc-slider-round" />
                      </label>
                    </div>
                  </div>
                </div>
              </div>

            {/* ════ TAB 5: ACCOUNT & SECURITY ════ */}
            <div className={`rc-settings-tab-pane ${activeTab === 'account' ? 'is-active-tab' : ''}`}>
                <div className="rc-pane-card">
                  <h3 className="rc-pane-title">Account &amp; Session</h3>
                  <p className="rc-pane-sub">
                    Manage your Royal Chess login status and account security.
                  </p>

                  <div className="rc-linked-accounts-list" style={{ marginTop: 14 }}>
                    <div className="rc-linked-acc-card">
                      <div className="rc-la-info">
                        {isAuthenticated && user ? (
                          <CheckCircle2 size={16} className="rc-la-check" />
                        ) : (
                          <div className="rc-la-empty-circle" />
                        )}
                        <div>
                          <h5 className="rc-la-name">
                            {isAuthenticated && user ? `@${user.username}` : 'Guest Session'}
                          </h5>
                          <span className="rc-la-status">
                            {isAuthenticated && user
                              ? `${user.rating_elo} ELO • ${user.persistent_coins.toLocaleString()} Coins`
                              : 'Sign in to sync your ELO, coins, and match history'}
                          </span>
                        </div>
                      </div>
                      {isAuthenticated ? (
                        <button
                          className="rc-btn-la-unlink"
                          onClick={async () => {
                            audioEngine.playButtonClick()
                            await authStore.logout()
                            navigationStore.returnToLanding()
                          }}
                        >
                          Log Out
                        </button>
                      ) : (
                        <button
                          className="rc-btn-la-connect"
                          onClick={() => {
                            audioEngine.playButtonClick()
                            authStore.openAuthModal()
                          }}
                        >
                          Log In
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Danger Zone */}
                {isAuthenticated && (
                  <div className="rc-pane-card rc-danger-zone-card" style={{ marginTop: 16 }}>
                    <span className="rc-danger-zone-tag">DANGER ZONE</span>
                    <h3 className="rc-pane-title">Account Danger Zone</h3>
                    <p className="rc-pane-sub">
                      Permanent and irreversible actions for your account.
                    </p>

                    <div className="rc-danger-actions-list" style={{ marginTop: 14 }}>
                      <div className="rc-danger-row">
                        <div>
                          <h5 className="rc-danger-title">Delete Account</h5>
                          <p className="rc-danger-sub">Permanently deletes your account, coins, and stats.</p>
                        </div>
                        <button
                          className="rc-btn-danger-red"
                          onClick={async () => {
                            if (window.confirm('Are you sure you want to permanently delete your account? This action cannot be undone.')) {
                              await authStore.deleteAccount()
                              localStorage.removeItem('rc_user_avatar')
                              localStorage.removeItem('rc_user_settings')
                              navigationStore.returnToLanding()
                            }
                          }}
                        >
                          Delete Account
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

            {/* ════ TAB 6: NOTIFICATIONS ════ */}
            <div className={`rc-settings-tab-pane ${activeTab === 'notifications' ? 'is-active-tab' : ''}`}>
                <div className="rc-pane-card">
                  <h3 className="rc-pane-title">Notifications</h3>
                  <p className="rc-pane-sub">
                    Control which notifications and match invites you receive.
                  </p>

                  <div className="rc-toggles-list" style={{ marginTop: 16 }}>
                    <div className="rc-toggle-card">
                      <div>
                        <h5 className="rc-toggle-title">Friend Request Alerts</h5>
                        <p className="rc-toggle-sub">Show notifications when other players send you a friend request.</p>
                      </div>
                      <label className="rc-switch">
                        <input
                          type="checkbox"
                          checked={notifFriendReq}
                          onChange={(e) => setNotifFriendReq(e.target.checked)}
                        />
                        <span className="rc-slider-round" />
                      </label>
                    </div>

                    <div className="rc-toggle-card">
                      <div>
                        <h5 className="rc-toggle-title">Match Challenge Invitations</h5>
                        <p className="rc-toggle-sub">Receive match invites and direct game challenges from friends.</p>
                      </div>
                      <label className="rc-switch">
                        <input
                          type="checkbox"
                          checked={notifMatchInvite}
                          onChange={(e) => setNotifMatchInvite(e.target.checked)}
                        />
                        <span className="rc-slider-round" />
                      </label>
                    </div>

                    <div className="rc-toggle-card">
                      <div>
                        <h5 className="rc-toggle-title">Notification Sounds</h5>
                        <p className="rc-toggle-sub">Play a sound when receiving game alerts and invites.</p>
                      </div>
                      <label className="rc-switch">
                        <input
                          type="checkbox"
                          checked={notifSound}
                          onChange={(e) => setNotifSound(e.target.checked)}
                        />
                        <span className="rc-slider-round" />
                      </label>
                    </div>
                  </div>
                </div>
              </div>
          </section>
        </div>
      </main>

      {/* ═══════════════ FOOTER ═══════════════ */}
      <footer className="rc-settings-footer">
        <div className="rc-sfooter-content">
          <div className="rc-sfooter-brand">
            <Crown size={16} className="rc-footer-crown" />
            <span>Royal Chess © 2024 Strategy &amp; Classic Chess.</span>
          </div>
          <div className="rc-sfooter-links">
            <span onClick={() => navigationStore.returnToLanding()}>PLAY</span>
            <span onClick={() => navigationStore.returnToLanding()}>MODES</span>
            <span onClick={() => navigationStore.openProfilePage('leaderboard')}>LEADERBOARD</span>
            <span onClick={() => navigationStore.returnToLanding()}>SHOP</span>
          </div>
        </div>
      </footer>

      {/* Mobile App Bottom Navigation */}
      <MobileBottomNav activeTab="settings" />
    </div>
  )
}
export default SettingsPage
