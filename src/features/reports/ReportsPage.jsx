import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import toast from 'react-hot-toast'
import {
  ArrowRight, BarChart3, Calendar, Check, ChevronDown, Download, FileText, History,
  Image as ImageIcon, Loader2, Megaphone, MoreHorizontal, Search, Target, Trash2,
  TrendingDown, TrendingUp, Users,
} from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import Breadcrumb from '../../components/layout/Breadcrumb'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import { cn } from '../../lib/utils'
import useCan from '../../hooks/useCan'
import { useDatePreset, useFbDaily, useFbReport, groupByCampaign } from '../../hooks/queries/useOwnAds'
import { useCompetitors, useCompetitorsSummary } from '../../hooks/queries/useCompetitors'
import { pctChange } from '../../lib/datePresets'
import { downloadCSV, todayStamp } from '../../lib/csv'
import {
  REPORTS,
  REPORTS_BY_ID,
  rangeLabelFor,
  makeRecentEntry,
  loadRecentReports,
  saveRecentReports,
} from './reportDefinitions'

// Type pill colours, one per report type.
const TYPE_STYLE = {
  performance: { label: 'Performance', cls: 'bg-violet-50 text-violet-700' },
  competitor:  { label: 'Competitor',  cls: 'bg-sky-50 text-sky-700' },
  campaign:    { label: 'Campaign',    cls: 'bg-primary-50 text-primary-700' },
  creative:    { label: 'Creative',    cls: 'bg-green-50 text-green-700' },
}

const MENU_CLS =
  'z-50 min-w-[180px] overflow-hidden rounded-xl border border-border-default bg-bg-card p-1 shadow-card-hover'
const ITEM_CLS =
  'flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-text-primary outline-none select-none hover:bg-bg-app focus:bg-bg-app'

const generatedFmt = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
})

// ── Decorative card art (light blue, top-right) ──────────────────────────────

function CardArt({ type }) {
  if (type === 'performance') {
    return (
      <svg width="96" height="64" viewBox="0 0 96 64" fill="none" aria-hidden="true">
        {[[4, 46], [18, 38], [32, 30], [46, 40], [60, 20], [74, 10], [86, 4]].map(([x, y], i) => (
          <rect key={x} x={x} y={y} width="9" height={64 - y} rx="2" fill="#3570F4" fillOpacity={0.25 + i * 0.1} />
        ))}
      </svg>
    )
  }
  const Icon = { competitor: Users, campaign: Target, creative: ImageIcon }[type]
  return Icon ? <Icon size={62} strokeWidth={1.5} className="text-primary-300" fill="rgb(var(--bg-primary-100))" aria-hidden="true" /> : null
}

function ReportCard({ report, rangeLabel, generating, onGenerate, locked }) {
  const Icon = report.icon
  return (
    <div className="relative flex flex-col overflow-hidden rounded-card border border-border-default bg-white p-5 shadow-card">
      <div className="pointer-events-none absolute right-4 top-4 opacity-60">
        <CardArt type={report.id} />
      </div>
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-50 text-primary-600" aria-hidden="true">
        <Icon size={24} />
      </span>
      <h3 className="mt-4 text-lg font-bold text-text-primary">{report.title}</h3>
      <p className="mt-1 min-h-[2.75rem] max-w-[240px] text-sm leading-[1.4rem] text-text-secondary">{report.description}</p>
      <div className="mt-4">
        <Button size="lg" trailingIcon={ArrowRight} loading={generating} onClick={onGenerate} disabled={locked} title={locked ? "Your access doesn't include exporting reports" : undefined} className="font-semibold">
          Generate Report
        </Button>
      </div>
      <p className="mt-4 flex items-center gap-2 text-sm text-text-secondary">
        <Calendar size={15} aria-hidden="true" />
        {rangeLabel}
      </p>
    </div>
  )
}

// ── Recent reports table ─────────────────────────────────────────────────────

function TypeFilter({ value, onChange }) {
  const current = value === 'all' ? 'All Reports' : TYPE_STYLE[value]?.label
  const options = [['all', 'All Reports'], ...REPORTS.map((r) => [r.id, TYPE_STYLE[r.id]?.label ?? r.title])]
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className="flex h-10 items-center gap-2 rounded-xl border border-border-default bg-white px-3.5 text-[13px] font-medium text-text-primary outline-none hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-primary-500">
        {current}
        <ChevronDown size={14} className="text-text-secondary" aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content sideOffset={6} align="end" className={MENU_CLS}>
          {options.map(([v, label]) => (
            <DropdownMenu.Item key={v} onSelect={() => onChange(v)} className={cn(ITEM_CLS, v === value && 'font-semibold text-primary-600')}>
              <span className="flex-1">{label}</span>
              {v === value && <Check size={14} aria-hidden="true" />}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

function RecentReports({ recent, busy, onDownload, onRemove, onClear }) {
  const [query, setQuery] = useState('')
  const [type, setType] = useState('all')
  const rows = recent.filter((e) =>
    (type === 'all' || e.type === type) &&
    (!query || `${e.name} ${e.rangeLabel} ${e.periodText ?? ''}`.toLowerCase().includes(query.toLowerCase()))
  )
  const th = 'px-3 py-3 text-left text-[13px] font-semibold text-text-primary'

  return (
    <section className="rounded-card border border-border-default bg-white p-5 shadow-card" aria-labelledby="recent-reports">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-600" aria-hidden="true">
          <FileText size={20} />
        </span>
        <h2 id="recent-reports" className="text-lg font-bold text-text-primary">Recent Reports</h2>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search reports..."
              aria-label="Search reports"
              className="h-10 w-60 rounded-xl border border-border-default bg-white pl-9 pr-3 text-sm text-text-primary outline-none placeholder:text-text-tertiary focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20"
            />
          </div>
          <TypeFilter value={type} onChange={setType} />
        </div>
      </div>

      {recent.length === 0 ? (
        <EmptyState
          icon={History}
          title="No reports generated yet"
          description="Reports you generate above will appear here so you can download them again."
          className="mt-4 rounded-none border-0 py-10 shadow-none"
        />
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="bg-slate-50">
                <th scope="col" className={cn(th, 'rounded-l-lg pl-4')}>Report Name</th>
                <th scope="col" className={th}>Type</th>
                <th scope="col" className={th}>Date Range</th>
                <th scope="col" className={th}>Generated On</th>
                <th scope="col" className={th}>Status</th>
                <th scope="col" className={cn(th, 'rounded-r-lg pr-4 text-right')}>Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-default">
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-text-secondary">No reports match your search.</td>
                </tr>
              )}
              {rows.map((e) => {
                const isBusy = !!busy[`recent:${e.id}`]
                const style = TYPE_STYLE[e.type]
                return (
                  <tr key={e.id} className="transition-colors hover:bg-primary-50/40">
                    <td className="py-3 pl-4 pr-3">
                      <div className="flex items-center gap-3">
                        <FileText size={17} className="shrink-0 text-text-secondary" aria-hidden="true" />
                        <span className="font-medium text-text-primary">{e.name}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span className={cn('inline-flex rounded-md px-2.5 py-0.5 text-xs font-semibold', style?.cls)}>{style?.label ?? e.type}</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-text-primary">
                      <span title={e.periodText ?? undefined}>{e.rangeLabel}</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-text-primary">{generatedFmt.format(new Date(e.generatedAt))}</td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span className="inline-flex items-center gap-2 text-text-primary" title={e.rowCount != null ? `${e.rowCount} rows` : undefined}>
                        <span className="h-2.5 w-2.5 rounded-full bg-success-500" aria-hidden="true" />
                        Ready
                      </span>
                    </td>
                    <td className="py-3 pl-3 pr-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onDownload(e)}
                          disabled={isBusy}
                          aria-label={`Download ${e.name} (${e.rangeLabel})`}
                          title="Download again"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-primary-600 transition-colors hover:bg-primary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:opacity-60"
                        >
                          {isBusy ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : <Download size={17} aria-hidden="true" />}
                        </button>
                        <DropdownMenu.Root>
                          <DropdownMenu.Trigger
                            aria-label={`More actions for ${e.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-primary outline-none transition-colors hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-primary-500"
                          >
                            <MoreHorizontal size={18} aria-hidden="true" />
                          </DropdownMenu.Trigger>
                          <DropdownMenu.Portal>
                            <DropdownMenu.Content sideOffset={4} align="end" className={MENU_CLS}>
                              <DropdownMenu.Item onSelect={() => onDownload(e)} className={ITEM_CLS}>
                                <Download size={14} className="text-text-secondary" aria-hidden="true" />
                                Download again
                              </DropdownMenu.Item>
                              <DropdownMenu.Item onSelect={() => onRemove(e.id)} className={ITEM_CLS}>
                                <Trash2 size={14} className="text-text-secondary" aria-hidden="true" />
                                Remove from list
                              </DropdownMenu.Item>
                              <DropdownMenu.Separator className="my-1 h-px bg-border-default" />
                              <DropdownMenu.Item onSelect={onClear} className={cn(ITEM_CLS, 'text-danger-600 hover:bg-danger-50 focus:bg-danger-50')}>
                                <History size={14} aria-hidden="true" />
                                Clear all history
                              </DropdownMenu.Item>
                            </DropdownMenu.Content>
                          </DropdownMenu.Portal>
                        </DropdownMenu.Root>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

// ── Report insights (live numbers behind the reports) ────────────────────────

function InsightStat({ icon: Icon, value, label, title, tone }) {
  return (
    <div className="flex items-center gap-4 px-2 py-1" title={title}>
      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white text-primary-600 shadow-card" aria-hidden="true">
        <Icon size={26} />
      </span>
      <div className="min-w-0">
        <p className={cn('text-2xl font-bold leading-tight tabular-nums', tone ?? 'text-text-primary')}>{value}</p>
        <p className="truncate text-sm text-text-primary">{label}</p>
      </div>
    </div>
  )
}

function ReportInsights({ preset }) {
  const daily = useFbDaily(preset).data
  const report = useFbReport(preset).data
  const summary = useCompetitorsSummary().data
  const competitorsData = useCompetitors().data

  const stats = useMemo(() => {
    const ads = report?.ok === false ? [] : report?.ads ?? []
    const list = Array.isArray(competitorsData) ? competitorsData : competitorsData?.items ?? []
    const prev = daily?.previous_totals
    return {
      clicksPct: prev ? pctChange(daily?.totals?.clicks, prev.clicks) : null,
      activeCompetitors: summary?.active_competitors ?? (list.length ? list.filter((c) => c.status === 'Active').length : null),
      campaigns: ads.length ? groupByCampaign(ads).length : null,
      topCreatives: ads.length ? ads.filter((a) => a.rank != null).length : null,
    }
  }, [daily, report, summary, competitorsData])

  const { clicksPct } = stats
  const show = (n) => (n == null ? '—' : n.toLocaleString())

  return (
    <section className="rounded-card border border-border-default bg-gradient-to-br from-white to-primary-50/70 p-5 shadow-card" aria-labelledby="report-insights">
      <div className="flex flex-wrap items-start gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-600" aria-hidden="true">
          <BarChart3 size={20} />
        </span>
        <div>
          <h2 id="report-insights" className="text-lg font-bold leading-tight text-text-primary">Report Insights</h2>
          <p className="text-[13px] text-text-secondary">Quick summary from your latest reports.</p>
        </div>
        <Link to="/analytics" className="ml-auto flex items-center gap-1 text-sm font-semibold text-primary-600 hover:underline">
          View Full Analysis <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 xl:divide-x xl:divide-border-default">
        <InsightStat
          icon={clicksPct != null && clicksPct < 0 ? TrendingDown : TrendingUp}
          value={clicksPct == null ? '—' : `${clicksPct > 0 ? '+' : clicksPct < 0 ? '−' : ''}${Math.abs(clicksPct)}%`}
          tone={clicksPct == null ? undefined : clicksPct >= 0 ? 'text-success-600' : 'text-danger-600'}
          label="Overall Performance"
          title="Change in clicks vs the previous period"
        />
        <div className="xl:pl-6"><InsightStat icon={Users} value={show(stats.activeCompetitors)} label="Active Competitors" /></div>
        <div className="xl:pl-6"><InsightStat icon={Megaphone} value={show(stats.campaigns)} label="Total Campaigns" /></div>
        <div className="xl:pl-6">
          <InsightStat
            icon={ImageIcon}
            value={show(stats.topCreatives)}
            label="Top Creatives Identified"
            title="Ads with enough data to be ranked in the Creative Report"
          />
        </div>
      </div>
    </section>
  )
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function ReportsPage() {
  const queryClient = useQueryClient()
  const preset = useDatePreset()
  const canExport = useCan('reports.export')
  const [recent, setRecent] = useState(loadRecentReports)
  const [busy, setBusy] = useState({}) // key -> true while generating

  async function generate(type, usePreset, { recordKey, record }) {
    if (!canExport) { toast.error("Your access doesn't include exporting reports"); return }
    const def = REPORTS_BY_ID[type]
    if (!def) return
    setBusy((b) => ({ ...b, [recordKey]: true }))
    try {
      const { columns, rows, periodText } = await def.build({ queryClient, preset: usePreset })
      if (!rows?.length) throw new Error('This report has no rows to export.')
      downloadCSV(`${def.id}-report-${todayStamp()}.csv`, columns, rows)
      toast.success(`${def.title} downloaded (${rows.length} ${rows.length === 1 ? 'row' : 'rows'})`)
      if (record) {
        const entry = makeRecentEntry(def, usePreset, periodText, rows.length)
        setRecent((prev) => saveRecentReports([entry, ...prev]))
      }
    } catch (err) {
      toast.error(err?.response?.data?.detail || err?.message || `Could not generate ${def.title.toLowerCase()}`)
    } finally {
      setBusy((b) => {
        const next = { ...b }
        delete next[recordKey]
        return next
      })
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Breadcrumb />
        <PageHeader
          title="Reports"
          subtitle="Generate and download detailed ad reports for performance, competitors, and campaigns."
        />
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {REPORTS.map((r) => (
          <ReportCard
            key={r.id}
            report={r}
            rangeLabel={rangeLabelFor(r, preset)}
            generating={!!busy[`card:${r.id}`]}
            onGenerate={() => generate(r.id, preset, { recordKey: `card:${r.id}`, record: true })}
            locked={!canExport}
          />
        ))}
      </div>

      <RecentReports
        recent={recent}
        busy={busy}
        onDownload={(e) => generate(e.type, e.preset ?? preset, { recordKey: `recent:${e.id}`, record: false })}
        onRemove={(id) => setRecent((prev) => saveRecentReports(prev.filter((e) => e.id !== id)))}
        onClear={() => setRecent(saveRecentReports([]))}
      />

      <ReportInsights preset={preset} />
    </div>
  )
}
