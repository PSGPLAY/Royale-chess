import type { FC } from 'react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { LandingPage } from './components/landing/LandingPage'
import { AuthModal } from './components/auth/AuthModal'
import { MatchmakingModal } from './components/multiplayer/MatchmakingModal'
import { useNavigationStore } from './state/appNavigationStore'
import { useAuthStore } from './state/authStore'
import { api } from './api/client'
import { PageSkeleton } from './components/ui/PageSkeleton'
import { NetworkStatusBanner } from './components/ui/NetworkStatusBanner'
import './App.css'

const GameScreen = lazy(() => import('./components/game/GameScreen'))
const ReplayScreen = lazy(() => import('./components/replay/ReplayScreen'))
const ProfilePage = lazy(() => import('./components/profile/ProfilePage').then((module) => ({ default: module.ProfilePage })))
const SettingsPage = lazy(() => import('./components/settings/SettingsPage').then((module) => ({ default: module.SettingsPage })))
const ShopPage = lazy(() => import('./components/shop/ShopPage').then((module) => ({ default: module.ShopPage })))
const TutorialPage = lazy(() => import('./components/tutorial/TutorialPage').then((module) => ({ default: module.TutorialPage })))

/** Global friend-request toast rendered at App level so it works on every screen */
const FriendRequestNotifier: FC = () => {
  const { isAuthenticated } = useAuthStore()
  const [toast, setToast] = useState<string | null>(null)
  const prevCountRef = useRef<number>(0)
  const toastTimerRef = useRef<number | null>(null)

  useEffect(() => {
    if (!isAuthenticated) {
      prevCountRef.current = 0
      return
    }

    let cancelled = false

    // Seed the initial count so we only toast on *new* requests
    api.getFriends()
      .then((data) => {
        if (!cancelled) prevCountRef.current = data.received_requests.length
      })
      .catch(() => {})

    const interval = window.setInterval(() => {
      if (document.hidden) return
      api.getFriends()
        .then((data) => {
          if (cancelled) return
          const newCount = data.received_requests.length
          if (newCount > prevCountRef.current) {
            let notifEnabled = true
            try {
              const saved = localStorage.getItem('rc_user_settings')
              if (saved) {
                const parsed = JSON.parse(saved) as Record<string, unknown>
                if (parsed.notifFriendReq === false) notifEnabled = false
              }
            } catch {
              // ignore
            }
            if (notifEnabled) {
              const delta = newCount - prevCountRef.current
              setToast(`You have ${delta} new friend request${delta > 1 ? 's' : ''}!`)
              if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
              toastTimerRef.current = window.setTimeout(() => setToast(null), 7000)
            }
          }
          prevCountRef.current = newCount
        })
        .catch(() => {})
    }, 30000)

    return () => {
      cancelled = true
      window.clearInterval(interval)
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current)
        toastTimerRef.current = null
      }
    }
  }, [isAuthenticated])

  if (!toast) return null
  return (
    <div className="rc-global-friend-toast" onClick={() => setToast(null)} title="Click to dismiss">
      <span>{toast}</span>
      <span className="rc-gft-dismiss" aria-label="Dismiss">x</span>
    </div>
  )
}

export const App: FC = () => {
  const { currentScreen } = useNavigationStore()

  return (
    <>
      <Suspense fallback={
        currentScreen === 'game'
          ? null
          : (
            <PageSkeleton
              kind={
                currentScreen === 'profile'
                  ? 'profile'
                  : currentScreen === 'settings'
                    ? 'settings'
                    : currentScreen === 'shop'
                      ? 'shop'
                      : currentScreen === 'replay'
                        ? 'replay'
                        : 'home'
              }
            />
          )
      }>
        {currentScreen === 'landing'
          ? <LandingPage />
          : currentScreen === 'profile'
            ? <ProfilePage />
            : currentScreen === 'settings'
              ? <SettingsPage />
              : currentScreen === 'shop'
                ? <ShopPage />
                : currentScreen === 'tutorial'
                  ? <TutorialPage />
                  : currentScreen === 'replay'
                    ? <ReplayScreen />
                    : <GameScreen />}
      </Suspense>

      {/* Global authentication and matchmaking overlays */}
      <AuthModal />
      <MatchmakingModal />

      {/* Global friend-request notifier (polls every 30 s across all screens) */}
      <FriendRequestNotifier />

      {/* Global offline & sync queue status pill */}
      <NetworkStatusBanner />
    </>
  )
}

export default App
