import { useSyncExternalStore } from 'react'
import { authStore } from '../../../state/authStore'

const KEY = 'royal_chess_equipped_theme'
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())

export function getEquippedThemeId(): string {
  const profileTheme = authStore.getState().user?.equipped_theme_id
  if (profileTheme && profileTheme.trim()) return profileTheme.trim()
  if (typeof localStorage === 'undefined') return 'classic-code'
  const id = localStorage.getItem(KEY)
  return id && id.trim() ? id.trim() : 'classic-code'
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
