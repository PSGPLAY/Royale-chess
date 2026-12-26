import type { FC } from 'react'
import { Globe, X, Trophy, Crown, Swords, Shield, Check, EyeOff, HelpCircle } from 'lucide-react'
import { multiplayerStore } from '../../state/multiplayerStore'
import { useAuthStore } from '../../state/authStore'
import { audioEngine } from '../../audio/audioEngine'

interface OnlineModeSelectorModalProps {
  isOpen: boolean
  onClose: () => void
}

interface OnlineModeOption {
  id: string
  title: string
  variant: string
  badge: string
  badgeType: 'ranked' | 'casual'
  description: string
  features: string[]
  comingSoon?: boolean
}

const ONLINE_MODES: OnlineModeOption[] = [
  {
    id: 'ranked_royale',
    title: 'Royale Strategy',
    variant: 'Competitive Ranked',
    badge: 'RANKED',
    badgeType: 'ranked',
    description: 'Start with only King and 4 coins. Earn coins every move, deploy troops, and climb global ranks.',
    features: ['Official Trophy Stakes', 'King + 4 Coins', 'Unit Deployment Shop'],
  },
  {
    id: 'ranked_normal',
    title: 'Classic Chess',
    variant: 'Competitive Ranked',
    badge: 'RANKED',
    badgeType: 'ranked',
    description: 'Standard 32-piece FIDE chess. True master strategy with official trophy gains and losses.',
    features: ['Official Trophy Stakes', 'Standard 32 Pieces', 'FIDE Chess Rules'],
  },
  {
    id: 'unranked_royale',
    title: 'Royale Casual',
    variant: 'Unranked Practice',
    badge: 'CASUAL',
    badgeType: 'casual',
    description: 'Experience full Royale Mode mechanics with zero rating pressure. Ideal for experimenting with builds.',
    features: ['No Rating Risk', 'Full Economy & Shop', 'Casual Practice'],
  },
  {
    id: 'unranked_normal',
    title: 'Classic Casual',
    variant: 'Unranked Friendly',
    badge: 'CASUAL',
    badgeType: 'casual',
    description: 'Traditional 32-piece chess battle with no rating stakes. Relaxed, pure, classic board game.',
    features: ['No Rating Risk', 'Standard 32 Pieces', 'Relaxed Match'],
  },
  {
    id: 'secret_queen',
    title: 'Secret Queen',
    variant: 'Unranked Online Only',
    badge: 'COMING SOON',
    badgeType: 'casual',
    description: 'Select any one piece to secretly act as your Queen, hidden from your opponent.',
    features: ['No Rating Risk', 'Hidden Queen Role', 'Online Only'],
    comingSoon: true,
  },
  {
    id: 'blind_mode',
    title: 'Blind Mode',
    variant: 'Unranked Online Only',
    badge: 'COMING SOON',
    badgeType: 'casual',
    description: 'Place your first-row pieces hidden from view; enemy pieces reveal only when nearby.',
    features: ['No Rating Risk', 'Fog of War Vision', 'Online Only'],
    comingSoon: true,
  },
]

function ModeIcon({ id }: { id: string }) {
  if (id === 'ranked_royale') return <Crown size={18} />
  if (id === 'unranked_royale') return <Swords size={18} />
  if (id === 'secret_queen') return <HelpCircle size={18} />
  if (id === 'blind_mode') return <EyeOff size={18} />
  return <Shield size={18} />
}

export const OnlineModeSelectorModal: FC<OnlineModeSelectorModalProps> = ({ isOpen, onClose }) => {
  const { user, isAuthenticated } = useAuthStore()

  if (!isOpen) return null

  const handleSelectMode = (modeId: string) => {
    audioEngine.playButtonClick()
    onClose()
    multiplayerStore.startMatchmaking(modeId)
  }

  const getRankedTrophies = (modeId: string): number => {
    if (!user) return 0
    return modeId === 'ranked_royale' ? (user.royale_rating ?? 0) : (user.normal_rating ?? 0)
  }

  return (
    <div className="landing-modal-overlay" onClick={onClose}>
      <div className="landing-modal-card online-selector-card" onClick={(e) => e.stopPropagation()}>
        {/* Modal Top Bar */}
        <div className="modal-top-bar">
          <div className="modal-title-group">
            <Globe size={24} className="modal-globe-icon" />
            <h3 className="modal-title">Select Online Multiplayer Mode</h3>
          </div>
          <button className="btn-modal-close" onClick={onClose} title="Close">
            <X size={18} />
          </button>
        </div>

        <p className="modal-desc">
          Choose which variant and competitive tier you want to search an opponent for:
        </p>

        {/* 4-Mode Cards Grid */}
        <div className="online-modes-grid">
          {ONLINE_MODES.map((mode) => {
            const isRanked = mode.badgeType === 'ranked'

            return (
              <div
                key={mode.id}
                className={`online-option-card ${isRanked ? 'ranked-card' : 'casual-card'}`}
                onClick={() => {
                  if (!mode.comingSoon) handleSelectMode(mode.id)
                }}
                style={mode.comingSoon ? { opacity: 0.78, cursor: 'not-allowed' } : undefined}
              >
                <div className="card-header-row">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span
                      className={`mode-pill-badge ${isRanked ? 'pill-ranked' : 'pill-casual'}`}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                    >
                      {isRanked ? <Trophy size={12} /> : <Shield size={12} />}
                      <span>{mode.badge}</span>
                    </span>
                    {isRanked && isAuthenticated && user && (
                      <span
                        className="mode-trophy-count-pill"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          background: '#fffbeb',
                          border: '1px solid #f5c142',
                          color: '#78350f',
                          borderRadius: '999px',
                          padding: '3px 10px',
                          fontSize: '12px',
                          fontWeight: 800,
                        }}
                      >
                        <Trophy size={12} />
                        <span>{getRankedTrophies(mode.id).toLocaleString()}</span>
                      </span>
                    )}
                  </div>
                  <div className="mode-emoji-icon" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <ModeIcon id={mode.id} />
                  </div>
                </div>

                <div className="card-body">
                  <h4 className="mode-card-title">{mode.title}</h4>
                  <span className="mode-card-subtitle">{mode.variant}</span>
                  <p className="mode-card-desc">{mode.description}</p>
                </div>

                <div className="mode-features-list">
                  {mode.features.map((feat, idx) => (
                    <span key={idx} className="feature-bullet" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <Check size={13} />
                      <span>{feat}</span>
                    </span>
                  ))}
                </div>

                <button
                  className={`btn-launch-search ${isRanked ? 'btn-ranked-search' : 'btn-casual-search'}`}
                  disabled={mode.comingSoon}
                  style={mode.comingSoon ? { opacity: 0.65, cursor: 'not-allowed' } : undefined}
                >
                  <span>{mode.comingSoon ? 'Coming Soon' : `Find ${mode.title} Match`}</span>
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
