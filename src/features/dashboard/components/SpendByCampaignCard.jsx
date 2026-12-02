import { useMemo } from 'react'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts'
import { ChartCard, ChartEmpty } from '../../../components/charts/_shared'
import { groupByCampaign } from '../../../hooks/queries/useOwnAds'
import { fmtMoney } from '../../analytics/metrics'

// Shades of the brand blue, darkest for the biggest campaign; "Other" lightest.
const SLICE_COLORS = ['#1A47C9', '#1F5AE8', '#3570F4', '#5F93F9', '#93B8FD']
const OTHER_COLOR = '#BFD5FE'
const TOP_N = 4
const HEIGHT = 220

function SliceTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="rounded-lg border border-border-default bg-white px-3 py-2 shadow-card">
      <p className="max-w-[220px] truncate text-xs font-semibold text-text-primary">{d.name}</p>
      <p className="mt-0.5 text-xs text-text-secondary">
        <span className="font-semibold text-text-primary">{fmtMoney(d.value)}</span> · {d.pct}%
      </p>
    </div>
  )
}

/**
 * "Ad Spend by Campaign" — the mockup's "Ad Spend by Platform" donut, but by
 * campaign: we only have Meta data, so a platform split would be invented.
 */
export default function SpendByCampaignCard({ ads = [], isLoading, className }) {
  const { slices, total } = useMemo(() => {
    const campaigns = groupByCampaign(ads)
      .filter((c) => c.spend > 0)
      .sort((a, b) => b.spend - a.spend)
    const sum = campaigns.reduce((s, c) => s + c.spend, 0)
    const top = campaigns.slice(0, campaigns.length > TOP_N + 1 ? TOP_N : TOP_N + 1)
    const rest = campaigns.slice(top.length)
    const rows = top.map((c, i) => ({ name: c.name, value: c.spend, color: SLICE_COLORS[i] }))
    if (rest.length) {
      rows.push({
        name: `Other (${rest.length})`,
        value: rest.reduce((s, c) => s + c.spend, 0),
        color: OTHER_COLOR,
      })
    }
    return {
      total: sum,
      slices: rows.map((r) => ({ ...r, pct: sum ? +((r.value / sum) * 100).toFixed(1) : 0 })),
    }
  }, [ads])

  return (
    <ChartCard title="Ad Spend by Campaign" subtitle="Facebook & Instagram" className={className}>
      {isLoading ? (
        <div className="flex animate-pulse items-center gap-5" style={{ minHeight: HEIGHT }}>
          <div className="skeleton h-40 w-40 shrink-0 rounded-full" />
          <div className="flex-1 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-3 rounded" />)}
          </div>
        </div>
      ) : !slices.length ? (
        <ChartEmpty height={HEIGHT} />
      ) : (
        <div className="flex flex-1 flex-col items-center gap-5 sm:flex-row lg:flex-col xl:flex-row">
          <div className="relative h-[180px] w-[180px] shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={88}
                  paddingAngle={slices.length > 1 ? 2 : 0}
                  stroke="rgb(var(--surface-white))"
                  strokeWidth={2}
                  startAngle={90}
                  endAngle={-270}
                  isAnimationActive={false}
                >
                  {slices.map((s) => <Cell key={s.name} fill={s.color} />)}
                </Pie>
                <Tooltip content={<SliceTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[17px] font-bold leading-none text-text-primary tabular-nums">
                {fmtMoney(total)}
              </span>
              <span className="mt-1 text-xs text-text-secondary">Total Spend</span>
            </div>
          </div>

          <ul className="w-full min-w-0 flex-1 space-y-3">
            {slices.map((s) => (
              <li key={s.name} className="flex min-w-0 items-center gap-2.5 text-[13px]">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
                <span className="min-w-0 flex-1 truncate text-text-primary" title={s.name}>{s.name}</span>
                <span className="font-semibold text-text-primary tabular-nums">{s.pct}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </ChartCard>
  )
}
