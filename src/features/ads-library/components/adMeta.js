/* global URL */
// Small, pure helpers shared by the Competitor Ads grid/table, the Ad Details
// page and the Competitors table. Everything here derives from real ad /
// competitor fields — nothing is invented.

const PLATFORM_NAMES = {
  facebook:           'Facebook',
  instagram:          'Instagram',
  messenger:          'Messenger',
  'audience network': 'Audience Network',
  tiktok:             'TikTok',
  youtube:            'YouTube',
}

/**
 * The scraper stores placements as a comma list ("Facebook,Instagram" or
 * "facebook"); manual ads store a single name. Normalise to display names.
 */
export function parsePlatforms(platform) {
  if (!platform) return []
  const names = String(platform)
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => PLATFORM_NAMES[p.toLowerCase()] ?? p)
  return [...new Set(names)]
}

/** Ads are live unless the scraper marked them removed from the Ad Library. */
export function isAdLive(ad) {
  return ad?.status !== 'removed'
}

export function liveStatusLabel(ad) {
  return isAdLive(ad) ? 'Active' : 'Removed'
}

/** Review status of an ad (approved / pending / flagged / rejected / removed). */
export const REVIEW_STATUS_LABEL = {
  approved: 'Approved',
  pending:  'Pending',
  flagged:  'Flagged',
  rejected: 'Rejected',
  removed:  'Removed',
}

/** Options for the right-aligned status select on Competitor Ads (backend `status` param). */
export const AD_STATUS_OPTIONS = [
  { value: '',         label: 'All Ads' },
  { value: 'approved', label: 'Approved Ads' },
  { value: 'pending',  label: 'Pending Review' },
  { value: 'flagged',  label: 'Flagged Ads' },
  { value: 'removed',  label: 'Removed Ads' },
]

export function fmtDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function daysLabel(n) {
  if (n == null || Number.isNaN(Number(n))) return '—'
  const v = Number(n)
  return `${v.toLocaleString()} ${v === 1 ? 'day' : 'days'}`
}

/** "Started 6 days ago" style phrase from the server-computed running days. */
export function startedAgo(days) {
  if (days == null) return null
  if (days <= 0) return 'Started today'
  if (days === 1) return 'Started yesterday'
  return `Started ${days} days ago`
}

/** Hostname without "www." for a URL or bare domain; null when unparseable. */
export function domainOf(url) {
  if (!url) return null
  try {
    const withProto = /^https?:\/\//i.test(url) ? url : `https://${url}`
    return new URL(withProto).hostname.replace(/^www\./i, '')
  } catch {
    return null
  }
}

/** Analysis state; fixtures may omit `analysis_status`, so fall back to the data present. */
export function analysisStatusOf(ad) {
  if (ad?.analysis_status) return ad.analysis_status
  return ad?.ai_insights || ad?.analysis ? 'analyzed' : 'pending'
}

export function confidenceLevel(score) {
  if (score == null) return null
  return score >= 70 ? 'High' : score >= 40 ? 'Medium' : 'Low'
}
