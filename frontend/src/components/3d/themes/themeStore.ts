import { useSyncExternalStore } from 'react'
import { authStore } from '../../../state/authStore'
import { BUILT_IN_THEMES } from './registry'

const KEY = 'royal_chess_equipped_theme'
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())

export function getEquippedThemeId(): string {
  const profileTheme = authStore.getState().user?.equipped_theme_id
  if (profileTheme && profileTheme.trim()) return profileTheme.trim()
  if (typeof localStorage === 'undefined') return 'classic-code'
  const id = localStorage.getItem(KEY)
  return id && BUILT_IN_THEMES.some((theme) => theme.theme_id === id && theme.is_starter && theme.is_active)
    ? id : 'classic-code'
}

export function setEquippedThemeId(id: string): void {
  const trimmed = id.trim()
  if (!trimmed) return
  localStorage.setItem(KEY, trimmed)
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
