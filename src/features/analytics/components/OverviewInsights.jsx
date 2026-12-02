import { Target, PieChart, Sparkles, CircleCheck, CircleAlert } from 'lucide-react'
import { cn } from '../../../lib/utils'
import { pctChange, datePresetLabel, parseCustomPreset } from '../../../lib/datePresets'
import { fmtInt, fmtMoney, fmtPct, ratioOrNull } from '../metrics'

const fmtChange = (pct) => `${pct > 0 ? '+' : '−'}${Math.abs(pct)}%`

function CardTitle({ icon: Icon, children }) {
  return (
    <h3 className="flex items-center gap-2.5 text-base font-bold text-text-primary">
      <Icon size={22} className="text-primary-600" aria-hidden="true" />
      {children}
    </h3>
  )
}

// ── Key Takeaways ────────────────────────────────────────────────────────────

function Takeaway({ good = true, children }) {
  const Icon = good ? CircleCheck : CircleAlert
  return (
    <li className="flex items-start gap-2.5 text-sm text-text-primary">
      <Icon
        size={20}
        className="mt-px shrink-0 text-white"
        fill={good ? '#16A34A' : '#F59E0B'}
        aria-hidden="true"
      />
      <span>{children}</span>
    </li>
  )
}

function Num({ good = true, children }) {
  return <span className={cn('font-semibold', good ? 'text-success-600' : 'text-danger-600')}>{children}</span>
}

function KeyTakeaways({ totals, prev }) {
  const t = totals ?? {}
  const imprPct = prev ? pctChange(t.impressions, prev.impressions) : null
  const clickPct = prev ? pctChange(t.clicks, prev.clicks) : null
  const ctr = t.impressions ? ratioOrNull(t.ctr) : null
  const cpc = ratioOrNull(t.cpc)
  const cpcPct = prev ? pctChange(cpc, ratioOrNull(prev.cpc)) : null

  return (
    <div className="rounded-card border border-border-default bg-white p-5 shadow-card">
      <CardTitle icon={Target}>Key Takeaways</CardTitle>
      <ul className="mt-4 space-y-3">
        {imprPct ? (
          <Takeaway good={imprPct > 0}>
            Impressions {imprPct > 0 ? 'increased' : 'decreased'} by <Num good={imprPct > 0}>{Math.abs(imprPct)}%</Num>
          </Takeaway>
        ) : (
          <Takeaway>Impressions: <Num>{fmtInt(t.impressions)}</Num></Takeaway>
        )}
        {clickPct ? (
          <Takeaway good={clickPct > 0}>
            Clicks {clickPct > 0 ? 'grew' : 'fell'} by <Num good={clickPct > 0}>{Math.abs(clickPct)}%</Num>
          </Takeaway>
        ) : (
          <Takeaway>Clicks: <Num>{fmtInt(t.clicks)}</Num></Takeaway>
        )}
        <Takeaway>Overall CTR is <Num>{fmtPct(ctr)}</Num></Takeaway>
        <Takeaway good={!(cpcPct > 0)}>
          CPC is <Num good={!(cpcPct > 0)}>{fmtMoney(cpc)}</Num>
          {cpcPct ? ` (${cpcPct < 0 ? 'cheaper' : 'more expensive'} than before)` : ''}
        </Takeaway>
      </ul>
    </div>
  )
}

// ── Performance Breakdown (funnel: impressions → clicks → conversions) ───────

function PerformanceBreakdown({ totals }) {
  const t = totals ?? {}
  const base = t.impressions || 0
  const share = (n) => (base ? (n / base) * 100 : 0)
  const rows = [
    { label: 'Impressions', value: t.impressions, pct: base ? 100 : 0, color: '#1F5AE8' },
    { label: 'Clicks',      value: t.clicks,        pct: share(t.clicks || 0),        color: '#A855F7' },
    { label: 'Conversions', value: t.conversations, pct: share(t.conversations || 0), color: '#16A34A' },
  ]
  return (
    <div className="rounded-card border border-border-default bg-white p-5 shadow-card">
      <CardTitle icon={PieChart}>Performance Breakdown</CardTitle>
      <ul className="mt-4 space-y-4">
        {rows.map((r) => (
          <li
            key={r.label}
            className="grid grid-cols-[5.5rem_5.5rem_1fr_3.5rem] items-center gap-3 text-sm"
            title={r.label === 'Impressions' ? undefined : `${fmtPct(r.pct)} of impressions`}
          >
            <span className="text-text-primary">{r.label}</span>
            <span className="text-right font-semibold text-text-primary tabular-nums">{fmtInt(r.value)}</span>
            <span className="h-2.5 w-full rounded-full bg-slate-100" aria-hidden="true">
              <span
                className="block h-full rounded-full"
                style={{ width: r.pct > 0 ? `max(${r.pct}%, 10px)` : 0, background: r.color }}
              />
            </span>
            <span className="text-right text-text-primary tabular-nums">
              {r.pct === 100 ? '100%' : fmtPct(r.pct)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ── Trend Insight ────────────────────────────────────────────────────────────

function GrowthArt() {
  return (
    <svg width="92" height="80" viewBox="0 0 92 80" fill="none" aria-hidden="true" className="shrink-0">
      <rect x="4"  y="56" width="14" height="18" rx="3" fill="#93B8FD" />
      <rect x="24" y="44" width="14" height="30" rx="3" fill="#5F93F9" />
      <rect x="44" y="32" width="14" height="42" rx="3" fill="#3570F4" />
      <rect x="64" y="18" width="14" height="56" rx="3" fill="#1F5AE8" />
      <path d="M6 46 C 26 40, 44 28, 76 8" stroke="#1A47C9" strokeWidth="4" strokeLinecap="round" />
      <path d="M64 6 L 80 5 L 77 20" stroke="#1A47C9" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function TrendInsight({ totals, prev, preset }) {
  const t = totals ?? {}
  const imprPct = prev ? pctChange(t.impressions, prev.impressions) : null
  const clickPct = prev ? pctChange(t.clicks, prev.clicks) : null
  const custom = parseCustomPreset(preset)
  const period = custom ? 'selected dates' : datePresetLabel(preset).toLowerCase()

  let text
  if (clickPct === null || imprPct === null) {
    text = (
      <>No earlier period to compare with for {period}. Pick a shorter date range in the top bar to see how performance is changing.</>
    )
  } else {
    const up = clickPct >= 0
    const both = (imprPct >= 0) === up
    text = (
      <>
        Your overall ad performance is {up ? 'up' : 'down'} by{' '}
        <span className={cn('font-semibold', up ? 'text-success-600' : 'text-danger-600')}>{fmtChange(clickPct)}</span>{' '}
        in clicks compared to the previous period,{' '}
        {both
          ? <>with impressions {up ? 'growing' : 'falling'} {Math.abs(imprPct)}% {{ this_month: 'this month', today: 'today' }[preset] ?? `over the ${period}`}.</>
          : <>while impressions {imprPct >= 0 ? 'rose' : 'fell'} {Math.abs(imprPct)}%.</>}
      </>
    )
  }

  return (
    <div className="rounded-card border border-border-default bg-gradient-to-br from-white to-primary-50 p-5 shadow-card">
      <CardTitle icon={Sparkles}>Trend Insight</CardTitle>
      <div className="mt-4 flex items-center gap-4">
        <p className="min-w-0 flex-1 text-sm leading-relaxed text-text-primary">{text}</p>
        <GrowthArt />
      </div>
    </div>
  )
}

/** Bottom row of the Analytics overview: three plain-language summaries of the real totals. */
export default function OverviewInsights({ totals, prevTotals, preset }) {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-[1fr_1.3fr_1.2fr]">
      <KeyTakeaways totals={totals} prev={prevTotals} />
      <PerformanceBreakdown totals={totals} />
      <TrendInsight totals={totals} prev={prevTotals} preset={preset} />
    </div>
  )
}
