import { Link } from 'react-router-dom'
import { TrendingUp, TrendingDown } from 'lucide-react'
import { cn } from '../../../lib/utils'
import useCountUp from '../../../hooks/useCountUp'

/**
 * Market-insights KPI (competitor ads): round icon, value, signed trend pill.
 * `lowerIsBetter` flips the colour (fewer pending / low-confidence ads is good).
 */
export default function InsightKpiCard({ title, value, icon: Icon, trendPct, lowerIsBetter = false, href }) {
  const animated = useCountUp(typeof value === 'number' ? value : null)
  const display = typeof value === 'number' ? animated.toLocaleString() : (value ?? '—')
  const pct = Number(trendPct)
  const hasTrend = trendPct !== null && trendPct !== undefined && Number.isFinite(pct) && pct !== 0
  const up = pct > 0
  const good = lowerIsBetter ? !up : up

  const body = (
    <div className="flex items-center gap-4">
      {Icon && (
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-50">
          <Icon size={22} className="text-primary-600" aria-hidden="true" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium text-text-primary" title={title}>{title}</p>
        <p className="mt-0.5 text-[1.6rem] font-bold leading-tight tracking-tight text-text-primary tabular-nums">
          {display}
        </p>
        {hasTrend && (
          <span
            className={cn(
              'mt-1 inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-xs font-semibold',
              good ? 'bg-success-50 text-success-600' : 'bg-danger-50 text-danger-600'
            )}
            title="vs previous period"
          >
            {up ? <TrendingUp size={13} aria-hidden="true" /> : <TrendingDown size={13} aria-hidden="true" />}
            {up ? '+' : '−'}{Math.abs(pct)}%
            <span className="sr-only"> vs previous period</span>
          </span>
        )}
      </div>
    </div>
  )

  const cls = 'block w-full rounded-card border border-border-default bg-white px-5 py-4 text-left shadow-card'
  return href ? (
    <Link
      to={href}
      className={cn(cls, 'lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500')}
    >
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}
