// Shared helpers for the Automated Reports & Alerts page.

export const METRICS = [
  { key: 'spend', label: 'Ad Spend' },
  { key: 'impressions', label: 'Impressions' },
  { key: 'clicks', label: 'Clicks' },
  { key: 'ctr', label: 'CTR' },
  { key: 'cpc', label: 'CPC' },
  { key: 'cpm', label: 'CPM' },
  { key: 'results', label: 'Results (Leads/Messages)' },
  { key: 'cpl', label: 'CPL' },
]

export const FALLBACK_FREQUENCIES = [
  { value: 'hourly', label: 'Every Hour' },
  { value: 'every_3_hours', label: 'Every 3 Hours' },
  { value: 'every_6_hours', label: 'Every 6 Hours' },
  { value: 'every_12_hours', label: 'Every 12 Hours' },
  { value: 'daily', label: 'Daily (9:00 AM)' },
]

export const FALLBACK_TEMPLATES = [
  { value: 'professional', label: 'Professional (Recommended)' },
  { value: 'compact', label: 'Compact' },
]

export const TEMPLATE_HELP = {
  professional: 'Totals, campaign table, AI summary and a note for every ad.',
  compact: 'Totals, campaign table and AI summary only.',
}

export const FREQUENCY_NOUN = {
  hourly: 'hourly', every_3_hours: '3-hour', every_6_hours: '6-hour', every_12_hours: '12-hour', daily: 'daily',
}

export const browserTimeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

export function defaultForm(overrides = {}) {
  return {
    id: null,
    name: 'Hourly Ads Performance Report',
    enabled: true,
    frequency: 'hourly',
    timezone: browserTimeZone(),
    recipients: [],
    campaign_scope: 'all',
    campaign_ids: [],
    ad_ids: [],
    metrics: METRICS.map((m) => m.key),
    ai_enabled: true,
    alerts_enabled: true,
    template: 'professional',
    ...overrides,
  }
}

/** Saved report -> form state (only the fields the form edits). */
export function formFromReport(r) {
  const base = defaultForm()
  return Object.fromEntries(Object.keys(base).map((k) => [k, r[k] ?? base[k]]))
}

function offsetOf(tz) {
  try {
    const part = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' })
      .formatToParts(new Date()).find((p) => p.type === 'timeZoneName')?.value ?? 'GMT'
    return part === 'GMT' ? 'GMT+00:00' : part
  } catch {
    return 'GMT+00:00'
  }
}

const minutes = (off) => {
  const m = /GMT([+-])(\d{2}):(\d{2})/.exec(off)
  return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0
}

let tzCache = null
/** [{ value: 'Asia/Karachi', label: '(GMT+05:00) Karachi' }] sorted by offset. */
export function timeZoneOptions() {
  if (tzCache) return tzCache
  let zones = []
  try {
    zones = Intl.supportedValuesOf('timeZone')
  } catch {
    zones = [browserTimeZone()]
  }
  if (!zones.includes('UTC')) zones = ['UTC', ...zones]
  tzCache = zones
    .map((tz) => {
      const off = offsetOf(tz)
      const city = (tz.split('/').pop() ?? tz).replace(/_/g, ' ')
      return { value: tz, label: `(${off}) ${city}`, title: tz, sort: minutes(off) }
    })
    .sort((a, b) => a.sort - b.sort || a.label.localeCompare(b.label))
  return tzCache
}

const CURRENCY = { USD: '$', EUR: '€', GBP: '£', INR: '₹', PKR: 'Rs ', AUD: 'A$', CAD: 'C$', JPY: '¥' }

export function money(v, currency = 'USD') {
  if (v == null) return '—'
  return `${CURRENCY[currency] ?? `${currency} `}${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function fmtValue(kind, v, currency) {
  if (v == null) return '—'
  if (kind === 'money') return money(v, currency)
  if (kind === 'pct') return `${v.toFixed(2)}%`
  return Math.round(v).toLocaleString('en-US')
}

export const signed = (v, digits = 1, unit = '%') => (v == null ? '' : `${v >= 0 ? '+' : ''}${v.toFixed(digits)}${unit}`)

/** "Today, 3:00 PM" / "Yesterday, 9:00 AM" / "Nov 28, 3:00 PM" */
export function historyTime(iso, now = new Date()) {
  const d = new Date(iso)
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  const day = new Date(d); day.setHours(0, 0, 0, 0)
  const today = new Date(now); today.setHours(0, 0, 0, 0)
  const diff = Math.round((today - day) / 86_400_000)
  if (diff === 0) return `Today, ${time}`
  if (diff === 1) return `Yesterday, ${time}`
  return `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${time}`
}

export const AD_STATUS = {
  excellent: { label: 'Excellent', cls: 'bg-green-100 text-green-700' },
  good: { label: 'Good', cls: 'bg-emerald-50 text-emerald-700' },
  monitor: { label: 'Monitor', cls: 'bg-amber-100 text-amber-700' },
  needs_attention: { label: 'Needs Attention', cls: 'bg-red-100 text-red-600' },
  low_data: { label: 'Low Data', cls: 'bg-slate-100 text-slate-600' },
}

export const DELIVERY_STATUS = {
  sent: { label: 'Sent', cls: 'bg-green-100 text-green-700' },
  failed: { label: 'Failed', cls: 'bg-red-100 text-red-600' },
  skipped: { label: 'Skipped', cls: 'bg-slate-100 text-slate-600' },
}

export const DELIVERY_KIND = { report: 'Scheduled', test: 'Test', alert: 'Alert' }

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const isEmail = (v) => EMAIL_RE.test(v.trim())

/** First problem with the form, or null. `forSave` also requires recipients when enabled. */
export function formProblem(form, { forSave = false, forTest = false } = {}) {
  if (!form.name.trim()) return 'Report name is required'
  if ((forTest || (forSave && form.enabled)) && !form.recipients.length) return 'Add at least one recipient'
  if (!form.metrics.length) return 'Select at least one metric'
  if (form.campaign_scope === 'specific' && !form.campaign_ids.length && !form.ad_ids.length) {
    return 'Select at least one campaign or ad'
  }
  return null
}
