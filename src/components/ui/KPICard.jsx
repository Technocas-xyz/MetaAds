import { Link } from 'react-router-dom'
import { TrendingUp, TrendingDown } from 'lucide-react'
import { cn } from '../../lib/utils'
import useCountUp from '../../hooks/useCountUp'

export default function KPICard({
  title,
  value,
  icon: Icon,
  iconBg,
  iconColor,
  trend,
  trendUp,
  note,
  href,
  onClick,
  active = false,
}) {
  const animated = useCountUp(value)
  const display = typeof value === 'number' ? animated.toLocaleString() : (value ?? '—')
  // A 0% change says nothing — show it only when there is real movement.
  const hasTrend = trend !== undefined && trend !== null && Number(trend) !== 0

  const inner = (
    <div className="flex items-start gap-3">
      {Icon && (
        <div className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', iconBg)}>
          <Icon size={20} className={iconColor} aria-hidden="true" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium text-text-secondary" title={title}>{title}</p>
        <p className="mt-0.5 text-[1.6rem] font-bold leading-tight tracking-tight text-text-primary tabular-nums">
          {display}
        </p>
        {hasTrend && (
          <span
            className={cn(
              'mt-1.5 inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold',
              trendUp ? 'bg-success-50 text-success-600' : 'bg-danger-50 text-danger-600'
            )}
            title="vs previous period"
          >
            {trendUp ? <TrendingUp size={12} aria-hidden="true" /> : <TrendingDown size={12} aria-hidden="true" />}
            {Math.abs(trend)}%
          </span>
        )}
        {note && <p className="mt-0.5 truncate text-xs text-text-tertiary" title={note}>{note}</p>}
      </div>
    </div>
  )

  const clickable = !!href || !!onClick
  const base = cn(
    'block w-full rounded-card border bg-white p-4 text-left shadow-card',
    clickable && 'lift cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
    active ? 'border-primary-400 ring-1 ring-primary-300' : 'border-border-default'
  )

  if (href) {
    return (
      <Link to={href} className={base}>
        {inner}
      </Link>
    )
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-pressed={active} className={base}>
        {inner}
      </button>
    )
  }
  return <div className={base}>{inner}</div>
}
