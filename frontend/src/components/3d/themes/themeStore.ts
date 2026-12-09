import { useSyncExternalStore } from 'react'
import { BUILT_IN_THEMES } from './registry'
import { authStore } from '../../../state/authStore'

const KEY = 'royal_chess_equipped_theme'
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())

export function getEquippedThemeId(): string {
  const profileTheme = authStore.getState().user?.equipped_theme_id
  if (profileTheme && BUILT_IN_THEMES.some((theme) => theme.theme_id === profileTheme)) return profileTheme
  if (typeof localStorage === 'undefined') return 'classic-code'
  const id = localStorage.getItem(KEY)
  return BUILT_IN_THEMES.some((theme) => theme.theme_id === id) ? id! : 'classic-code'
}

export function setEquippedThemeId(id: string): void {
  if (!BUILT_IN_THEMES.some((theme) => theme.theme_id === id)) return
  localStorage.setItem(KEY, id)
  notify()
}

export function useEquippedThemeId(): string {
  return useSyncExternalStore((listener) => {
    listeners.add(listener)
    const unsubscribeAuth = authStore.subscribe(listener)
    return () => {
      listeners.delete(listener)
      unsubscribeAuth()
    }
  }, getEquippedThemeId, () => 'classic-code')
}
