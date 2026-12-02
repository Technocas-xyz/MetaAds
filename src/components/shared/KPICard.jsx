/**
 * Domain KPI card with icon tile, value, title and trend.
 *
 * @example
 * <KPICard
 *   title="Total Ads"
 *   value={12842}
 *   subtitle="Across all campaigns"
 *   icon={BarChart2}
 *   iconBg="indigo"
 *   trend={{ value: 18.6, direction: 'up', label: 'vs last 7 days' }}
 *   onClick={() => navigate('/ads')}
 * />
 */
import { TrendingUp, TrendingDown } from 'lucide-react'
import { cn } from '../../lib/utils'

const ICON_BG = {
  indigo: 'bg-primary-50  text-primary-600',
  green:  'bg-success-50  text-success-600',
  amber:  'bg-warning-50  text-warning-600',
  red:    'bg-danger-50   text-danger-600',
  blue:   'bg-blue-50     text-blue-600',
  purple: 'bg-purple-50   text-purple-600',
  pink:   'bg-pink-50     text-pink-600',
  teal:   'bg-teal-50     text-teal-600',
  gray:   'bg-gray-100    text-gray-600',
}

export default function KPICard({
  title,
  value,
  subtitle,
  icon: Icon,
  iconBg   = 'indigo',
  trend,
  onClick,
  className,
}) {
  const iconCls  = ICON_BG[iconBg] ?? ICON_BG.indigo
  const isUp     = trend?.direction === 'up'
  const TrendIcon = isUp ? TrendingUp : TrendingDown

  const inner = (
    <div className="flex items-start gap-4">
      {/* Icon tile */}
      {Icon && (
        <div
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
            iconCls
          )}
          aria-hidden="true"
        >
          <Icon size={20} />
        </div>
      )}

      {/* Text */}
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-text-secondary">{title}</p>
        <p className="mt-0.5 text-[1.6rem] font-bold leading-tight tracking-tight text-text-primary">
          {typeof value === 'number' ? value.toLocaleString() : (value ?? '—')}
        </p>
        {subtitle && (
          <p className="mt-0.5 text-xs text-text-tertiary">{subtitle}</p>
        )}
        {trend && (
          <div
            className={cn(
              'mt-1.5 flex flex-wrap items-center gap-1 text-[11px] font-semibold'
            )}
          >
            <span
              className={cn(
                'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5',
                isUp ? 'bg-success-50 text-success-600' : 'bg-danger-50 text-danger-600'
              )}
            >
              <TrendIcon size={12} aria-hidden="true" />
              {isUp ? '+' : '−'}{Math.abs(trend.value)}%
            </span>
            {trend.label && <span className="font-normal text-text-tertiary">{trend.label}</span>}
          </div>
        )}
      </div>
    </div>
  )

  const base = cn(
    'rounded-card border border-border-default bg-white p-4 shadow-card transition-shadow',
    onClick && 'cursor-pointer hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
    className
  )

  if (onClick) {
    return (
      <button type="button" className={base} onClick={onClick}>
        {inner}
      </button>
    )
  }
  return <div className={base}>{inner}</div>
}
