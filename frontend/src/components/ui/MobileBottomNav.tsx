import type { FC } from 'react'
import { Home, Store, User, Settings } from 'lucide-react'
import { navigationStore } from '../../state/appNavigationStore'
import { useAuthStore } from '../../state/authStore'
import { audioEngine } from '../../audio/audioEngine'

interface MobileBottomNavProps {
  activeTab: 'play' | 'shop' | 'profile' | 'settings'
}

export const MobileBottomNav: FC<MobileBottomNavProps> = ({ activeTab }) => {
  const { user, isAuthenticated } = useAuthStore()

  return (
    <nav className="rc-mobile-bottom-nav" aria-label="Mobile Navigation">
      <button
        type="button"
        className={`rc-mbn-item ${activeTab === 'play' ? 'active' : ''}`}
        onClick={() => {
          audioEngine.playButtonClick()
          navigationStore.returnToLanding()
        }}
      >
        <Home size={18} />
        <span>Home</span>
      </button>

      <button
        type="button"
        className={`rc-mbn-item ${activeTab === 'shop' ? 'active' : ''}`}
        onClick={() => {
          audioEngine.playButtonClick()
          navigationStore.openShopPage()
        }}
      >
        <Store size={18} />
        <span>Shop</span>
      </button>

      <button
        type="button"
        className={`rc-mbn-item ${activeTab === 'profile' ? 'active' : ''}`}
        onClick={() => {
          audioEngine.playButtonClick()
          if (isAuthenticated && user) {
            navigationStore.openProfilePage('overview', user.username)
          } else {
            navigationStore.openProfilePage('overview')
          }
        }}
      >
        <User size={18} />
        <span>Profile</span>
      </button>

      <button
        type="button"
        className={`rc-mbn-item ${activeTab === 'settings' ? 'active' : ''}`}
        onClick={() => {
          audioEngine.playButtonClick()
          navigationStore.openSettingsPage()
        }}
      >
        <Settings size={18} />
        <span>Settings</span>
      </button>
    </nav>
  )
}
