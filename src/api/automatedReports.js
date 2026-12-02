import client, { USE_MOCKS, loadMock, mock, saveMock } from './transport'
import {
  CAMPAIGNS, FREQUENCIES, deliverySummary, sampleEmailHtml, sampleReport,
} from './_fixtures/automatedReports'

// Automated Reports & Alerts. Real backend: backend/app/routers/automated_reports.py.
// With VITE_USE_MOCKS=true a small in-memory store stands in for it (resets on reload).

const BASE = '/automated-reports'

const METRIC_OPTIONS = [
  ['spend', 'Ad Spend'], ['impressions', 'Impressions'], ['clicks', 'Clicks'], ['ctr', 'CTR'],
  ['cpc', 'CPC'], ['cpm', 'CPM'], ['leads', 'Leads'], ['messages', 'Messages'], ['cpl', 'CPL'],
  ['results', 'Results (Leads + Messages)'],
]

// ── Mock store ──────────────────────────────────────────────────────────────
const uid = () => `m-${Math.random().toString(36).slice(2, 10)}`
const hoursAgo = (h) => new Date(Date.now() - h * 3600_000)

const withoutHtml = (d) => {
  const copy = { ...d }
  delete copy.html
  return copy
}

const fail = (message) => Promise.reject(Object.assign(new Error(message), { response: { data: { detail: message } } }))

let reports = loadMock('auto-reports', [])
let rules = loadMock('alert-rules', null) ?? [
  { id: 'r-1', name: 'High cost per result', enabled: true, metric: 'cpl', operator: 'gt', threshold: 5,
    level: 'ad', min_spend: 2, cooldown_hours: 6, last_triggered_at: hoursAgo(3).toISOString(), created_at: hoursAgo(72).toISOString() },
  { id: 'r-2', name: 'CTR drop', enabled: true, metric: 'ctr', operator: 'drop_pct', threshold: 25,
    level: 'campaign', min_spend: 0, cooldown_hours: 6, last_triggered_at: null, created_at: hoursAgo(48).toISOString() },
]
const SAMPLE_CFG = {
  name: 'Hourly Ads Performance Report', frequency: 'hourly', timezone: 'Asia/Karachi', campaign_scope: 'all',
  campaign_ids: [], ad_ids: [], metrics: ['spend', 'impressions', 'clicks', 'ctr', 'cpc', 'results'], ai_enabled: true, template: 'professional',
}
let history = loadMock('report-history', null) ?? [1, 2, 3, 4, 5, 6].map((h) => {
  const at = hoursAgo(h)
  at.setMinutes(20, 0, 0)
  const rep = sampleReport(SAMPLE_CFG, at)
  return {
    id: `h-${h}`, report_id: null, report_name: SAMPLE_CFG.name, kind: 'report', status: 'sent',
    period_start: rep.period.start, period_end: rep.period.end,
    recipients: ['hassu@decoinks.com', 'marketing@decoinks.com'],
    subject: `${SAMPLE_CFG.name} · ${rep.period.label}`, summary: deliverySummary(rep), error: null,
    created_at: at.toISOString(), html: sampleEmailHtml(rep),
  }
})

function persist() {
  saveMock('auto-reports', reports)
  saveMock('alert-rules', rules)
  saveMock('report-history', history)
}

function nextRun(frequency) {
  const d = new Date()
  if (frequency === 'daily') {
    d.setHours(9, 0, 0, 0)
    if (d <= new Date()) d.setDate(d.getDate() + 1)
    return d.toISOString()
  }
  const step = FREQUENCIES.find((f) => f.value === frequency)?.hours ?? 1
  d.setMinutes(20, 0, 0)
  if (d <= new Date()) d.setHours(d.getHours() + 1)
  while (d.getHours() % step) d.setHours(d.getHours() + 1)
  return d.toISOString()
}

function validate(body) {
  if (!body.name?.trim()) return 'Report name is required'
  if (body.enabled && !body.recipients.length) return 'Add at least one recipient'
  if (body.campaign_scope === 'specific' && !body.campaign_ids.length && !body.ad_ids.length) {
    return 'Select at least one campaign or ad'
  }
  if (!body.metrics.length) return 'Select at least one metric'
  return null
}

function logDelivery(entry) {
  const d = { id: uid(), created_at: new Date().toISOString(), error: null, ...entry }
  history = [d, ...history].slice(0, 100)
  persist()
  return withoutHtml(d)
}

// ── API ─────────────────────────────────────────────────────────────────────

export const getAutomationStatus = () => (USE_MOCKS
  ? mock({
    email_configured: true, meta_configured: true, ai_configured: true,
    account: { name: 'Decoinks', timezone: 'Asia/Karachi', currency: 'USD' }, send_minute: 20,
    frequencies: FREQUENCIES.map(({ value, label }) => ({ value, label })),
    templates: [{ value: 'professional', label: 'Professional (Recommended)' }, { value: 'compact', label: 'Compact' }],
    alert_metrics: METRIC_OPTIONS.map(([value, label]) => ({ value, label })),
    alert_operators: [
      { value: 'gt', label: 'above' }, { value: 'lt', label: 'below' },
      { value: 'rise_pct', label: 'rose by at least' }, { value: 'drop_pct', label: 'dropped by at least' },
    ],
  })
  : client.get(`${BASE}/status`).then((r) => r.data))

export const listReportCampaigns = () => (USE_MOCKS
  ? mock({ campaigns: CAMPAIGNS, active_count: CAMPAIGNS.filter((c) => c.active).length })
  : client.get(`${BASE}/campaigns`).then((r) => r.data))

export const listAutomatedReports = () => (USE_MOCKS
  ? mock(reports)
  : client.get(BASE).then((r) => r.data))

export function saveAutomatedReport({ id, ...body }) {
  if (!USE_MOCKS) {
    return (id ? client.put(`${BASE}/${id}`, body) : client.post(BASE, body)).then((r) => r.data)
  }
  const err = validate(body)
  if (err) return fail(err)
  const saved = {
    ...body, id: id ?? uid(), next_run_at: body.enabled ? nextRun(body.frequency) : null,
    last_run_at: null, created_at: new Date().toISOString(),
  }
  reports = id ? reports.map((r) => (r.id === id ? saved : r)) : [...reports, saved]
  persist()
  return mock(saved)
}

export function deleteAutomatedReport(id) {
  if (!USE_MOCKS) return client.delete(`${BASE}/${id}`).then((r) => r.data)
  reports = reports.filter((r) => r.id !== id)
  persist()
  return mock({ id, deleted: true })
}

export function previewReport(body) {
  if (!USE_MOCKS) return client.post(`${BASE}/preview`, body, { timeout: 120_000 }).then((r) => r.data)
  return new Promise((res) => window.setTimeout(() => res(sampleReport(body)), 700))
}

export function sendTestReport(body) {
  if (!USE_MOCKS) return client.post(`${BASE}/test`, body, { timeout: 120_000 }).then((r) => r.data)
  if (!body.recipients.length) return fail('Add at least one recipient')
  const rep = sampleReport(body)
  return mock(logDelivery({
    report_id: body.report_id ?? null, report_name: body.name, kind: 'test',
    status: rep.status === 'ok' ? 'sent' : 'skipped', period_start: rep.period.start, period_end: rep.period.end,
    recipients: body.recipients, subject: `[Test] ${body.name} · ${rep.period.label}`,
    summary: deliverySummary(rep), error: rep.status === 'ok' ? null : rep.message, html: sampleEmailHtml(rep),
  }))
}

export function listDeliveries({ limit = 20, offset = 0, kind, status } = {}) {
  if (!USE_MOCKS) {
    return client.get(`${BASE}/history`, { params: { limit, offset, kind, status } }).then((r) => r.data)
  }
  const items = history
    .filter((d) => (!kind || d.kind === kind) && (!status || d.status === status))
    .map(withoutHtml)
  return mock({ items: items.slice(offset, offset + limit), total: items.length })
}

export function getDelivery(id) {
  if (!USE_MOCKS) return client.get(`${BASE}/history/${id}`).then((r) => r.data)
  const d = history.find((x) => x.id === id)
  return d ? mock(d) : fail('Not found')
}

export const listAlertRules = () => (USE_MOCKS
  ? mock(rules)
  : client.get(`${BASE}/alert-rules`).then((r) => r.data))

export function saveAlertRule({ id, ...body }) {
  if (!USE_MOCKS) {
    return (id ? client.put(`${BASE}/alert-rules/${id}`, body) : client.post(`${BASE}/alert-rules`, body)).then((r) => r.data)
  }
  const existing = rules.find((r) => r.id === id)
  const saved = { last_triggered_at: null, created_at: new Date().toISOString(), ...existing, ...body, id: id ?? uid() }
  rules = id ? rules.map((r) => (r.id === id ? saved : r)) : [...rules, saved]
  persist()
  return mock(saved)
}

export function deleteAlertRule(id) {
  if (!USE_MOCKS) return client.delete(`${BASE}/alert-rules/${id}`).then((r) => r.data)
  rules = rules.filter((r) => r.id !== id)
  persist()
  return mock({ id, deleted: true })
}

export function checkAlertRulesNow() {
  if (!USE_MOCKS) return client.post(`${BASE}/alert-rules/check`).then((r) => r.data)
  return mock(null)
}
