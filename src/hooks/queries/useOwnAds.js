import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import {
  getFbPerformanceReport,
  getFbPerformanceDaily,
  getFbStatus,
  getFbSyncStatus,
  triggerFbActiveSync,
} from '../../api/facebook'
import useUIStore from '../../store/useUIStore'

/** The date range picked in the top bar (a Meta date_preset value). */
export function useDatePreset() {
  return useUIStore((s) => s.datePreset)
}

/** Per-ad performance report for our own Meta ad account. */
export function useFbReport(datePreset) {
  return useQuery({
    queryKey: ['facebook', 'report', datePreset],
    queryFn: () => getFbPerformanceReport({ date_preset: datePreset }),
  })
}

/** Daily account totals + previous-period totals. */
export function useFbDaily(datePreset) {
  return useQuery({
    queryKey: ['facebook', 'daily', datePreset],
    queryFn: () => getFbPerformanceDaily({ date_preset: datePreset }),
  })
}

export function useFbStatus() {
  return useQuery({ queryKey: ['facebook', 'status'], queryFn: getFbStatus, staleTime: 60_000 })
}

export function useFbSyncStatus() {
  return useQuery({ queryKey: ['facebook', 'sync-status'], queryFn: getFbSyncStatus })
}

export function useTriggerFbSync() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: triggerFbActiveSync,
    onSuccess: () => {
      toast.success('Sync started. Data will refresh shortly.')
      qc.invalidateQueries({ queryKey: ['facebook'] })
    },
    onError: () => toast.error('Could not start sync'),
  })
}

/**
 * Group the per-ad report rows into campaigns (what "My Ads" lists).
 * Results = messaging conversations started; CPL = spend / results.
 */
export function groupByCampaign(ads = []) {
  const map = new Map()
  for (const ad of ads) {
    const key = ad.campaign || 'Unnamed campaign'
    const c = map.get(key) ?? {
      name: key,
      campaign_id: ad.campaign_id,
      objective: ad.campaign_objective,
      thumbnail_url: null,
      ads: [],
      spend: 0, impressions: 0, clicks: 0, results: 0,
      active: false,
    }
    c.ads.push(ad)
    c.spend += ad.spend || 0
    c.impressions += ad.impressions || 0
    c.clicks += ad.clicks || 0
    c.results += ad.conversations || 0
    if (ad.status === 'ACTIVE') c.active = true
    if (!c.thumbnail_url && ad.thumbnail_url) c.thumbnail_url = ad.thumbnail_url
    map.set(key, c)
  }
  return [...map.values()].map((c) => ({
    ...c,
    spend: +c.spend.toFixed(2),
    status: c.active ? 'Active' : 'Paused',
    cpl: c.results ? +(c.spend / c.results).toFixed(2) : null,
    ctr: c.impressions ? +(c.clicks / c.impressions * 100).toFixed(2) : null,
  }))
}

/** Meta connection state from /facebook/status (shared by Integrations and the top bar). */
export function metaConnection(statusQuery) {
  const { data, isLoading, isError } = statusQuery
  if (isLoading) return { status: null }
  if (isError || !data) return { status: 'error', hint: 'Could not reach the server to check the connection.' }
  if (!data.token_present) {
    return { status: 'off', hint: 'No Meta access token is configured on the server (FB_ACCESS_TOKEN).' }
  }
  const test = data.connection_test
  if (test && test.ok === false) {
    return { status: 'error', hint: test.error ? `Meta API: ${test.error}` : 'The Meta access token was rejected.' }
  }
  if (!data.account_id_set) {
    return { status: 'error', hint: 'Token works, but no ad account is configured (FB_AD_ACCOUNT_ID).' }
  }
  return { status: 'connected', hint: null }
}
