// What each report on the Reports page contains and how its rows are fetched.
// Everything comes from real API data (the Meta performance report for our own
// ads, the competitors list for competitor activity) — nothing is invented here.
import { BarChart3, Users, Megaphone, Image as ImageIcon } from 'lucide-react'
import { getFbPerformanceReport } from '../../api/facebook'
import { listCompetitors } from '../../api/competitors'
import { competitorKeys } from '../../hooks/queries/useCompetitors'
import { groupByCampaign } from '../../hooks/queries/useOwnAds'
import { datePresetLabel } from '../../lib/datePresets'

const round2 = (n) => (n == null || Number.isNaN(Number(n)) ? null : +Number(n).toFixed(2))
const adStatus = (s) => (s ? s.charAt(0) + s.slice(1).toLowerCase() : '')

/** Fetch (or reuse cached) Meta report for a preset; throws a readable error when unusable. */
async function fetchFbAds(queryClient, preset) {
  const report = await queryClient.fetchQuery({
    queryKey: ['facebook', 'report', preset],
    queryFn: () => getFbPerformanceReport({ date_preset: preset }),
    staleTime: 60_000,
  })
  if (!report?.ok) {
    throw new Error(report?.error || 'No Meta ads synced yet. Connect or sync your ad account on Integrations.')
  }
  const ads = report.ads ?? []
  if (ads.length === 0) throw new Error(`No ad data for ${datePresetLabel(preset)}.`)
  // Backend gives e.g. "Last 30 Days (Oct 31 – Nov 30, 2026)"; keep the actual dates.
  const periodText = report.reporting_period?.match(/\(([^)]+)\)/)?.[1] ?? null
  return { ads, periodText }
}

const AD_COLUMNS = [
  { label: 'Ad Name',               value: (a) => a.name },
  { label: 'Meta Ad ID',            value: (a) => a.meta_ad_id },
  { label: 'Campaign',              value: (a) => a.campaign },
  { label: 'Ad Set',                value: (a) => a.adset },
  { label: 'Platform',              value: () => 'Meta (Facebook/Instagram)' },
  { label: 'Status',                value: (a) => adStatus(a.status) },
  { label: 'Spend',                 value: (a) => round2(a.spend) },
  { label: 'Impressions',           value: (a) => a.impressions },
  { label: 'Clicks',                value: (a) => a.clicks },
  { label: 'Link Clicks',           value: (a) => a.inline_link_clicks },
  { label: 'CTR %',                 value: (a) => round2(a.ctr) },
  { label: 'CPC',                   value: (a) => round2(a.cpc) },
  { label: 'CPM',                   value: (a) => round2(a.cpm) },
  { label: 'Conversations',         value: (a) => a.conversations },
  { label: 'Cost per Conversation', value: (a) => (a.conversations ? round2(a.cost_per_convo) : null) },
  { label: 'Created',               value: (a) => a.created_time?.slice(0, 10) },
]

const CAMPAIGN_COLUMNS = [
  { label: 'Campaign',                    value: (c) => c.name },
  { label: 'Campaign ID',                 value: (c) => c.campaign_id },
  { label: 'Objective',                   value: (c) => c.objective },
  { label: 'Status',                      value: (c) => c.status },
  { label: 'Ads',                         value: (c) => c.ads.length },
  { label: 'Spend',                       value: (c) => c.spend },
  { label: 'Impressions',                 value: (c) => c.impressions },
  { label: 'Clicks',                      value: (c) => c.clicks },
  { label: 'CTR %',                       value: (c) => c.ctr },
  { label: 'Results (Conversations)',     value: (c) => c.results },
  { label: 'CPL (Cost per Conversation)', value: (c) => c.cpl },
]

const CREATIVE_COLUMNS = [
  { label: 'Rank',                  value: (a) => a.rank ?? 'Not ranked (low data)' },
  { label: 'Ad Name',               value: (a) => a.name },
  { label: 'Campaign',              value: (a) => a.campaign },
  { label: 'Status',                value: (a) => adStatus(a.status) },
  { label: 'CTR %',                 value: (a) => round2(a.ctr) },
  { label: 'Clicks',                value: (a) => a.clicks },
  { label: 'Impressions',           value: (a) => a.impressions },
  { label: 'Spend',                 value: (a) => round2(a.spend) },
  { label: 'Conversations',         value: (a) => a.conversations },
  { label: 'Cost per Conversation', value: (a) => (a.conversations ? round2(a.cost_per_convo) : null) },
  { label: 'Thumbnail URL',         value: (a) => a.thumbnail_url },
]

const COMPETITOR_COLUMNS = [
  { label: 'Competitor',         value: (c) => c.name },
  { label: 'Website',            value: (c) => c.domain },
  { label: 'Status',             value: (c) => c.status },
  { label: 'Priority Tier',      value: (c) => c.priority_tier },
  { label: 'Niches',             value: (c) => c.niches },
  { label: 'Total Ads Tracked',  value: (c) => c.stats?.total_ads },
  { label: 'Active Ads',         value: (c) => c.stats?.existing_ads },
  { label: 'Removed Ads',        value: (c) => c.stats?.removed_ads },
  { label: 'Ads Running 7+ Days', value: (c) => c.stats?.running_7_plus },
  { label: 'Winning Ads',        value: (c) => c.stats?.winning_ads },
  { label: 'Avg Run Time (days)', value: (c) => round2(c.stats?.avg_duration) },
  { label: 'Ad Variants',        value: (c) => c.stats?.variants },
  { label: 'Last Activity',      value: (c) => c.stats?.last_activity?.slice(0, 10) },
]

export const REPORTS = [
  {
    id: 'performance',
    title: 'Performance Report',
    description: 'Overall ad performance across your Meta ads.',
    icon: BarChart3,
    usesDateRange: true,
    async build({ queryClient, preset }) {
      const { ads, periodText } = await fetchFbAds(queryClient, preset)
      const rows = [...ads].sort((a, b) => (b.spend || 0) - (a.spend || 0))
      return { columns: AD_COLUMNS, rows, periodText }
    },
  },
  {
    id: 'competitor',
    title: 'Competitor Report',
    description: 'Competitor ad activity and ad longevity insights.',
    icon: Users,
    usesDateRange: false,
    async build({ queryClient }) {
      const list = await queryClient.fetchQuery({
        queryKey: competitorKeys.list(undefined),
        queryFn: () => listCompetitors(),
        staleTime: 60_000,
      })
      const rows = [...(Array.isArray(list) ? list : list?.items ?? [])]
        .sort((a, b) => (b.stats?.existing_ads ?? 0) - (a.stats?.existing_ads ?? 0))
      if (rows.length === 0) throw new Error('No competitors tracked yet. Add one on the Competitors page.')
      return { columns: COMPETITOR_COLUMNS, rows, periodText: null }
    },
  },
  {
    id: 'campaign',
    title: 'Campaign Report',
    description: 'Detailed campaign performance metrics.',
    icon: Megaphone,
    usesDateRange: true,
    async build({ queryClient, preset }) {
      const { ads, periodText } = await fetchFbAds(queryClient, preset)
      const rows = groupByCampaign(ads).sort((a, b) => b.spend - a.spend)
      return { columns: CAMPAIGN_COLUMNS, rows, periodText }
    },
  },
  {
    id: 'creative',
    title: 'Creative Report',
    description: 'Top performing ads and creatives, ranked by results.',
    icon: ImageIcon,
    usesDateRange: true,
    async build({ queryClient, preset }) {
      const { ads, periodText } = await fetchFbAds(queryClient, preset)
      // Backend rank (score-based) first; unranked ads after, by CTR.
      const rows = [...ads].sort((a, b) => {
        if (a.rank != null && b.rank != null) return a.rank - b.rank
        if (a.rank != null) return -1
        if (b.rank != null) return 1
        return (b.ctr || 0) - (a.ctr || 0)
      })
      return { columns: CREATIVE_COLUMNS, rows, periodText }
    },
  },
]

export const REPORTS_BY_ID = Object.fromEntries(REPORTS.map((r) => [r.id, r]))

/** Label for the "Date Range" column of a recent-report entry. */
export function rangeLabelFor(def, preset) {
  return def.usesDateRange ? datePresetLabel(preset) : 'Current Snapshot'
}

// ── "Recent Reports" history (per browser) ───────────────────────────────────
const STORAGE_KEY = 'reports.recent'
const MAX_RECENT = 20

/** History entry for a report that was just generated. */
export function makeRecentEntry(def, preset, periodText, rowCount) {
  const now = new Date()
  return {
    id: `${now.getTime()}-${def.id}`,
    type: def.id,
    name: def.title,
    preset: def.usesDateRange ? preset : null,
    rangeLabel: rangeLabelFor(def, preset),
    periodText: periodText ?? null,
    generatedAt: now.toISOString(),
    rowCount,
  }
}

export function loadRecentReports() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((e) => e && REPORTS_BY_ID[e.type]) : []
  } catch {
    return []
  }
}

export function saveRecentReports(entries) {
  const trimmed = entries.slice(0, MAX_RECENT)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed))
  } catch {
    // storage full or blocked: history just won't persist
  }
  return trimmed
}
