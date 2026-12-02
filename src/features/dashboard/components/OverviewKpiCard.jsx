import { useId } from 'react'
import { TrendingUp, TrendingDown } from 'lucide-react'
import { AreaChart, Area, ResponsiveContainer, YAxis } from 'recharts'
import { cn } from '../../../lib/utils'
import useCountUp from '../../../hooks/useCountUp'
import { fmtInt } from '../../analytics/metrics'

const BLUE = '#1F5AE8'

export function Sparkline({ spark }) {
  const gradId = `kpi-spark-${useId().replace(/:/g, '')}`
  const data = spark.map((v) => ({ v }))
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 2, right: 2, bottom: 0, left: 2 }}>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={BLUE} stopOpacity={0.22} />
            <stop offset="100%" stopColor={BLUE} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        {/* Pad the range so a flat series sits mid-card instead of on the edge. */}
        <YAxis
          hide
          domain={([min, max]) => {
            const pad = max - min || Math.abs(max) * 0.1 || 1
            return [min - pad * 0.15, max + pad * 0.15]
          }}
        />
        <Area
          type="monotone"
          dataKey="v"
          stroke={BLUE}
          strokeWidth={1.75}
          fill={`url(#${gradId})`}
          dot={false}
          connectNulls
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}

/**
 * Own-ads KPI: icon tile, value, "+x% vs. previous period" and a sparkline of
 * the metric's daily values for the selected range.
 * layout "stacked" puts the sparkline under the numbers (Dashboard),
 * "inline" puts it to the right of them (Analytics).
 * The arrow follows the real direction; the colour follows whether it's good
 * (for CPL/CPC a drop is good).
 */
export default function OverviewKpiCard({
  title, value, format = fmtInt, icon: Icon, trendPct = null, good = false,
  compareLabel = 'vs previous period', spark = [], layout = 'stacked',
}) {
  const isNum = typeof value === 'number' && Number.isFinite(value)
  // Count-up only for whole numbers so money and ratios are never misstated.
  const animated = useCountUp(isNum && Number.isInteger(value) ? value : null)
  const display = !isNum ? '—' : format(Number.isInteger(value) ? animated : value)
  const hasTrend = trendPct !== null && trendPct !== undefined && Number(trendPct) !== 0
  const up = Number(trendPct) > 0
  const hasSpark = spark.filter((v) => v !== null && v !== undefined).length > 1
  const inline = layout === 'inline'
  const trend = hasTrend && (
    <p className="mt-1 flex items-center gap-1 truncate text-xs text-text-secondary" title={compareLabel}>
      <span className={cn('inline-flex items-center gap-0.5 font-semibold', good ? 'text-success-600' : 'text-danger-600')}>
        {up ? <TrendingUp size={13} aria-hidden="true" /> : <TrendingDown size={13} aria-hidden="true" />}
        {up ? '+' : '−'}{Math.abs(trendPct)}%
      </span>
      vs. previous period
    </p>
  )

  return (
    <div className="flex flex-col rounded-card border border-border-default bg-white p-4 shadow-card">
      <div className="flex items-start gap-3">
        {Icon && (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-50">
            <Icon size={21} className="text-primary-600" aria-hidden="true" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium text-text-primary" title={title}>{title}</p>
          <p className="mt-0.5 truncate text-[1.6rem] font-bold leading-tight tracking-tight text-text-primary tabular-nums">
            {display}
          </p>
          {!inline && trend}
        </div>
        {inline && hasSpark && (
          <div className="mt-4 h-12 w-24 shrink-0" aria-hidden="true">
            <Sparkline spark={spark} />
          </div>
        )}
      </div>

      {inline && hasTrend && <div className={Icon ? 'pl-14' : undefined}>{trend}</div>}

      {!inline && hasSpark && (
        <div className="mt-auto h-11 pt-2" aria-hidden="true">
          <Sparkline spark={spark} />
        </div>
      )}
    </div>
  )
}
