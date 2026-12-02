// Date ranges the top-bar picker offers. Values are the backend's
// `date_preset` names (see backend/app/routers/facebook_performance.py).
// A custom range is stored as "custom:YYYY-MM-DD:YYYY-MM-DD" (inclusive).
export const DATE_PRESETS = [
  { value: 'today',      label: 'Today' },
  { value: 'last_7d',    label: 'Last 7 Days' },
  { value: 'last_14d',   label: 'Last 14 Days' },
  { value: 'last_30d',   label: 'Last 30 Days' },
  { value: 'this_month', label: 'This Month' },
  { value: 'maximum',    label: 'Lifetime' },
]

export const DEFAULT_DATE_PRESET = 'last_30d'

const ISO = /^\d{4}-\d{2}-\d{2}$/

/** Local-date "YYYY-MM-DD" for a Date. */
export function toISODate(d) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Preset value for a custom range; swaps the dates if given backwards. */
export function customPreset(from, to) {
  const [a, b] = from <= to ? [from, to] : [to, from]
  return `custom:${a}:${b}`
}

/** { from, to } for a custom preset value, else null. */
export function parseCustomPreset(value) {
  if (typeof value !== 'string' || !value.startsWith('custom:')) return null
  const [, from, to] = value.split(':')
  if (!ISO.test(from ?? '') || !ISO.test(to ?? '')) return null
  return { from, to }
}

/** Inclusive number of days in a custom range. */
export function customRangeDays({ from, to }) {
  return Math.round((new Date(`${to}T00:00:00`) - new Date(`${from}T00:00:00`)) / 86_400_000) + 1
}

const fmtDay = (iso, withYear) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', ...(withYear ? { year: 'numeric' } : {}),
  })

export function datePresetLabel(value) {
  const custom = parseCustomPreset(value)
  if (custom) {
    if (custom.from === custom.to) return fmtDay(custom.from, true)
    const sameYear = custom.from.slice(0, 4) === custom.to.slice(0, 4)
    return `${fmtDay(custom.from, !sameYear)} – ${fmtDay(custom.to, true)}`
  }
  return DATE_PRESETS.find((p) => p.value === value)?.label ?? 'Lifetime'
}

/** Percent change from previous to current; null when there is nothing to compare. */
export function pctChange(current, previous) {
  if (current === null || current === undefined) return null
  if (previous === null || previous === undefined || Number(previous) === 0) return null
  return +(((current - previous) / Math.abs(previous)) * 100).toFixed(1)
}
