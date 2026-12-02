import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import { TrendingUp, TrendingDown } from 'lucide-react'
import { ChartCard, ChartEmpty, CustomTooltip, CHART_COLORS } from '../../../components/charts/_shared'
import { cn } from '../../../lib/utils'
import { pctChange } from '../../../lib/datePresets'
import { ChartShimmer } from '../shared'
import {
  dayTick, dayLabel, fmtAxis, fmtInt, fmtMoney, fmtPct, ratioOrNull, trendFor,
} from '../metrics'

const BLUE = CHART_COLORS.indigo
const HEIGHT = 180

const METRICS = [
  { key: 'spend',         title: 'Spend',         money: true,  fmt: fmtMoney, total: (t) => t?.spend },
  { key: 'clicks',        title: 'Clicks',        money: false, fmt: fmtInt,   total: (t) => t?.clicks },
  { key: 'conversations', title: 'Conversations', money: false, fmt: fmtInt,   total: (t) => t?.conversations },
  {
    key: 'ctr', title: 'CTR', money: false, fmt: (v) => fmtPct(v), axis: (v) => `${+Number(v).toFixed(1)}%`,
    total: (t) => (t?.impressions ? ratioOrNull(t.ctr) : null), periodNote: 'period average',
  },
]

function TrendPill({ pct, good, title }) {
  if (pct === null || pct === undefined || pct === 0) return null
  const up = pct > 0
  return (
    <span
      title={title}
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold',
        good ? 'bg-success-50 text-success-600' : 'bg-danger-50 text-danger-600'
      )}
    >
      {up ? <TrendingUp size={12} aria-hidden="true" /> : <TrendingDown size={12} aria-hidden="true" />}
      {up ? '+' : '−'}{Math.abs(pct)}%
    </span>
  )
}

function MiniTrend({ metric, series, totals, prevTotals, isLoading, compareLabel }) {
  const gradId = `trend-${metric.key}`
  const total = metric.total(totals)
  const { pct, good } = trendFor(prevTotals ? pctChange(total, metric.total(prevTotals)) : null)
  const hasData = series.some((d) => d[metric.key] !== null && d[metric.key] !== undefined)

  return (
    <ChartCard
      title={metric.title}
      subtitle={
        isLoading ? ' ' : (
          <span className="inline-flex flex-wrap items-center gap-2">
            <span className="text-lg font-bold text-text-primary tabular-nums">
              {total === null || total === undefined ? '—' : metric.fmt(total)}
            </span>
            {metric.periodNote && <span className="text-text-tertiary">{metric.periodNote}</span>}
            <TrendPill pct={pct} good={good} title={compareLabel} />
          </span>
        )
      }
    >
      {isLoading ? (
        <ChartShimmer height={HEIGHT} />
      ) : !hasData ? (
        <ChartEmpty height={HEIGHT} />
      ) : (
        <div style={{ height: HEIGHT }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={series} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={BLUE} stopOpacity={0.22} />
                  <stop offset="100%" stopColor={BLUE} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgb(var(--bg-slate-100))" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={dayTick}
                tick={{ fontSize: 10, fill: 'rgb(var(--text-secondary))' }}
                axisLine={false}
                tickLine={false}
                minTickGap={32}
                interval="preserveStartEnd"
              />
              <YAxis
                tickFormatter={metric.axis ?? ((v) => fmtAxis(v, metric.money))}
                tick={{ fontSize: 10, fill: 'rgb(var(--text-secondary))' }}
                axisLine={false}
                tickLine={false}
                width={44}
              />
              <Tooltip
                cursor={{ stroke: 'rgb(var(--bg-slate-300))', strokeDasharray: '3 3' }}
                content={
                  <CustomTooltip
                    labelFormatter={dayLabel}
                    formatter={(v) => [v === null || v === undefined ? '—' : metric.fmt(v), metric.title]}
                  />
                }
              />
              <Area
                type="monotone"
                dataKey={metric.key}
                name={metric.title}
                stroke={BLUE}
                strokeWidth={2}
                fill={`url(#${gradId})`}
                dot={false}
                activeDot={{ r: 4, fill: BLUE, stroke: 'rgb(var(--surface-white))', strokeWidth: 2 }}
                connectNulls
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  )
}

/** Small multiples: one chart per metric over the daily series. */
export default function TrendsGrid({ series = [], totals, prevTotals, isLoading, compareLabel }) {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      {METRICS.map((m) => (
        <MiniTrend
          key={m.key}
          metric={m}
          series={series}
          totals={totals}
          prevTotals={prevTotals}
          isLoading={isLoading}
          compareLabel={compareLabel}
        />
      ))}
    </div>
  )
}
