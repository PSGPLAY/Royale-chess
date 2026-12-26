import { useSyncExternalStore } from 'react'
import { api, ApiError } from '../api/client'
import { authStore } from './authStore'
import { networkStore } from './networkStore'

const QUEUE_STORAGE_KEY = 'royal_chess_offline_queue_v1'
const MAX_RETRIES = 5
const BASE_BACKOFF_MS = 1000
const MAX_BACKOFF_MS = 60_000

/**
 * Only non-critical, safely replayable user actions are eligible.
 * NEVER add chess moves, purchases, currency deductions, rewards, or match results here.
 */
export type OfflineActionType = 'profile_update' | 'friend_request'

export type OfflineActionStatus = 'pending' | 'syncing' | 'failed' | 'auth_required'

export interface ProfileUpdatePayload {
  nickname?: string
  avatar?: string
  equipped_theme_id?: string
}

export interface FriendRequestPayload {
  username: string
}

export interface OfflineAction {
  id: string
  idempotencyKey: string
  type: OfflineActionType
  payload: ProfileUpdatePayload | FriendRequestPayload
  status: OfflineActionStatus
  retries: number
  nextRetryAt: number
  createdAt: number
  lastError?: string
}

export interface OfflineQueueState {
  items: OfflineAction[]
  isSyncing: boolean
  lastSyncedAt: number | null
}

type Listener = () => void

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `act-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function loadQueue(): OfflineAction[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem(QUEUE_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is OfflineAction =>
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        (item.type === 'profile_update' || item.type === 'friend_request') &&
        item.payload &&
        typeof item.payload === 'object'
    )
  } catch {
    localStorage.removeItem(QUEUE_STORAGE_KEY)
    return []
  }
}

function saveQueue(items: OfflineAction[]): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(items))
  } catch {
    // Ignore storage quota errors
  }
}

class OfflineQueueStore {
  private state: OfflineQueueState = {
    items: loadQueue().map((item) =>
      item.status === 'syncing' ? { ...item, status: 'pending' as const } : item
    ),
    isSyncing: false,
    lastSyncedAt: null,
  }

  private listeners = new Set<Listener>()
  private flushTimer: number | null = null
  private flushing = false

  constructor() {
    if (typeof window !== 'undefined') {
      networkStore.subscribe(() => {
        if (networkStore.getState().isOnline) {
          void this.flush()
        }
      })
      if (this.state.items.length > 0 && networkStore.getState().isOnline) {
        this.scheduleFlush(1200)
      }
    }
  }

  private setState = (partial: Partial<OfflineQueueState>) => {
    this.state = { ...this.state, ...partial }
    saveQueue(this.state.items)
    this.listeners.forEach((listener) => listener())
  }

  getState = (): OfflineQueueState => this.state

  subscribe = (listener: Listener) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private scheduleFlush = (delayMs: number) => {
    if (typeof window === 'undefined') return
    if (this.flushTimer !== null) window.clearTimeout(this.flushTimer)
    this.flushTimer = window.setTimeout(() => {
      this.flushTimer = null
      void this.flush()
    }, delayMs)
  }

  /**
   * Adds an eligible action to the persistent offline queue.
   * Coalesces consecutive profile_update payloads and deduplicates identical friend_request targets.
   */
  enqueue = (
    type: OfflineActionType,
    payload: ProfileUpdatePayload | FriendRequestPayload
  ): OfflineAction => {
    const existing = [...this.state.items]

    if (type === 'profile_update') {
      const incoming = payload as ProfileUpdatePayload
      const lastPendingIdx = [...existing]
        .reverse()
        .findIndex((a) => a.type === 'profile_update' && a.status === 'pending')
      if (lastPendingIdx !== -1) {
        const realIdx = existing.length - 1 - lastPendingIdx
        const merged: OfflineAction = {
          ...existing[realIdx],
          payload: { ...(existing[realIdx].payload as ProfileUpdatePayload), ...incoming },
          nextRetryAt: 0,
        }
        existing[realIdx] = merged
        this.setState({ items: existing })
        if (networkStore.getState().isOnline) this.scheduleFlush(300)
        return merged
      }
    }

    if (type === 'friend_request') {
      const target = (payload as FriendRequestPayload).username.toLowerCase()
      const duplicate = existing.find(
        (a) =>
          a.type === 'friend_request' &&
          (a.payload as FriendRequestPayload).username.toLowerCase() === target &&
          a.status !== 'failed'
      )
      if (duplicate) return duplicate
    }

    const action: OfflineAction = {
      id: makeId(),
      idempotencyKey: makeId(),
      type,
      payload,
      status: 'pending',
      retries: 0,
      nextRetryAt: 0,
      createdAt: Date.now(),
    }

    this.setState({ items: [...existing, action] })
    if (networkStore.getState().isOnline) {
      this.scheduleFlush(250)
    }
    return action
  }

  retryFailed = () => {
    const updated = this.state.items.map((item) =>
      item.status === 'failed' || item.status === 'auth_required'
        ? { ...item, status: 'pending' as const, retries: 0, nextRetryAt: 0, lastError: undefined }
        : item
    )
    this.setState({ items: updated })
    void this.flush()
  }

  clearFailed = () => {
    this.setState({
      items: this.state.items.filter(
        (item) => item.status !== 'failed' && item.status !== 'auth_required'
      ),
    })
  }

  flush = async (): Promise<void> => {
    if (this.flushing) return
    if (!networkStore.getState().isOnline) return
    if (!authStore.getState().isAuthenticated) return

    this.flushing = true
    this.setState({ isSyncing: true })

    try {
      while (networkStore.getState().isOnline) {
        const now = Date.now()
        const nextIdx = this.state.items.findIndex(
          (item) => item.status === 'pending' && item.nextRetryAt <= now
        )
        if (nextIdx === -1) break

        const action = this.state.items[nextIdx]
        const syncingItems = [...this.state.items]
        syncingItems[nextIdx] = { ...action, status: 'syncing' }
        this.setState({ items: syncingItems })

        try {
          if (action.type === 'profile_update') {
            const updated = await api.updateProfile(action.payload as ProfileUpdatePayload)
            authStore.updateUser(updated)
          } else if (action.type === 'friend_request') {
            await api.sendFriendRequest((action.payload as FriendRequestPayload).username)
          }

          this.setState({
            items: this.state.items.filter((i) => i.id !== action.id),
            lastSyncedAt: Date.now(),
          })
        } catch (err) {
          const isAuthErr = err instanceof ApiError && err.status === 401
          const isClientErr =
            err instanceof ApiError && err.status >= 400 && err.status < 500 && err.status !== 429

          const nextItems = [...this.state.items]
          const currentIdx = nextItems.findIndex((i) => i.id === action.id)
          if (currentIdx === -1) continue

          if (isAuthErr) {
            nextItems[currentIdx] = {
              ...nextItems[currentIdx],
              status: 'auth_required',
              lastError: 'Session expired. Please log in again.',
            }
            this.setState({ items: nextItems })
            break
          }

          const retries = action.retries + 1
          const shouldFail = isClientErr || retries >= MAX_RETRIES
          const backoff = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * Math.pow(2, retries - 1))

          nextItems[currentIdx] = {
            ...nextItems[currentIdx],
            status: shouldFail ? 'failed' : 'pending',
            retries,
            nextRetryAt: shouldFail ? 0 : Date.now() + backoff,
            lastError: err instanceof Error ? err.message : 'Sync failed',
          }
          this.setState({ items: nextItems })

          if (!shouldFail) {
            this.scheduleFlush(backoff)
            break
          }
        }
      }
    } finally {
      this.flushing = false
      this.setState({ isSyncing: false })
    }
  }
}

export const offlineQueueStore = new OfflineQueueStore()

export function useOfflineQueueStore(): OfflineQueueState {
  return useSyncExternalStore(offlineQueueStore.subscribe, offlineQueueStore.getState)
}
