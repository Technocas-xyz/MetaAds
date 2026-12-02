import { useState } from 'react'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import { ChartCard, ChartEmpty, CustomTooltip, CHART_COLORS } from '../../../components/charts/_shared'
import { SegmentedToggle, ChartShimmer } from '../../analytics/shared'
import { dayTick, dayLabel, fmtMoney, fmtInt, fmtAxis } from '../../analytics/metrics'

const METRICS = [
  { value: 'spend',         label: 'Spend',  name: 'Spend',                money: true },
  { value: 'clicks',        label: 'Clicks', name: 'Clicks',               money: false },
  { value: 'conversations', label: 'Leads',  name: 'Leads (conversations)', money: false },
  { value: 'cpl',           label: 'CPL',    name: 'Cost per lead',        money: true },
]

const BLUE = CHART_COLORS.indigo
const HEIGHT = 260

/** "Ad Performance" — gradient area chart of the daily series with a metric toggle. */
export default function AdPerformanceChart({ series = [], isLoading, className }) {
  const [metric, setMetric] = useState('spend')
  const m = METRICS.find((x) => x.value === metric)
  const fmt = m.money ? fmtMoney : fmtInt
  const hasData = series.some((d) => d[metric] !== null && d[metric] !== undefined)

  return (
    <ChartCard
      title="Ad Performance"
      subtitle="Daily performance across your Meta ads"
      className={className}
      headerRight={
        <SegmentedToggle label="Chart metric" options={METRICS} value={metric} onChange={setMetric} />
      }
    >
      {isLoading ? (
        <ChartShimmer height={HEIGHT} />
      ) : !hasData ? (
        <ChartEmpty height={HEIGHT} />
      ) : (
        <div style={{ height: HEIGHT }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="adPerfFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={BLUE} stopOpacity={0.28} />
                  <stop offset="100%" stopColor={BLUE} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgb(var(--bg-slate-100))" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={dayTick}
                tick={{ fontSize: 11, fill: 'rgb(var(--text-secondary))' }}
                axisLine={false}
                tickLine={false}
                minTickGap={28}
                interval="preserveStartEnd"
              />
              <YAxis
                tickFormatter={(v) => fmtAxis(v, m.money)}
                tick={{ fontSize: 11, fill: 'rgb(var(--text-secondary))' }}
                axisLine={false}
                tickLine={false}
                width={52}
              />
              <Tooltip
                cursor={{ stroke: 'rgb(var(--bg-slate-300))', strokeDasharray: '3 3' }}
                content={
                  <CustomTooltip
                    labelFormatter={dayLabel}
                    formatter={(v) => [v === null || v === undefined ? '—' : fmt(v), m.name]}
                  />
                }
              />
              <Area
                type="monotone"
                dataKey={metric}
                name={m.name}
                stroke={BLUE}
                strokeWidth={2.25}
                fill="url(#adPerfFill)"
                dot={series.length <= 31 ? { r: 3.5, fill: BLUE, stroke: 'rgb(var(--surface-white))', strokeWidth: 1.5 } : false}
                activeDot={{ r: 5, fill: BLUE, stroke: 'rgb(var(--surface-white))', strokeWidth: 2 }}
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
