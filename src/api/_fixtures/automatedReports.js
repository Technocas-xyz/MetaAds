// Sample data for Automated Reports & Alerts (VITE_USE_MOCKS=true, local preview only).
// Mirrors the shape returned by backend/app/services/report_builder.py.

export const FREQUENCIES = [
  { value: 'hourly',         label: 'Every Hour',      hours: 1,  badge: 'Hourly Report', title: 'Hourly Ads Performance Report',  prev: 'previous hour' },
  { value: 'every_3_hours',  label: 'Every 3 Hours',   hours: 3,  badge: '3-Hour Report', title: '3-Hour Ads Performance Report',  prev: 'previous 3 hours' },
  { value: 'every_6_hours',  label: 'Every 6 Hours',   hours: 6,  badge: '6-Hour Report', title: '6-Hour Ads Performance Report',  prev: 'previous 6 hours' },
  { value: 'every_12_hours', label: 'Every 12 Hours',  hours: 12, badge: '12-Hour Report', title: '12-Hour Ads Performance Report', prev: 'previous 12 hours' },
  { value: 'daily',          label: 'Daily (9:00 AM)', hours: 24, badge: 'Daily Report',  title: 'Daily Ads Performance Summary',  prev: 'previous day' },
]

export const CAMPAIGNS = [
  { id: 'c1', name: 'Custom T-Shirts – Sales', active: true,
    ads: [{ id: 'a1', name: 'T-Shirt Carousel – Summer' }, { id: 'a2', name: 'T-Shirt Video – UGC' }] },
  { id: 'c2', name: 'DTF Transfers – Leads', active: true,
    ads: [{ id: 'a3', name: 'DTF Lead Form – Bulk Pricing' }, { id: 'a4', name: 'DTF Static – Free Sample' }] },
  { id: 'c3', name: 'Hoodies – Conversions', active: true,
    ads: [{ id: 'a5', name: 'Hoodie Drop – Winter' }] },
  { id: 'c4', name: 'Apparel – Retargeting', active: true,
    ads: [{ id: 'a6', name: 'Retargeting – Cart Viewers' }, { id: 'a7', name: 'Retargeting – Messenger' }] },
  { id: 'c5', name: 'Bulk Orders – Awareness', active: false,
    ads: [{ id: 'a8', name: 'Bulk Orders – Brand Video' }] },
]

// Per-hour base numbers for each ad: [spend, impressions, clicks, leads, messages]
const BASE = {
  a1: [7.2, 1900, 86, 1, 3], a2: [5.6, 1500, 58, 0, 3],
  a3: [6.1, 1400, 55, 2, 1], a4: [3.3, 900, 30, 1, 1],
  a5: [9.5, 2400, 50, 1, 2],
  a6: [10.1, 2600, 33, 0, 1], a7: [6.7, 1750, 19, 0, 1],
}

const KPI = {
  spend:       ['Ad Spend', 'money', null],
  impressions: ['Impressions', 'int', 'up'],
  clicks:      ['Clicks', 'int', 'up'],
  ctr:         ['CTR', 'pct', 'up'],
  cpc:         ['CPC', 'money', 'down'],
  cpm:         ['CPM', 'money', 'down'],
  leads:       ['Leads', 'int', 'up'],
  messages:    ['Messages', 'int', 'up'],
  cpl:         ['CPL', 'money', 'down'],
}

// Deterministic "noise" so a given hour always looks the same.
function wobble(seed) {
  const x = Math.sin(seed * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

function derive(t) {
  const results = t.leads + t.messages
  return {
    ...t,
    results,
    ctr: t.impressions ? (t.clicks / t.impressions) * 100 : null,
    cpc: t.clicks ? t.spend / t.clicks : null,
    cpm: t.impressions ? (t.spend / t.impressions) * 1000 : null,
    cpl: results ? t.spend / results : null,
  }
}

function sum(list) {
  const t = { spend: 0, impressions: 0, clicks: 0, leads: 0, messages: 0 }
  for (const m of list) for (const k of Object.keys(t)) t[k] += m[k]
  return derive(t)
}

function adHours(adId, hourIndex, hours) {
  const [s, i, c, l, m] = BASE[adId]
  const t = { spend: 0, impressions: 0, clicks: 0, leads: 0, messages: 0 }
  for (let h = 0; h < hours; h++) {
    const n = wobble(hourIndex * 31 + h * 7 + adId.charCodeAt(1))
    const f = 0.8 + n * 0.45
    t.spend += +(s * f).toFixed(2)
    t.impressions += Math.round(i * f)
    t.clicks += Math.round(c * (0.75 + n * 0.55))
    t.leads += n > 0.55 ? l : Math.max(0, l - 1)
    t.messages += n > 0.3 ? m : Math.max(0, m - 1)
  }
  return t
}

const pct = (cur, prev) => (cur == null || !prev ? null : ((cur - prev) / prev) * 100)

function changes(cur, prev) {
  const out = {}
  for (const k of Object.keys(KPI)) out[k] = pct(cur[k], prev[k])
  if (cur.ctr != null && prev.ctr != null) out.ctr_pp = cur.ctr - prev.ctr
  return out
}

function rate(m, base) {
  if (m.impressions < 100) return 'low_data'
  const ratios = []
  if (base.ctr && m.ctr != null) ratios.push(m.ctr / base.ctr)
  if (base.results) {
    if (m.results) ratios.push(base.cpl / m.cpl)
    else if (m.spend >= 1.5 * base.cpl) return 'needs_attention'
  }
  if (!ratios.length) return 'good'
  const score = ratios.reduce((a, r) => a + Math.min(r, 2), 0) / ratios.length
  if (score >= 1.15) return 'excellent'
  if (score >= 0.95) return 'good'
  if (score >= 0.75) return 'monitor'
  return 'needs_attention'
}

const fmtTime = (d) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
const fmtDay = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

const NOTES = {
  excellent: ['Strong CTR and the lowest cost per result in the account.', 'Consider moving more budget here.'],
  good: ['Steady performance in line with the account average.', 'Keep running.'],
  monitor: ['Clicks are slipping and cost per result is creeping up.', 'Watch over the next few hours before changing anything.'],
  needs_attention: ['Spending without enough results; CPC is well above average.', 'Review the audience or refresh the creative.'],
  low_data: ['Not enough delivery in this period to judge yet.', 'Wait for more data.'],
}

/** Build a sample report for the given form settings. */
export function sampleReport(cfg, now = new Date()) {
  const freq = FREQUENCIES.find((f) => f.value === cfg.frequency) ?? FREQUENCIES[0]
  const end = new Date(now)
  if (freq.value === 'daily') end.setHours(0, 0, 0, 0)
  else end.setMinutes(0, 0, 0)
  const start = new Date(end.getTime() - freq.hours * 3600_000)
  const hourIndex = Math.floor(start.getTime() / 3600_000)

  const inScope = (c, a) => cfg.campaign_scope !== 'specific'
    || cfg.campaign_ids.includes(c.id) || cfg.ad_ids.includes(a.id)
  const rows = []
  for (const c of CAMPAIGNS.filter((x) => x.active)) {
    for (const a of c.ads) {
      if (!BASE[a.id] || !inScope(c, a)) continue
      rows.push({ c, a, cur: derive(adHours(a.id, hourIndex, freq.hours)), prev: derive(adHours(a.id, hourIndex - freq.hours, freq.hours)) })
    }
  }
  const label = freq.value === 'daily'
    ? fmtDay(start)
    : `${fmtDay(start)} • ${fmtTime(start)} – ${fmtTime(end)}`
  const base = {
    report_name: cfg.name, frequency: freq.value, frequency_label: freq.label, badge: freq.badge,
    title: freq.title, template: cfg.template, currency: 'USD', compare_label: freq.prev,
    metrics: cfg.metrics, period: { start: start.toISOString(), end: end.toISOString(), label, timezone: cfg.timezone },
    generated_at: new Date().toISOString(),
  }
  if (cfg.campaign_scope === 'specific' && !cfg.campaign_ids.length && !cfg.ad_ids.length) {
    return { ...base, status: 'no_data', message: 'Select at least one campaign or ad for this report.' }
  }
  if (!rows.length) return { ...base, status: 'no_data', message: `No ad delivery for ${label}.` }

  const totals = sum(rows.map((r) => r.cur))
  const previous = sum(rows.map((r) => r.prev))
  const historical = { ...sum(rows.map((r) => derive(adHours(r.a.id, hourIndex - 24 * 3, freq.hours)))), days: 7 }

  const ads = rows.map((r) => {
    const status = rate(r.cur, totals)
    return {
      id: r.a.id, name: r.a.name, campaign_id: r.c.id, campaign_name: r.c.name,
      metrics: r.cur, previous: r.prev, changes: changes(r.cur, r.prev), status,
      ...(cfg.ai_enabled ? { note: NOTES[status][0], action: NOTES[status][1] } : {}),
    }
  }).sort((a, b) => b.metrics.spend - a.metrics.spend)

  const campaigns = CAMPAIGNS.filter((c) => rows.some((r) => r.c.id === c.id)).map((c) => {
    const mine = rows.filter((r) => r.c.id === c.id)
    const m = sum(mine.map((r) => r.cur))
    const p = sum(mine.map((r) => r.prev))
    return { id: c.id, name: c.name, metrics: m, previous: p, changes: changes(m, p), status: rate(m, totals) }
  })

  const keys = cfg.metrics.flatMap((k) => (k === 'results' ? ['leads', 'messages'] : [k]))
  const kpis = Object.keys(KPI).filter((k) => keys.includes(k)).map((k) => {
    const [lbl, kind, better] = KPI[k]
    const ch = pct(totals[k], previous[k])
    return {
      key: k, label: lbl, kind, value: totals[k], previous: previous[k], change_pct: ch,
      change_pp: k === 'ctr' ? totals.ctr - previous.ctr : null,
      historical: historical[k], historical_change_pct: pct(totals[k], historical[k]),
      good: better && ch != null && Math.abs(ch) >= 0.5 ? (ch > 0) === (better === 'up') : null,
    }
  })

  const ctrCh = pct(totals.ctr, previous.ctr) ?? 0
  const cpcCh = pct(totals.cpc, previous.cpc) ?? 0
  const score = (ctrCh - cpcCh) / 2
  const trend = score > 5 ? { key: 'improving', label: 'Performance Improving' }
    : score < -5 ? { key: 'declining', label: 'Performance Declining' }
      : { key: 'stable', label: 'Performance Stable' }

  const best = campaigns.find((c) => c.status === 'excellent')
  const worst = campaigns.find((c) => c.status === 'needs_attention' || c.status === 'monitor')
  const sign = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`
  return {
    ...base, status: 'ok', notes: [], totals, previous, historical,
    totals_changes: changes(totals, previous),
    historical_label: freq.value === 'daily' ? '7-day average for this day' : '7-day average for this time',
    trend, kpis, campaigns, ads, stopped_ads: [],
    ai: cfg.ai_enabled ? {
      used: true,
      summary: `Your overall performance has changed by ${sign(pct(totals.impressions, previous.impressions) ?? 0)} in impressions and ${sign(pct(totals.clicks, previous.clicks) ?? 0)} in clicks compared to the ${freq.prev}.`
        + (best ? ` ${best.name} is performing well with strong CTR and lower cost per result.` : '')
        + (worst ? ` ${worst.name} needs closer monitoring due to higher CPC.` : ''),
      recommended_action: 'Continue running top-performing ads and review the retargeting audience or creative.',
    } : null,
  }
}

export function deliverySummary(report) {
  if (report.status !== 'ok') return { period_label: report.period.label, message: report.message }
  return {
    period_label: report.period.label, trend: report.trend.label, spend: report.totals.spend,
    results: report.totals.results, currency: report.currency, ads: report.ads.length, campaigns: report.campaigns.length,
  }
}

/** Minimal email HTML for the history viewer in mock mode. */
export function sampleEmailHtml(report) {
  if (report.status !== 'ok') return `<p style="font-family:sans-serif">${report.message}</p>`
  const rows = report.campaigns.map((c) => `<tr><td>${c.name}</td><td>${c.metrics.ctr?.toFixed(2)}%</td><td>$${c.metrics.cpc?.toFixed(2)}</td><td>${c.metrics.results}</td><td>${c.status}</td></tr>`).join('')
  return `<!doctype html><html><body style="font-family:Segoe UI,Arial,sans-serif;background:#eef2f7;padding:24px">
<div style="max-width:640px;margin:auto;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0">
<div style="background:#0b2a6f;color:#fff;padding:20px 24px"><b style="font-size:22px">Decoinks</b><div style="color:#c7d2fe;font-size:13px">Ad Intelligence Report · ${report.badge}</div></div>
<div style="padding:20px 24px"><h2 style="margin:0">${report.title}</h2><p style="color:#64748b">${report.period.label} · ${report.trend.label}</p>
<table width="100%" style="border-collapse:collapse;font-size:13px">${rows}</table>
${report.ai ? `<p style="background:#eff6ff;padding:14px;border-radius:10px">${report.ai.summary}</p>` : ''}
<p style="color:#64748b;font-size:11px">Sample email (local preview data). AI notes are recommendations only — no ads were changed.</p></div></div></body></html>`
}
