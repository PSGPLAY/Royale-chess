import type { FC } from 'react'
import { WifiOff, RefreshCw, AlertCircle } from 'lucide-react'
import { useNetworkStore } from '../../state/networkStore'
import { offlineQueueStore, useOfflineQueueStore } from '../../state/offlineQueueStore'

/**
 * Floating Android-style connectivity & offline queue status pill.
 * Renders nothing when online with no queued/failed actions.
 */
export const NetworkStatusBanner: FC = () => {
  const { isOnline } = useNetworkStore()
  const { items, isSyncing } = useOfflineQueueStore()

  const pendingCount = items.filter((i) => i.status === 'pending' || i.status === 'syncing').length
  const failedCount = items.filter((i) => i.status === 'failed' || i.status === 'auth_required').length
  const authRequired = items.some((i) => i.status === 'auth_required')

  if (isOnline && pendingCount === 0 && failedCount === 0) return null

  if (!isOnline) {
    return (
      <div className="rc-network-pill is-offline" role="status" aria-live="polite">
        <WifiOff size={14} />
        <span>
          Offline{pendingCount > 0 ? ` • ${pendingCount} queued` : ' • showing cached data'}
        </span>
      </div>
    )
  }

  if (failedCount > 0) {
    return (
      <div className="rc-network-pill is-failed" role="alert">
        <AlertCircle size={14} />
        <span>
          {authRequired
            ? 'Session expired — sign in to sync'
            : `${failedCount} change${failedCount > 1 ? 's' : ''} failed to sync`}
        </span>
        {!authRequired && (
          <button
            type="button"
            className="rc-network-retry-btn"
            onClick={() => offlineQueueStore.retryFailed()}
          >
            Retry
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="rc-network-pill is-syncing" role="status" aria-live="polite">
      <RefreshCw size={13} className="rc-spin" />
      <span>{isSyncing ? `Syncing ${pendingCount} change${pendingCount > 1 ? 's' : ''}...` : `${pendingCount} queued`}</span>
    </div>
  )
}
