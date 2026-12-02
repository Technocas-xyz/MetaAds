import { useQuery } from '@tanstack/react-query'
import { getDashboardSummary } from '../../api/dashboard'
import { getRemovedAdsStats } from '../../api/removedAds'
import { getFbSyncStatus } from '../../api/facebook'

/**
 * Alerts are derived from real app state; nothing is stored. Each source is
 * fetched on its own so one failing endpoint doesn't hide the others.
 *
 * Alert: { id, level: 'danger'|'warning'|'info', title, description, to, time? }
 */
export function useAlerts() {
  const summary = useQuery({ queryKey: ['dashboard', 'summary'], queryFn: getDashboardSummary })
  const removed = useQuery({ queryKey: ['removed-ads', 'stats'], queryFn: getRemovedAdsStats })
  const sync    = useQuery({ queryKey: ['facebook', 'sync-status'], queryFn: getFbSyncStatus })

  const alerts = []
  const lastRun = sync.data?.history?.[0]
  if (lastRun && lastRun.status === 'failed') {
    alerts.push({
      id: 'fb-sync-failed',
      level: 'danger',
      title: 'Facebook sync failed',
      description: 'The last Meta ads sync did not complete. Your numbers may be out of date.',
      to: '/integrations',
      time: lastRun.started_at,
    })
  }
  if (summary.data?.low_confidence > 0) {
    alerts.push({
      id: 'low-confidence',
      level: 'warning',
      title: `${summary.data.low_confidence.toLocaleString()} ads need review`,
      description: 'AI analysis has low confidence on these competitor ads.',
      to: '/low-confidence',
    })
  }
  if (removed.data?.removed_7d > 0) {
    alerts.push({
      id: 'removed-7d',
      level: 'info',
      title: `${removed.data.removed_7d} competitor ads removed this week`,
      description: 'Competitors stopped running these ads in the last 7 days.',
      to: '/removed-ads',
    })
  }
  if (summary.data?.pending_analysis > 0) {
    alerts.push({
      id: 'pending-analysis',
      level: 'info',
      title: `${summary.data.pending_analysis.toLocaleString()} ads waiting for analysis`,
      description: 'New competitor ads have been captured but not analyzed yet.',
      to: '/ads?status=pending',
    })
  }

  return {
    alerts,
    isLoading: summary.isLoading || removed.isLoading || sync.isLoading,
  }
}
