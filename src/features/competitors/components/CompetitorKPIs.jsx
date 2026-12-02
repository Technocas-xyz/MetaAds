import {
  BarChart2, CheckCircle2, XCircle, Timer, Trophy, Clock, Users2, Globe,
} from 'lucide-react'
import { cn } from '../../../lib/utils'

const fmt = (n) => (n == null || Number.isNaN(Number(n)) ? '—' : Number(n).toLocaleString())

function sum(list, pick) {
  return list.reduce((acc, c) => acc + (Number(pick(c)) || 0), 0)
}

/**
 * Compact summary strip (the mockup has no KPI row, so this stays slim).
 * Values come from /competitors/summary; when a field is missing (older API or
 * mock fixture) it is derived from the loaded competitor list instead.
 */
export default function CompetitorKPIs({ summary, isLoading, winningDays = 30, competitors = [] }) {
  if (isLoading) {
    return (
      <div className="grid animate-pulse grid-cols-2 gap-px overflow-hidden rounded-card border border-border-default bg-slate-100 shadow-card sm:grid-cols-4 xl:grid-cols-8">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="bg-white px-4 py-3">
            <div className="h-3 w-20 rounded bg-gray-100" />
            <div className="mt-2 h-5 w-14 rounded bg-gray-200" />
          </div>
        ))}
      </div>
    )
  }

  const s = summary ?? {}
  const totalCompetitors  = s.total_competitors  ?? (competitors.length || null)
  const activeCompetitors = s.active_competitors ?? competitors.filter((c) => c.status === 'Active').length
  const metaAvailable     = s.meta_available_ads ?? (competitors.some((c) => c.stats?.meta_available_ads != null)
    ? sum(competitors, (c) => c.stats?.meta_available_ads)
    : null)
  const totalAds          = s.total_ads ?? (competitors.length ? sum(competitors, (c) => c.stats?.total_ads) : null)

  const items = [
    { label: 'Competitors',        value: fmt(totalCompetitors), note: `${fmt(activeCompetitors)} active`, icon: Users2, tone: 'text-blue-600 bg-blue-50' },
    { label: 'Meta Available',     value: fmt(metaAvailable), note: 'On Ad Library now', icon: Globe, tone: 'text-sky-600 bg-sky-50' },
    { label: 'Total Ads',          value: fmt(totalAds), note: `${fmt(s.total_ads_analyzed)} analyzed`, icon: BarChart2, tone: 'text-primary-600 bg-primary-50' },
    { label: 'Active Ads',         value: fmt(s.existing_ads), note: `${s.existing_ads_pct ?? 0}% of all`, icon: CheckCircle2, tone: 'text-success-600 bg-success-50' },
    { label: 'Removed Ads',        value: fmt(s.removed_ads), note: `${s.removed_ads_pct ?? 0}% of all`, icon: XCircle, tone: 'text-danger-600 bg-danger-50' },
    { label: 'Running 7+ Days',    value: fmt(s.running_7_plus), note: `${s.running_7_plus_pct ?? 0}% of active`, icon: Timer, tone: 'text-warning-600 bg-warning-50' },
    { label: 'Winning Ads',        value: fmt(s.winning_ads), note: `${winningDays}+ days · ${s.winning_ads_pct ?? 0}%`, icon: Trophy, tone: 'text-amber-600 bg-amber-50' },
    { label: 'Avg Ad Duration',    value: s.avg_duration != null ? `${s.avg_duration}d` : '—', note: 'per ad', icon: Clock, tone: 'text-slate-500 bg-slate-100' },
  ]

  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-card border border-border-default bg-slate-100 shadow-card sm:grid-cols-4 xl:grid-cols-8">
      {items.map(({ label, value, note, icon: Icon, tone }) => (
        <div key={label} className="flex min-w-0 items-center gap-2.5 bg-white px-4 py-3">
          <span className={cn('hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg 2xl:flex', tone)}>
            <Icon size={15} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-text-secondary">{label}</p>
            <p className="text-base font-bold leading-tight text-text-primary">{value}</p>
            <p className="truncate text-[11px] text-text-tertiary">{note}</p>
          </div>
        </div>
      ))}
    </div>
  )
}
