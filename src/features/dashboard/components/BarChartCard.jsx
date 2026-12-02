import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'

// Darkest bar for the most common type, lighter for the rest.
const SHADES = ['#1F5AE8', '#3570F4', '#5F93F9', '#93B8FD', '#BFD5FE', 'rgb(var(--bg-primary-100))']
const MAX_ROWS = 6

function Shimmer() {
  return (
    <div className="animate-pulse space-y-4 py-1">
      {[85, 65, 50, 40].map((w, i) => (
        <div key={i} className="flex items-center gap-4">
          <div className="h-3 w-24 rounded bg-gray-200" />
          <div className="h-2.5 rounded-full bg-gray-200" style={{ width: `${w}%` }} />
        </div>
      ))}
    </div>
  )
}

/** Horizontal share bars: label · bar · % (e.g. Hook Type Distribution). */
export default function BarChartCard({ title, data, viewAllHref, isLoading }) {
  const total = (data ?? []).reduce((s, d) => s + (d.value || 0), 0)
  const rows = [...(data ?? [])]
    .sort((a, b) => b.value - a.value)
    .slice(0, MAX_ROWS)
    .map((d) => ({ ...d, pct: total ? Math.round((d.value / total) * 100) : 0 }))
  const maxPct = Math.max(1, ...rows.map((r) => r.pct))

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

      <div className="mt-5">
        {isLoading ? (
          <Shimmer />
        ) : !rows.length ? (
          <div className="flex h-32 items-center justify-center text-sm text-text-tertiary">
            No data available
          </div>
        ) : (
          <ul className="space-y-3.5">
            {rows.map((r, i) => (
              <li
                key={r.name}
                className="grid grid-cols-[7.5rem_1fr_2.75rem] items-center gap-4"
                title={`${r.name}: ${r.value.toLocaleString()} ads`}
              >
                <span className="truncate text-[13px] text-text-primary">{r.name}</span>
                <span className="h-2.5 w-full" aria-hidden="true">
                  <span
                    className="block h-full rounded-full"
                    style={{ width: `${(r.pct / maxPct) * 100}%`, background: SHADES[i] ?? SHADES[SHADES.length - 1] }}
                  />
                </span>
                <span className="text-right text-[13px] font-medium text-text-primary tabular-nums">{r.pct}%</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
