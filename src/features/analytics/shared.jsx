/**
 * Building blocks shared by the Dashboard and Analytics pages for our own
 * Meta (Facebook + Instagram) ad performance.
 */
import { TrendingUp, TrendingDown, PlugZap, ImageIcon } from 'lucide-react'
import { cn } from '../../lib/utils'
import useCountUp from '../../hooks/useCountUp'
import Button from '../../components/ui/Button'
import { fmtInt } from './metrics'

// ── Metric card ───────────────────────────────────────────────────────────────
/**
 * Same look as ui/KPICard, but the trend arrow follows the real direction of
 * change while the colour follows whether that change is good (CPL/CPC down
 * = green). KPICard ties both to one `trendUp` flag, which can't express that.
 */
export function MetricCard({
  title, value, format = fmtInt, icon: Icon, trendPct = null, good = false,
  compareLabel = 'vs previous period', note,
}) {
  const isNum = typeof value === 'number' && Number.isFinite(value)
  // Count-up only for whole numbers: useCountUp rounds decimals to 1 place,
  // which would misstate money and ratios.
  const animated = useCountUp(isNum && Number.isInteger(value) ? value : null)
  const display = !isNum ? '—' : format(Number.isInteger(value) ? animated : value)
  const hasTrend = trendPct !== null && trendPct !== undefined && Number(trendPct) !== 0
  const up = Number(trendPct) > 0

  return (
    <div className="block w-full rounded-card border border-border-default bg-white p-4 text-left shadow-card">
      <div className="flex items-start gap-3">
        {Icon && (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-50">
            <Icon size={20} className="text-primary-600" aria-hidden="true" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-text-secondary" title={title}>{title}</p>
          <p className="mt-0.5 truncate text-[1.6rem] font-bold leading-tight tracking-tight text-text-primary tabular-nums">
            {display}
          </p>
          {hasTrend && (
            <span
              className={cn(
                'mt-1.5 inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold',
                good ? 'bg-success-50 text-success-600' : 'bg-danger-50 text-danger-600'
              )}
              title={compareLabel}
            >
              {up ? <TrendingUp size={12} aria-hidden="true" /> : <TrendingDown size={12} aria-hidden="true" />}
              {up ? '+' : '−'}{Math.abs(trendPct)}%
              <span className="sr-only"> {compareLabel}</span>
            </span>
          )}
          {note && <p className="mt-0.5 truncate text-xs text-text-tertiary" title={note}>{note}</p>}
        </div>
      </div>
    </div>
  )
}

// ── Segmented toggle (chart metric switch) ────────────────────────────────────

export function SegmentedToggle({ options, value, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="inline-flex gap-0.5 rounded-lg bg-slate-100 p-0.5">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
              active
                ? 'bg-primary-600 text-white shadow-sm'
                : 'text-text-secondary hover:bg-white hover:text-text-primary'
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/** Plain shimmer block for a chart body (ChartLoading draws a nested card). */
export function ChartShimmer({ height = 240 }) {
  return <div className="skeleton w-full rounded-lg" style={{ height }} aria-hidden="true" />
}

// ── Thumbnail ─────────────────────────────────────────────────────────────────

export function Thumb({ src, size = 36 }) {
  return (
    <div
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100"
      style={{ width: size, height: size }}
    >
      {src ? (
        <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <ImageIcon size={Math.round(size / 2.4)} className="text-slate-400" aria-hidden="true" />
      )}
    </div>
  )
}

// ── "No Meta data" empty state ────────────────────────────────────────────────

export function MetaDataEmpty({ error, className }) {
  return (
    <div
      role="status"
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-card border border-border-default bg-white px-6 py-12 text-center shadow-card',
        className
      )}
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-50">
        <PlugZap size={26} className="text-primary-600" aria-hidden="true" />
      </div>
      <div className="max-w-md space-y-1">
        <p className="text-base font-semibold text-text-primary">No ad performance data yet</p>
        <p className="text-sm text-text-secondary">
          Connect your Meta ad account and run a sync to see spend, clicks, leads and
          cost per lead for your Facebook and Instagram ads.
        </p>
        {error && <p className="pt-1 text-xs text-text-tertiary">{String(error)}</p>}
      </div>
      <div className="mt-1">
        <Button to="/integrations" icon={PlugZap}>Connect your Meta ad account</Button>
      </div>
    </div>
  )
}
