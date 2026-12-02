/**
 * Formatting and data helpers for our own Meta (Facebook + Instagram) ad
 * performance, shared by the Dashboard and Analytics pages.
 */
import { useMemo, useState } from 'react'
import { customRangeDays, parseCustomPreset } from '../../lib/datePresets'

// ── Formatting ────────────────────────────────────────────────────────────────

const money = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2,
})

/** $12,480.50 — null/undefined → em dash. */
export function fmtMoney(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '—'
  return money.format(n)
}

export function fmtInt(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '—'
  return Math.round(n).toLocaleString('en-US')
}

export function fmtPct(n, decimals = 2) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '—'
  return `${Number(n).toFixed(decimals)}%`
}

/** Short axis label: 1.2K, 3.4M; `$` prefix when money. */
export function fmtAxis(n, isMoney = false) {
  const p = isMoney ? '$' : ''
  const a = Math.abs(n)
  if (a >= 1_000_000) return `${p}${+(n / 1_000_000).toFixed(1)}M`
  if (a >= 1_000) return `${p}${+(n / 1_000).toFixed(1)}K`
  return `${p}${+Number(n).toFixed(2)}`
}

/** 'YYYY-MM-DD' parsed as a local date (no timezone shift). */
function parseDay(iso) {
  const [y, m, d] = String(iso).split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

/** 'Mar 1' */
export function dayTick(iso) {
  if (!iso) return ''
  return parseDay(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

/** 'Mon, Mar 1, 2026' */
export function dayLabel(iso) {
  if (!iso) return ''
  return parseDay(iso).toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
  })
}

/** Backend returns 0 for ratios with a zero denominator — show those as "—". */
export function ratioOrNull(v) {
  return v === null || v === undefined || Number(v) === 0 ? null : Number(v)
}

/** Meta ad status → StatusPill label. */
export function adStatusLabel(status) {
  if (!status) return null
  if (status === 'ACTIVE') return 'Active'
  if (status === 'PAUSED') return 'Paused'
  if (status === 'DELETED') return 'Removed'
  const s = String(status).toLowerCase().replace(/_/g, ' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

// ── Data helpers ──────────────────────────────────────────────────────────────

/** Adds per-day CTR, CPC and CPL (cost per conversation) to the daily series. */
export function withDerived(series = []) {
  return series.map((d) => ({
    ...d,
    ctr: d.impressions ? +((d.clicks / d.impressions) * 100).toFixed(2) : null,
    cpc: d.clicks ? +(d.spend / d.clicks).toFixed(2) : null,
    cpl: d.conversations ? +(d.spend / d.conversations).toFixed(2) : null,
  }))
}

/**
 * True when there is no usable Meta data: the request failed, the backend
 * says ok:false, or nothing was recorded for the period.
 */
export function isDailyUnavailable(dailyQuery) {
  if (dailyQuery.isLoading) return false
  if (dailyQuery.isError) return true
  const d = dailyQuery.data
  return !d || d.ok === false || !Array.isArray(d.series) || d.series.length === 0
}

/**
 * Trend pill inputs from a signed % change.
 * `good` is what decides the colour: for cost metrics a drop is good.
 */
export function trendFor(pct, { lowerIsBetter = false } = {}) {
  if (pct === null || pct === undefined || Number.isNaN(pct)) return { pct: null, good: false }
  return { pct, good: lowerIsBetter ? pct < 0 : pct > 0 }
}

/** Tooltip text for trend pills; the backend compares to the equal-length period before. */
export function compareLabelFor(preset) {
  const custom = parseCustomPreset(preset)
  if (custom) {
    const n = customRangeDays(custom)
    return n === 1 ? 'vs the day before' : `vs the previous ${n} days`
  }
  return {
    today: 'vs yesterday',
    last_7d: 'vs previous 7 days',
    last_14d: 'vs previous 14 days',
    last_30d: 'vs previous 30 days',
    this_month: 'vs the same number of days before this month',
  }[preset] ?? 'vs previous period'
}

/** Client-side column sorting with nulls always last. */
export function useSortedRows(rows, initial = { key: 'spend', dir: 'desc' }) {
  const [sort, setSort] = useState(initial)
  const sorted = useMemo(() => {
    const list = [...(rows ?? [])]
    const { key, dir } = sort
    const mul = dir === 'asc' ? 1 : -1
    list.sort((a, b) => {
      const va = a[key]
      const vb = b[key]
      const na = va === null || va === undefined
      const nb = vb === null || vb === undefined
      if (na && nb) return 0
      if (na) return 1
      if (nb) return -1
      if (typeof va === 'string' || typeof vb === 'string') {
        return String(va).localeCompare(String(vb)) * mul
      }
      return (va - vb) * mul
    })
    return list
  }, [rows, sort])
  return { sorted, sort: { ...sort, onChange: setSort } }
}
