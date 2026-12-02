export const ROLE_STYLE = {
  admin:            'bg-primary-50 text-primary-700',
  analyst:          'bg-violet-50 text-violet-700',
  campaign_manager: 'bg-sky-50 text-sky-700',
  researcher:       'bg-emerald-50 text-emerald-700',
  viewer:           'bg-slate-100 text-slate-700',
}

export function initials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?'
}

/** "Just now", "2 hours ago", "1 day ago", "Never". */
export function lastActiveText(iso, now = Date.now()) {
  if (!iso) return 'Never'
  const mins = Math.floor((now - new Date(iso).getTime()) / 60_000)
  if (mins < 1) return 'Just now'
  const plural = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'} ago`
  if (mins < 60) return plural(mins, 'minute')
  const hours = Math.floor(mins / 60)
  if (hours < 24) return plural(hours, 'hour')
  const days = Math.floor(hours / 24)
  if (days < 30) return plural(days, 'day')
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}
