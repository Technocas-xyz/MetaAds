// Sample data for VITE_USE_MOCKS=true (local preview only).
import { customRangeDays, parseCustomPreset } from '../../lib/datePresets'

const CAMPAIGNS = [
  { name: 'Custom T-Shirts – Sales',   objective: 'OUTCOME_SALES',      status: 'ACTIVE' },
  { name: 'DTF Transfers – Leads',     objective: 'OUTCOME_LEADS',      status: 'ACTIVE' },
  { name: 'Hoodies – Conversions',     objective: 'OUTCOME_SALES',      status: 'ACTIVE' },
  { name: 'Bulk Orders – Awareness',   objective: 'OUTCOME_AWARENESS',  status: 'PAUSED' },
  { name: 'Apparel – Retargeting',     objective: 'OUTCOME_ENGAGEMENT', status: 'ACTIVE' },
]

const ADS = CAMPAIGNS.flatMap((c, ci) =>
  [0, 1].map((k) => {
    const spend = [1720, 1520, 1460, 1220, 1180, 940, 520, 460, 820, 640][ci * 2 + k]
    const clicks = Math.round(spend * (18 + ci * 2 + k))
    const impressions = clicks * (28 + ci)
    const conversations = Math.round(spend / (2.1 + ci * 0.25 + k * 0.1))
    return {
      id: `mock-ad-${ci}-${k}`,
      meta_ad_id: `2385${ci}${k}0000000`,
      name: `${c.name.split(' – ')[0]} — Creative ${k + 1}`,
      campaign: c.name,
      campaign_id: `cmp-${ci}`,
      campaign_objective: c.objective,
      adset: `${c.name.split(' – ')[0]} Audience`,
      status: c.status,
      created_time: `2026-10-${10 + ci}T09:00:00Z`,
      thumbnail_url: null,
      spend,
      impressions,
      clicks,
      inline_link_clicks: Math.round(clicks * 0.8),
      ctr: +(clicks / impressions * 100).toFixed(4),
      cpc: +(spend / clicks).toFixed(2),
      cpm: +(spend / impressions * 1000).toFixed(2),
      conversations,
      first_replies: Math.round(conversations * 0.7),
      cost_per_convo: +(spend / conversations).toFixed(2),
      eligible: true,
      rank: ci * 2 + k + 1,
    }
  })
)

function sum(key) { return ADS.reduce((s, a) => s + a[key], 0) }

export const report = {
  ok: true,
  source: 'database',
  reporting_period: 'Last 30 days',
  summary: {
    total_ads: ADS.length,
    active_ads: ADS.filter((a) => a.status === 'ACTIVE').length,
    paused_ads: ADS.filter((a) => a.status === 'PAUSED').length,
    total_spend: sum('spend'),
    total_impressions: sum('impressions'),
    total_clicks: sum('clicks'),
    total_link_clicks: sum('inline_link_clicks'),
    total_conversations: sum('conversations'),
    blended_ctr: +(sum('clicks') / sum('impressions') * 100).toFixed(4),
    blended_cpc: +(sum('spend') / sum('clicks')).toFixed(2),
    cost_per_conversation: +(sum('spend') / sum('conversations')).toFixed(2),
  },
  winners: {},
  ads: ADS,
  campaigns: CAMPAIGNS.map((c) => c.name),
  data_freshness: { last_sync: '2026-11-29T22:10:00Z', last_sync_status: 'completed' },
}

export function daily(datePreset = 'last_30d') {
  const custom = parseCustomPreset(datePreset)
  const days = custom
    ? customRangeDays(custom)
    : { today: 1, last_7d: 7, last_14d: 14, last_30d: 30, this_month: 30, maximum: 60 }[datePreset] ?? 30
  // Series ends on the range's last day (yesterday for "last N days").
  const end = custom ? new Date(`${custom.to}T00:00:00`) : new Date()
  const offset = custom || datePreset === 'today' ? 1 : 0
  const series = Array.from({ length: days }, (_, i) => {
    const d = new Date(end)
    d.setDate(end.getDate() - (days - i) + offset)
    const t = i / days
    const spend = Math.round(300 + 260 * t + 60 * Math.sin(i / 2))
    const clicks = Math.round(spend * (6.2 + Math.cos(i / 3)))
    return {
      date: d.toISOString().slice(0, 10),
      spend,
      impressions: clicks * 30,
      clicks,
      conversations: Math.round(spend / 2.5),
    }
  })
  const totals = (rows, f = 1) => {
    const spend = rows.reduce((s, r) => s + r.spend, 0) * f
    const impressions = Math.round(rows.reduce((s, r) => s + r.impressions, 0) * f)
    const clicks = Math.round(rows.reduce((s, r) => s + r.clicks, 0) * f)
    const conversations = Math.round(rows.reduce((s, r) => s + r.conversations, 0) * f * 0.94)
    return {
      spend: +spend.toFixed(2), impressions, clicks, conversations,
      ctr: +(clicks / impressions * 100).toFixed(4),
      cpc: +(spend / clicks).toFixed(2),
      cost_per_conversation: +(spend / conversations).toFixed(2),
    }
  }
  return {
    date_preset: datePreset,
    series,
    totals: totals(series),
    previous_totals: datePreset === 'maximum' ? null : totals(series, 0.85),
  }
}

export const status = {
  token_present: true,
  account_id_set: true,
  account_id_preview: 'act_123456...',
  api_version: 'v21.0',
  connection_test: { ok: true },
}

export const syncStatus = {
  current: { running: false },
  history: [
    { id: 's1', sync_type: 'active', status: 'completed', started_at: '2026-11-29T22:00:00Z', completed_at: '2026-11-29T22:10:00Z', ads_received: 10 },
  ],
}
