import { useSyncExternalStore } from 'react'

export interface NetworkState {
  isOnline: boolean
  wasOffline: boolean
  lastChangedAt: number
}

type Listener = () => void

class NetworkStore {
  private state: NetworkState = {
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    wasOffline: false,
    lastChangedAt: Date.now(),
  }

  private listeners = new Set<Listener>()

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.handleOnline)
      window.addEventListener('offline', this.handleOffline)
    }
  }

  private handleOnline = () => {
    this.setState({
      isOnline: true,
      lastChangedAt: Date.now(),
    })
  }

  private handleOffline = () => {
    this.setState({
      isOnline: false,
      wasOffline: true,
      lastChangedAt: Date.now(),
    })
  }

  private setState = (partial: Partial<NetworkState>) => {
    this.state = { ...this.state, ...partial }
    this.listeners.forEach((listener) => listener())
  }

  getState = (): NetworkState => this.state

  subscribe = (listener: Listener) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }
}

export const networkStore = new NetworkStore()

export function useNetworkStore(): NetworkState {
  return useSyncExternalStore(networkStore.subscribe, networkStore.getState)
}
