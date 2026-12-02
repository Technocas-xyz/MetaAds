import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts'

// Violet-to-blue family; "Other" is the lightest.
const PALETTE = ['#4F46E5', '#1F5AE8', '#5F93F9', '#93B8FD']
const OTHER_COLOR = 'rgb(var(--bg-primary-100))'
const TOP_N = 4

function Shimmer() {
  return (
    <div className="flex animate-pulse items-center gap-6">
      <div className="h-40 w-40 flex-shrink-0 rounded-full bg-gray-200" />
      <div className="flex-1 space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-2">
            <div className="h-2.5 w-2.5 flex-shrink-0 rounded-full bg-gray-200" />
            <div className="h-3 flex-1 rounded bg-gray-200" />
          </div>
        ))}
      </div>
    </div>
  )
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="rounded-lg border border-border-default bg-white px-3 py-2 shadow-lg">
      <p className="text-xs font-medium text-text-primary">{d.name}</p>
      <p className="mt-0.5 text-xs text-text-secondary">
        <span className="font-semibold text-text-primary">{d.value.toLocaleString()} ads</span> · {d.pct}%
      </p>
    </div>
  )
}

/** Top angles plus one "Other" slice, so the legend matches the design (5 rows). */
function toSlices(data = []) {
  const sorted = [...data].sort((a, b) => b.value - a.value)
  const isOther = (d) => /^other$/i.test(String(d.name).trim())
  const named = sorted.filter((d) => !isOther(d))
  const top = named.slice(0, TOP_N)
  const rest = [...named.slice(TOP_N), ...sorted.filter(isOther)]
  const rows = top.map((d, i) => ({ name: d.name, value: d.value, color: PALETTE[i] }))
  const restValue = rest.reduce((s, d) => s + (d.value || 0), 0)
  if (restValue > 0) rows.push({ name: 'Other', value: restValue, color: OTHER_COLOR })
  const total = rows.reduce((s, d) => s + d.value, 0)
  return rows.map((r) => ({ ...r, pct: total ? Math.round((r.value / total) * 100) : 0 }))
}

export default function DonutChartCard({
  title,
  data,
  centerValue,
  centerLabel,
  viewAllHref,
  isLoading,
}) {
  const slices = toSlices(data)

  return (
    <div className="rounded-card border border-border-default bg-white p-5 shadow-card">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-bold text-text-primary">{title}</h3>
        {viewAllHref && (
          <Link
            to={viewAllHref}
            className="flex items-center gap-1 text-[13px] font-semibold text-primary-600 hover:underline"
          >
            View All <ArrowRight size={13} aria-hidden="true" />
          </Link>
        )}
      </div>

      <div className="mt-3">
        {isLoading ? (
          <Shimmer />
        ) : !slices.length ? (
          <div className="flex h-40 items-center justify-center text-sm text-text-tertiary">
            No data available
          </div>
        ) : (
          <div className="flex items-center gap-8 sm:px-4">
            {/* Donut */}
            <div className="relative h-40 w-40 flex-shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={slices}
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={slices.length > 1 ? 1.5 : 0}
                    dataKey="value"
                    stroke="rgb(var(--surface-white))"
                    strokeWidth={2}
                    startAngle={90}
                    endAngle={-270}
                    isAnimationActive={false}
                  >
                    {slices.map((s) => <Cell key={s.name} fill={s.color} />)}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                </PieChart>
              </ResponsiveContainer>

              {centerValue !== undefined && centerValue !== null && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl font-bold leading-none text-text-primary tabular-nums">
                    {Number(centerValue).toLocaleString()}
                  </span>
                  {centerLabel && <span className="mt-1 text-xs text-text-secondary">{centerLabel}</span>}
                </div>
              )}
            </div>

            {/* Legend */}
            <ul className="min-w-0 flex-1 space-y-2.5">
              {slices.map((s) => (
                <li key={s.name} className="flex min-w-0 items-center gap-2.5" title={`${s.value.toLocaleString()} ads`}>
                  <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                  <span className="min-w-0 flex-1 truncate text-[13px] text-text-primary">{s.name}</span>
                  <span className="text-[13px] font-medium text-text-primary tabular-nums">{s.pct}%</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
