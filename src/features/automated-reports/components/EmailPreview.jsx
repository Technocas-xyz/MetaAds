import { useState } from 'react'
import {
  AlertTriangle, ArrowDown, ArrowRight, ArrowUp, Banknote, ChevronDown, ChevronUp, Clock, Eye, Layers,
  MessageSquare, MousePointer2, Percent, RefreshCw, Sparkles, Tag, UserPlus, BarChart2,
} from 'lucide-react'
import Button from '../../../components/ui/Button'
import { cn } from '../../../lib/utils'
import { AD_STATUS, FREQUENCY_NOUN, fmtValue, signed } from '../utils'

const KPI_ICONS = {
  spend: Banknote, impressions: Eye, clicks: MousePointer2, ctr: Percent, cpc: Layers,
  cpm: BarChart2, leads: UserPlus, messages: MessageSquare, cpl: Tag,
}
const TREND = {
  improving: { cls: 'bg-green-100 text-green-700', icon: ArrowUp },
  declining: { cls: 'bg-red-100 text-red-600', icon: ArrowDown },
  stable: { cls: 'bg-indigo-50 text-indigo-700', icon: ArrowRight },
  insufficient: { cls: 'bg-slate-100 text-slate-600', icon: null },
}

function Logo() {
  return (
    <svg width="30" height="26" viewBox="0 0 30 26" fill="none" aria-hidden="true">
      <rect x="0" y="14" width="7" height="12" rx="2" fill="#fff" />
      <rect x="11" y="7" width="7" height="19" rx="2" fill="#fff" />
      <rect x="22" y="0" width="7" height="26" rx="2" fill="#fff" />
    </svg>
  )
}

function Change({ kpi }) {
  const isPP = kpi.key === 'ctr' && kpi.change_pp != null
  const v = isPP ? kpi.change_pp : kpi.change_pct
  if (v == null) return <span className="text-[11px] text-text-tertiary">no previous data</span>
  const Icon = v > 0 ? ArrowUp : v < 0 ? ArrowDown : null
  const color = kpi.good == null ? 'text-text-secondary' : kpi.good ? 'text-green-600' : 'text-red-600'
  return (
    <span className={cn('inline-flex items-center gap-0.5 text-[11px] font-semibold', color)}>
      {Icon && <Icon size={11} aria-hidden="true" />}
      {isPP ? `${signed(v, 2, '')} pp` : signed(v)}
    </span>
  )
}

function Pill({ status }) {
  const s = AD_STATUS[status] ?? AD_STATUS.good
  return <span className={cn('inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold', s.cls)}>{s.label}</span>
}

function campaignCols(metrics) {
  const cols = ['spend', 'ctr', 'cpc'].filter((k) => metrics.includes(k))
  if (metrics.includes('results')) cols.push('results')
  if (metrics.includes('cpl')) cols.push('cpl')
  return cols.length > 4 ? cols.filter((k) => k !== 'spend') : cols
}
const COL_LABEL = { spend: 'Spend', ctr: 'CTR', cpc: 'CPC', results: 'Results', cpl: 'CPL' }
const COL_KIND = { spend: 'money', ctr: 'pct', cpc: 'money', results: 'int', cpl: 'money' }

function Body({ report }) {
  const [showAds, setShowAds] = useState(false)
  const trend = TREND[report.trend.key] ?? TREND.stable
  const TrendIcon = trend.icon
  const cols = campaignCols(report.metrics)
  const cur = report.currency

  return (
    <div className="space-y-4 px-4 pb-4 pt-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[17px] font-bold text-text-primary">{report.title}</p>
          <p className="text-xs text-text-secondary">{report.period.label}</p>
        </div>
        <span className={cn('inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold', trend.cls)}>
          {TrendIcon && <TrendIcon size={12} aria-hidden="true" />}
          {report.trend.label}
        </span>
      </div>

      {report.notes?.map((n) => (
        <p key={n} className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <AlertTriangle size={13} className="mt-0.5 shrink-0" aria-hidden="true" />{n}
        </p>
      ))}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {report.kpis.map((k) => {
          const Icon = KPI_ICONS[k.key] ?? BarChart2
          return (
            <div key={k.key} className="flex gap-2.5 rounded-xl border border-border-default px-3 py-2.5"
              title={k.historical_change_pct != null ? `${signed(k.historical_change_pct, 0)} vs ${report.historical_label}` : undefined}>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-600">
                <Icon size={17} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[11px] text-text-secondary">{k.label}</p>
                <p className="text-[17px] font-bold leading-tight text-text-primary">{fmtValue(k.kind, k.value, cur)}</p>
                <Change kpi={k} />
              </div>
            </div>
          )
        })}
      </div>

      <div>
        <p className="mb-2 text-sm font-bold text-text-primary">Campaign Performance</p>
        <div className="overflow-x-auto rounded-lg border border-border-default">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] text-text-secondary">
              <tr>
                <th className="px-3 py-2 font-semibold">Campaign</th>
                {cols.map((c) => <th key={c} className="px-3 py-2 font-semibold">{COL_LABEL[c]}</th>)}
                <th className="px-3 py-2 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {report.campaigns.map((c) => (
                <tr key={c.id} className="border-t border-border-default">
                  <td className="px-3 py-2 font-semibold text-text-primary">{c.name}</td>
                  {cols.map((k) => (
                    <td key={k} className="px-3 py-2 text-text-primary">{fmtValue(COL_KIND[k], c.metrics[k], cur)}</td>
                  ))}
                  <td className="px-3 py-2"><Pill status={c.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {report.ai && (
        <div className="flex gap-3 rounded-xl border border-primary-200 bg-primary-50/60 p-4">
          <Sparkles size={20} className="mt-0.5 shrink-0 text-primary-600" aria-hidden="true" />
          <div className="space-y-2 text-[13px] leading-relaxed text-text-primary">
            <p className="text-sm font-bold">AI Performance Summary</p>
            <p>{report.ai.summary}</p>
            {report.ai.recommended_action && (
              <p><span className="font-semibold text-primary-600">Recommended Action:</span> {report.ai.recommended_action}</p>
            )}
          </div>
        </div>
      )}

      {report.template !== 'compact' && report.ads.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowAds((v) => !v)}
            aria-expanded={showAds}
            className="flex w-full items-center justify-between rounded-lg px-1 py-1 text-sm font-bold text-text-primary hover:bg-slate-50"
          >
            Ad Performance ({report.ads.length} ad{report.ads.length === 1 ? '' : 's'})
            {showAds ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
          </button>
          {showAds && (
            <ul className="mt-2 space-y-2">
              {report.ads.map((a) => (
                <li key={a.id} className="rounded-xl border border-border-default px-3 py-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-text-primary">{a.name}</p>
                      <p className="truncate text-[11px] text-text-secondary">{a.campaign_name}</p>
                    </div>
                    <Pill status={a.status} />
                  </div>
                  <p className="mt-1.5 text-[11px] text-text-secondary">
                    Spend {fmtValue('money', a.metrics.spend, cur)} · CTR {fmtValue('pct', a.metrics.ctr, cur)} · CPC {fmtValue('money', a.metrics.cpc, cur)}
                    {' '}· Leads {a.metrics.leads} · Messages {a.metrics.messages} · CPL {fmtValue('money', a.metrics.cpl, cur)}
                  </p>
                  {a.note && <p className="mt-1.5 text-xs text-text-primary">{a.note}</p>}
                  {a.action && <p className="mt-0.5 text-xs text-primary-600"><b>Recommendation:</b> {a.action}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

export default function EmailPreview({ report, loading, error, frequency, onRefresh }) {
  const noun = FREQUENCY_NOUN[frequency] ?? 'hourly'
  return (
    <section className="rounded-2xl border border-border-default bg-white p-5 shadow-card" aria-labelledby="preview-title" aria-busy={loading}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="preview-title" className="text-[17px] font-bold text-text-primary">Email Report Preview</h2>
          <p className="text-xs text-text-secondary">Preview of the {noun} report you&apos;ll receive in your inbox.</p>
        </div>
        <Button variant="outline" icon={RefreshCw} onClick={onRefresh} loading={loading} className="shrink-0">
          Refresh Preview
        </Button>
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-border-default">
        <div className="flex items-center justify-between gap-3 bg-[#0b2a6f] px-5 py-4">
          <div className="flex items-center gap-3">
            <Logo />
            <div>
              <p className="text-lg font-bold leading-tight text-white">Decoinks</p>
              <p className="text-xs text-indigo-200">Ad Intelligence Report</p>
            </div>
          </div>
          <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
            {report?.badge ?? 'Hourly Report'}
          </span>
        </div>

        {loading && !report && (
          <div className="space-y-3 p-4" aria-label="Loading preview">
            <div className="h-6 w-2/3 animate-pulse rounded bg-slate-100" />
            <div className="grid grid-cols-3 gap-2">{[...Array(6)].map((_, i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-100" />)}</div>
            <div className="h-28 animate-pulse rounded-xl bg-slate-100" />
            <p className="text-center text-xs text-text-secondary">Fetching live data from Meta…</p>
          </div>
        )}
        {!loading && error && (
          <p className="m-4 flex items-start gap-2 rounded-lg bg-red-50 px-3 py-3 text-sm text-red-700">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />{error}
          </p>
        )}
        {!error && report?.status === 'no_data' && (
          <div className="m-4 flex items-start gap-3 rounded-lg bg-slate-50 px-4 py-4 text-sm text-text-secondary">
            <Clock size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold text-text-primary">No data to show yet</p>
              <p className="mt-0.5">{report.message}</p>
            </div>
          </div>
        )}
        {!error && report?.status === 'ok' && (
          <div className={cn(loading && 'opacity-50 transition-opacity')}><Body report={report} /></div>
        )}
      </div>
    </section>
  )
}
