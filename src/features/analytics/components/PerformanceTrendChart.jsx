import { useMemo } from 'react'
import {
  ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import { ChartCard, ChartEmpty, CustomTooltip } from '../../../components/charts/_shared'
import { ChartShimmer } from '../shared'
import { dayTick, dayLabel, fmtInt, fmtAxis } from '../metrics'

// Blue / purple / green like the mockup. Purple sits close to blue for some
// colour-vision types, so Clicks is also dashed (secondary encoding).
const SERIES = [
  { key: 'impressions',   name: 'Impressions', color: '#1F5AE8' },
  { key: 'clicks',        name: 'Clicks',      color: '#A855F7', dash: '5 3' },
  { key: 'conversations', name: 'Conversions', color: '#16A34A' },
]
const HEIGHT = 300

function Legend() {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1">
      {SERIES.map((s) => (
        <li key={s.key} className="flex items-center gap-1.5 text-[13px] text-text-primary">
          <svg width="16" height="8" aria-hidden="true">
            <line x1="1" y1="4" x2="15" y2="4" stroke={s.color} strokeWidth="2" strokeDasharray={s.dash ? '4 2' : undefined} strokeLinecap="round" />
            <circle cx="8" cy="4" r="2.5" fill="rgb(var(--surface-white))" stroke={s.color} strokeWidth="1.5" />
          </svg>
          {s.name}
        </li>
      ))}
    </ul>
  )
}

/**
 * Impressions run ~30x clicks and ~500x conversions, so on a linear axis the
 * smaller lines flatten to zero. One logarithmic axis (each gridline = 10x)
 * keeps all three readable without a second, competing y-scale. Tooltips show
 * the actual numbers. Days with 0 are left as gaps (log(0) is undefined).
 */
export default function PerformanceTrendChart({ series = [], isLoading }) {
  const { rows, domain, ticks } = useMemo(() => {
    const out = series.map((d) => {
      const r = { date: d.date, raw: d }
      for (const s of SERIES) r[s.key] = d[s.key] > 0 ? d[s.key] : null
      return r
    })
    const values = out.flatMap((r) => SERIES.map((s) => r[s.key])).filter((v) => v > 0)
    if (!values.length) return { rows: out, domain: [1, 10], ticks: [1, 10] }
    const lo = 10 ** Math.floor(Math.log10(Math.min(...values)))
    const hi = 10 ** Math.ceil(Math.log10(Math.max(...values)))
    const t = []
    for (let v = lo; v <= hi; v *= 10) t.push(v)
    return { rows: out, domain: [lo, hi === lo ? lo * 10 : hi], ticks: t.length > 1 ? t : [lo, lo * 10] }
  }, [series])

  const hasData = rows.some((r) => SERIES.some((s) => r[s.key] !== null))

  return (
    <ChartCard
      title="Performance Trend"
      subtitle="Log scale: each gridline is 10× the one below"
      headerRight={<Legend />}
    >
      {isLoading ? (
        <ChartShimmer height={HEIGHT} />
      ) : !hasData ? (
        <ChartEmpty height={HEIGHT} />
      ) : (
        <div style={{ height: HEIGHT }}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="trendImprFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={SERIES[0].color} stopOpacity={0.22} />
                  <stop offset="100%" stopColor={SERIES[0].color} stopOpacity={0.02} />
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
                scale="log"
                domain={domain}
                ticks={ticks}
                allowDataOverflow
                tickFormatter={(v) => fmtAxis(v)}
                tick={{ fontSize: 11, fill: 'rgb(var(--text-secondary))' }}
                axisLine={false}
                tickLine={false}
                width={48}
              />
              <Tooltip
                cursor={{ stroke: 'rgb(var(--bg-slate-300))', strokeDasharray: '3 3' }}
                content={
                  <CustomTooltip
                    labelFormatter={dayLabel}
                    formatter={(_v, name, entry) => {
                      const s = SERIES.find((x) => x.name === name)
                      return [fmtInt(entry?.payload?.raw?.[s?.key] ?? 0), name]
                    }}
                  />
                }
              />
              <Area
                type="monotone"
                dataKey="impressions"
                name="Impressions"
                stroke={SERIES[0].color}
                strokeWidth={2}
                fill="url(#trendImprFill)"
                baseValue={domain[0]}
                dot={rows.length <= 31 ? { r: 3, fill: 'rgb(var(--surface-white))', stroke: SERIES[0].color, strokeWidth: 2 } : false}
                activeDot={{ r: 5 }}
                isAnimationActive={false}
              />
              {SERIES.slice(1).map((s) => (
                <Line
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.name}
                  stroke={s.color}
                  strokeWidth={2}
                  strokeDasharray={s.dash}
                  dot={rows.length <= 31 ? { r: 3, fill: 'rgb(var(--surface-white))', stroke: s.color, strokeWidth: 2, strokeDasharray: '0' } : false}
                  activeDot={{ r: 5 }}
                  isAnimationActive={false}
                />
              ))}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  )
}
