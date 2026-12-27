import type { FC } from 'react'
import { Crown, Coins, User, LogOut } from 'lucide-react'
import { useAuthStore, authStore } from '../../state/authStore'
import { navigationStore } from '../../state/appNavigationStore'
import { audioEngine } from '../../audio/audioEngine'
import { getGuestDisplayName } from '../../utils/guestSession'

export type AppHeaderPage = 'home' | 'shop' | 'tutorial' | 'settings' | 'profile'

interface AppHeaderProps {
  activePage: AppHeaderPage
  onLogout?: () => void
}

function isRenderableAvatar(avatar?: string | null): avatar is string {
  return Boolean(
    avatar && (avatar.startsWith('data:image/') || avatar.startsWith('/') || avatar.startsWith('http://') || avatar.startsWith('https://'))
  )
}

export const AppHeader: FC<AppHeaderProps> = ({ activePage, onLogout }) => {
  const { user, isAuthenticated } = useAuthStore()

  return (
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
              className={`rc-home-nav-link ${activePage === 'home' ? 'active' : ''}`}
              onClick={() => {
                audioEngine.playButtonClick()
                navigationStore.returnToLanding()
              }}
            >
              Home
            </button>
            <button
              className={`rc-home-nav-link ${activePage === 'shop' ? 'active' : ''}`}
              onClick={() => {
                audioEngine.playButtonClick()
                navigationStore.openShopPage()
              }}
            >
              Shop
            </button>
            <button
              className={`rc-home-nav-link rc-desktop-only-nav ${activePage === 'tutorial' ? 'active' : ''}`}
              onClick={() => {
                audioEngine.playButtonClick()
                navigationStore.openTutorialPage()
              }}
            >
              Tutorial
            </button>
            <button
              className={`rc-home-nav-link ${activePage === 'settings' ? 'active' : ''}`}
              onClick={() => {
                audioEngine.playButtonClick()
                navigationStore.openSettingsPage()
              }}
            >
              Settings
            </button>
          </nav>
        </div>

        <div className="rc-home-header-right">
          {isAuthenticated && user ? (
            <>
              <div
                className="rc-home-coins-pill"
                title="Your persistent coins"
              >
                <Coins size={15} className="rc-home-coin-icon" />
                <span>{user.persistent_coins.toLocaleString()} Coins</span>
              </div>

              <button
                className="rc-home-user-pill"
                onClick={() => navigationStore.openProfilePage('overview', user.username)}
                title="View your profile and rankings"
              >
                <span className="rc-home-user-avatar">
                  {isRenderableAvatar(user.avatar) ? (
                    <img src={user.avatar} alt={user.nickname || user.username} />
                  ) : (
                    (user.nickname || user.username).charAt(0).toUpperCase()
                  )}
                </span>
                <span className="rc-home-user-name">{user.nickname || user.username}</span>
              </button>

              {onLogout && (
                <button
                  className="rc-profile-logout-btn"
                  onClick={onLogout}
                  title="Log Out"
                  aria-label="Log Out"
                >
                  <LogOut size={15} />
                </button>
              )}
            </>
          ) : (
            <>
              <button
                className="rc-home-user-pill"
                onClick={() => navigationStore.openProfilePage()}
                title="View Guest Session & Rankings"
              >
                <span className="rc-home-guest-dot" />
                <span className="rc-home-user-name">{getGuestDisplayName()}</span>
              </button>
              <button
                className="rc-home-login-btn"
                onClick={() => authStore.openAuthModal()}
              >
                <User size={14} />
                <span>Log In</span>
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
