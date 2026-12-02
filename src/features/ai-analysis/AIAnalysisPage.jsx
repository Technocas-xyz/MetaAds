import { useEffect, useMemo, useRef, useState } from 'react'
import useCan from '../../hooks/useCan'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import {
  TrendingUp, TrendingDown, ArrowRight, Eye, ChevronLeft, ChevronRight, Info,
  Sparkles, Layers, Trophy, Target, Zap, BarChart3, Search, MoreHorizontal,
  ExternalLink, Tag, ImageIcon, Play, Loader2,
} from 'lucide-react'
import {
  ResponsiveContainer,
  ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTip,
  PieChart, Pie, Cell,
  BarChart, Bar, Cell as BarCell, LabelList,
} from 'recharts'
import Breadcrumb from '../../components/layout/Breadcrumb'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import ConfidenceBadge from '../../components/ui/ConfidenceBadge'
import HookTypeBadge from '../../components/ui/HookTypeBadge'
import MarketOverview from './components/MarketOverview'
import CompetitorBreakdown from './components/CompetitorBreakdown'
import ExportMenu from './components/ExportMenu'
import { Sparkline } from '../dashboard/components/OverviewKpiCard'
import { useAllCompetitorInsights } from '../../hooks/queries/useInsights'
import {
  useAISummary,
  usePerformanceTimeline,
  useTopAnglesDonut,
  useConfidenceDist,
  useWinningAds,
} from '../../hooks/queries/useAIAnalysis'
import { triggerAnalyzeAll, getAnalyzeAllStatus } from '../../api/scraper'
import { cn } from '../../lib/utils'

// ── Shared card wrapper ────────────────────────────────────────────────────────
function Card({ title, icon: Icon, rightSlot, children, className, bodyClassName }) {
  return (
    <div className={cn('flex flex-col rounded-card border border-border-default bg-white shadow-card', className)}>
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4">
          <h3 className="flex items-center gap-2.5 text-base font-bold text-text-primary">
            {Icon && (
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary-600" aria-hidden="true">
                <Icon size={19} />
              </span>
            )}
            {title}
          </h3>
          {rightSlot}
        </div>
      )}
      <div className={cn('flex-1 p-5', bodyClassName)}>{children}</div>
    </div>
  )
}

function ViewAllLink({ to }) {
  return (
    <Link to={to} className="flex items-center gap-1 text-[13px] font-semibold text-primary-600 hover:underline">
      View All <ArrowRight size={13} aria-hidden="true" />
    </Link>
  )
}

// ── Shimmer helpers ────────────────────────────────────────────────────────────
function ChartShimmer({ h = 200 }) {
  return (
    <div className="animate-pulse rounded-card border border-border-default bg-white p-5 shadow-card">
      <div className="mb-4 h-4 w-36 rounded bg-gray-200" />
      <div className="rounded-lg bg-gray-100" style={{ height: h }} />
    </div>
  )
}

function KPIShimmer() {
  return (
    <div className="animate-pulse rounded-card border border-border-default bg-white p-4 shadow-card">
      <div className="flex items-start gap-3">
        <div className="h-11 w-11 rounded-xl bg-gray-200" />
        <div className="space-y-2">
          <div className="h-3 w-28 rounded bg-gray-200" />
          <div className="h-7 w-16 rounded bg-gray-200" />
          <div className="h-3 w-24 rounded bg-gray-200" />
        </div>
      </div>
    </div>
  )
}

// ── "Est." label with tooltip ─────────────────────────────────────────────────
const EST_MSG = 'Estimated based on derived signals like ad duration, repetition frequency, and engagement patterns. Not actual platform metrics.'

function EstLabel({ children }) {
  return (
    <TooltipPrimitive.Provider delayDuration={100}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>
          <span className="inline-flex cursor-help items-center gap-1">
            {children}
            <Info size={13} className="text-text-secondary" aria-hidden="true" />
          </span>
        </TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            sideOffset={6}
            className="z-50 max-w-[240px] rounded-lg border border-border-default bg-white px-3 py-2 text-xs leading-relaxed text-text-secondary shadow-lg"
          >
            {EST_MSG}
            <TooltipPrimitive.Arrow className="fill-white stroke-border-default stroke-[0.5]" />
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  )
}

// ── "Analyze All" (runs AI analysis on every unanalyzed ad) ──────────────────
function AnalyzeAllButton() {
  const qc = useQueryClient()
  const statusQ = useQuery({
    queryKey: ['analyze-all-status'],
    queryFn: getAnalyzeAllStatus,
    refetchInterval: (q) => (q.state.data?.running ? 4000 : false),
  })
  const start = useMutation({
    mutationFn: triggerAnalyzeAll,
    onSuccess: (res) => {
      if (res?.status === 'already_running') toast('Analysis is already running.')
      else if (res?.pending_count === 0) toast.success('All ads are already analyzed.')
      else toast.success(res?.message || 'AI analysis started.')
      statusQ.refetch()
    },
    onError: (err) => toast.error(err?.response?.data?.detail || 'Could not start analysis'),
  })

  const status = statusQ.data
  const running = !!status?.running
  const wasRunning = useRef(false)
  useEffect(() => {
    if (wasRunning.current && !running) {
      if (status?.job?.message) toast.error(status.job.message, { duration: 10000 })
      else if (status?.progress?.completed > 0) {
        toast.success(`Analysis complete: ${status.progress.completed} ads analyzed${status.progress.failed ? `, ${status.progress.failed} failed` : ''}`)
      }
      qc.invalidateQueries({ queryKey: ['ai-analysis'] })
    }
    wasRunning.current = running
  }, [running, status, qc])

  const p = status?.progress
  const label = running
    ? p?.total ? `Analyzing ${p.completed ?? 0}/${p.total}` : 'Analyzing…'
    : 'Analyze All'

  return (
    <Button
      size="lg"
      icon={running ? Loader2 : Sparkles}
      onClick={() => start.mutate()}
      disabled={running}
      loading={start.isPending}
      title="Run AI analysis on every ad that hasn't been analyzed yet"
      className={cn('px-5 font-semibold', running && '[&_svg]:animate-spin')}
    >
      {label}
    </Button>
  )
}

// ── KPI card ──────────────────────────────────────────────────────────────────
function AIKpiCard({ title, value, icon: Icon, trend, note, isEst, spark }) {
  const hasTrend = !!trend
  const up = trend > 0
  return (
    <div className="flex items-start gap-3 rounded-card border border-border-default bg-white p-4 shadow-card">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-50">
        <Icon size={21} className="text-primary-600" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium text-text-primary">
          {isEst ? <EstLabel>{title}</EstLabel> : title}
        </p>
        <div className="flex items-end justify-between gap-2">
          <p className="mt-0.5 text-[1.6rem] font-bold leading-tight tracking-tight text-text-primary tabular-nums">{value}</p>
          {spark?.filter((v) => v !== null && v !== undefined).length > 1 && (
            <div className="h-9 w-20 shrink-0" aria-hidden="true">
              <Sparkline spark={spark} />
            </div>
          )}
        </div>
        {hasTrend && (
          <p className={cn('mt-1 flex items-center gap-1 whitespace-nowrap text-xs font-semibold', up ? 'text-success-600' : 'text-danger-600')}>
            {up ? <TrendingUp size={13} aria-hidden="true" /> : <TrendingDown size={13} aria-hidden="true" />}
            {up ? '+' : '−'}{Math.abs(trend)}% vs last 7 days
          </p>
        )}
        {note && <p className="mt-1 text-xs text-text-secondary">{note}</p>}
      </div>
    </div>
  )
}

function buildKPIs(s, timeline) {
  if (!s) return []
  const series = (key) => (timeline ?? []).map((d) => d[key])
  return [
    { title: 'Total Ads Analyzed',   value: Number(s.total_analyzed ?? 0).toLocaleString(), icon: Layers, trend: s.avg_conf_trend },
    { title: 'Winning Ads',          value: Number(s.winning_ads ?? 0).toLocaleString(),    icon: Trophy, note: 'Active 30+ days', spark: series('winning_ads') },
    { title: 'Avg Confidence Score', value: `${s.avg_confidence}%`,  icon: Target,    trend: s.avg_conf_trend },
    { title: 'Est. Engagement Rate', value: `${s.engagement_rate}%`, icon: Zap,       trend: s.engagement_trend, isEst: true, spark: series('engagement_rate') },
    { title: 'Est. ROAS',            value: `${s.roas_est}x`,        icon: BarChart3, trend: s.roas_trend,       isEst: true, spark: series('roas') },
  ]
}

// ── Performance Over Time (Daily / Weekly / Monthly) ──────────────────────────
const PERIODS = [
  { value: 'daily',   label: 'Daily',   days: 14 },
  { value: 'weekly',  label: 'Weekly',  days: 84 },
  { value: 'monthly', label: 'Monthly', days: 90 },
]
const LINE_COLORS = { winning_ads: '#1F5AE8', engagement_rate: '#5F93F9', roas: '#16A34A' }

const avg = (rows, k) => +(rows.reduce((s, r) => s + (Number(r[k]) || 0), 0) / (rows.length || 1)).toFixed(2)

/** Daily points → weekly (7-day buckets) or monthly buckets. Counts are summed, rates averaged. */
function groupTimeline(points = [], period) {
  if (period === 'daily') return points
  const groups = []
  if (period === 'weekly') {
    for (let i = 0; i < points.length; i += 7) groups.push({ label: `Wk of ${points[i].date}`, rows: points.slice(i, i + 7) })
  } else {
    for (const p of points) {
      const month = String(p.date).split(' ')[0]
      const last = groups[groups.length - 1]
      if (last && last.label === month) last.rows.push(p)
      else groups.push({ label: month, rows: [p] })
    }
  }
  return groups.map((g) => ({
    date: g.label,
    winning_ads: g.rows.reduce((s, r) => s + (r.winning_ads || 0), 0),
    engagement_rate: avg(g.rows, 'engagement_rate'),
    roas: avg(g.rows, 'roas'),
  }))
}

function LineChartCustomTip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-border-default bg-white px-3 py-2 text-xs shadow-lg">
      <p className="mb-1.5 font-semibold text-text-primary">{label}</p>
      {payload.map((p) => (
        <div key={p.dataKey} className="flex items-center gap-2">
          <span className="h-2 w-2 flex-shrink-0 rounded-full" style={{ background: p.color }} />
          <span className="capitalize text-text-secondary">{p.dataKey.replace(/_/g, ' ')}:</span>
          <span className="font-medium text-text-primary">
            {p.dataKey === 'winning_ads' ? p.value : `${p.value}${p.dataKey === 'roas' ? 'x' : '%'}`}
          </span>
        </div>
      ))}
    </div>
  )
}

function LineChartCard() {
  const [period, setPeriod] = useState('daily')
  const days = PERIODS.find((p) => p.value === period).days
  const { data: raw, isLoading } = usePerformanceTimeline({ days })
  const data = useMemo(() => groupTimeline(raw ?? [], period), [raw, period])

  return (
    <Card
      title="Performance Over Time"
      rightSlot={
        <div role="group" aria-label="Time grouping" className="flex overflow-hidden rounded-lg border border-border-default">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              type="button"
              aria-pressed={p.value === period}
              onClick={() => setPeriod(p.value)}
              className={cn(
                'px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500',
                p.value === period ? 'bg-primary-600 text-white' : 'bg-white text-text-primary hover:bg-gray-50'
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
      }
    >
      {isLoading ? (
        <div className="h-56 animate-pulse rounded-lg bg-gray-100" />
      ) : (
        <>
          <div className="mb-3 flex flex-wrap gap-4">
            {Object.entries(LINE_COLORS).map(([key, color]) => (
              <div key={key} className="flex items-center gap-1.5 text-xs text-text-primary">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
                {key === 'winning_ads' ? 'Winning Ads' : key === 'engagement_rate'
                  ? <EstLabel>Engagement Rate</EstLabel>
                  : <EstLabel>ROAS</EstLabel>}
              </div>
            ))}
          </div>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 4, right: 0, left: -4, bottom: 0 }}>
                <defs>
                  <linearGradient id="aiWinFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={LINE_COLORS.winning_ads} stopOpacity={0.22} />
                    <stop offset="100%" stopColor={LINE_COLORS.winning_ads} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgb(var(--bg-slate-100))" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: 'rgb(var(--text-secondary))' }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={16} />
                <YAxis yAxisId="left" tick={{ fontSize: 10, fill: 'rgb(var(--text-secondary))' }} axisLine={false} tickLine={false} width={32} allowDecimals={false} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10, fill: 'rgb(var(--text-secondary))' }} axisLine={false} tickLine={false} width={36} tickFormatter={(v) => `${+Number(v).toFixed(1)}%`} />
                <RechartsTip content={<LineChartCustomTip />} cursor={{ stroke: 'rgb(var(--bg-slate-300))', strokeDasharray: '3 3' }} />
                <Area yAxisId="left" type="monotone" dataKey="winning_ads" stroke={LINE_COLORS.winning_ads} strokeWidth={2.25} fill="url(#aiWinFill)" dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
                <Line yAxisId="right" type="monotone" dataKey="engagement_rate" stroke={LINE_COLORS.engagement_rate} strokeWidth={2} dot={false} activeDot={{ r: 4 }} strokeDasharray="4 3" isAnimationActive={false} />
                <Line yAxisId="right" type="monotone" dataKey="roas" stroke={LINE_COLORS.roas} strokeWidth={2} dot={false} activeDot={{ r: 4 }} strokeDasharray="2 3" isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </Card>
  )
}

// ── Donut — Top Performing Angles ─────────────────────────────────────────────
const DONUT_PALETTE = ['#1A47C9', '#1F5AE8', '#3570F4', '#4F46E5', '#5F93F9', '#93B8FD', '#BFD5FE']

function DonutTip({ active, payload }) {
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

function fmtCompact(n) {
  return n >= 1000 ? `${+(n / 1000).toFixed(1)}k` : String(n)
}

function AnglesDonutCard({ data }) {
  const total = data.reduce((s, d) => s + d.value, 0)
  return (
    <Card title="Top Performing Angles" rightSlot={<ViewAllLink to="/angles" />}>
      {!data.length ? (
        <p className="flex h-48 items-center justify-center text-sm text-text-tertiary">No angles analyzed yet</p>
      ) : (
        <div className="flex items-center gap-5">
          <div className="relative h-40 w-40 flex-shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data} cx="50%" cy="50%" innerRadius={46} outerRadius={74} paddingAngle={1} dataKey="value" stroke="rgb(var(--surface-white))" strokeWidth={2} startAngle={90} endAngle={-270} isAnimationActive={false}>
                  {data.map((_, i) => <Cell key={i} fill={DONUT_PALETTE[i % DONUT_PALETTE.length]} />)}
                </Pie>
                <RechartsTip content={<DonutTip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-lg font-bold leading-none text-text-primary">{fmtCompact(total)}</span>
              <span className="mt-0.5 text-[11px] text-text-secondary">Total Ads</span>
            </div>
          </div>

          <ul className="min-w-0 flex-1 space-y-1.5">
            {data.map((item, i) => (
              <li key={item.name} className="flex min-w-0 items-center gap-2">
                <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ backgroundColor: DONUT_PALETTE[i % DONUT_PALETTE.length] }} />
                <span className="flex-1 truncate text-xs text-text-primary" title={item.name}>{item.name}</span>
                <span className="text-xs font-semibold text-text-primary tabular-nums">{item.pct}%</span>
                <span className="w-11 text-right text-xs text-text-secondary tabular-nums">{item.value.toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}

// ── Bar chart — Confidence Score Distribution ──────────────────────────────────
// Blue intensity per bucket (low → high confidence).
const BUCKET_BLUES = ['#BFD5FE', '#93B8FD', '#3570F4', '#1A47C9', '#3B82F6']

function ConfBarTip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="rounded-lg border border-border-default bg-white px-3 py-2 shadow-lg">
      <p className="text-xs font-medium text-text-primary">{d.range} — {d.label}</p>
      <p className="mt-0.5 text-xs text-text-secondary">
        <span className="font-semibold text-text-primary">{d.count} ads</span> ({d._total ? ((d.count / d._total) * 100).toFixed(1) : 0}%)
      </p>
    </div>
  )
}

function ConfidenceBarCard({ data }) {
  const total = data.reduce((s, d) => s + d.count, 0)
  const enriched = data.map((d) => ({ ...d, _total: total }))
  const inRanges = (ranges) => data.filter((d) => ranges.includes(d.range)).reduce((s, d) => s + d.count, 0)
  const low    = inRanges(['0–20', '21–40'])
  const medium = inRanges(['41–60'])
  const high   = inRanges(['61–80', '81–100'])
  const pct = (n) => (total ? Math.round((n / total) * 100) : 0)

  return (
    <Card title="Confidence Score Distribution">
      <div className="h-40">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={enriched} margin={{ top: 18, right: 4, left: -22, bottom: 0 }}>
            <CartesianGrid stroke="rgb(var(--bg-slate-100))" vertical={false} />
            <XAxis dataKey="range" tick={{ fontSize: 10, fill: 'rgb(var(--text-secondary))' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: 'rgb(var(--text-secondary))' }} axisLine={false} tickLine={false} />
            <RechartsTip content={<ConfBarTip />} cursor={{ fill: 'rgb(var(--bg-slate-100))' }} />
            <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false}>
              {enriched.map((d, i) => <BarCell key={d.range} fill={BUCKET_BLUES[i] ?? '#3570F4'} />)}
              <LabelList dataKey="count" position="top" style={{ fontSize: 10, fontWeight: 700, fill: 'rgb(var(--text-primary))' }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 grid grid-cols-3 divide-x divide-border-default rounded-xl bg-slate-50 py-2.5">
        {[
          { label: 'Low',    count: low,    color: 'text-danger-600'  },
          { label: 'Medium', count: medium, color: 'text-warning-600' },
          { label: 'High',   count: high,   color: 'text-success-600' },
        ].map(({ label, count, color }) => (
          <div key={label} className="text-center">
            <p className={cn('text-lg font-bold leading-tight', color)}>{pct(count)}%</p>
            <p className="text-xs text-text-secondary">{label} ({count})</p>
          </div>
        ))}
      </div>
    </Card>
  )
}

// ── Winning ads table ──────────────────────────────────────────────────────────
const PLATFORM_DOT = { Facebook: 'bg-blue-500', Instagram: 'bg-pink-500', TikTok: 'bg-black', YouTube: 'bg-red-500' }
const TIER_COLOR   = { 1: 'red', 2: 'amber', 3: 'slate' }
const PER_PAGE = 5

function AdThumb({ ad }) {
  const [failed, setFailed] = useState(false)
  return (
    <div className="relative h-11 w-16 overflow-hidden rounded-lg border border-border-default bg-slate-100">
      {ad.media_url && !failed ? (
        <img src={ad.media_url} alt="" className="h-full w-full object-cover" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <span className="flex h-full w-full items-center justify-center text-slate-400"><ImageIcon size={16} aria-hidden="true" /></span>
      )}
      {ad.is_video && (
        <span className="absolute inset-0 flex items-center justify-center" aria-label="Video ad">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-white"><Play size={10} fill="currentColor" aria-hidden="true" /></span>
        </span>
      )}
    </div>
  )
}

function TableRowSkeleton() {
  return (
    <tr className="border-b border-border-default">
      {[24, 64, 120, 100, 90, 40, 80, 80, 50].map((w, i) => (
        <td key={i} className="px-4 py-4">
          <div className="h-3.5 animate-pulse rounded bg-gray-200" style={{ width: w }} />
        </td>
      ))}
    </tr>
  )
}

function MobileAdCard({ ad }) {
  return (
    <Link to={`/ads/${ad.id}`} className="block rounded-card border border-border-default bg-white p-4 shadow-card">
      <div className="flex gap-3">
        <AdThumb ad={ad} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="truncate text-sm font-semibold text-text-primary">{ad.competitor?.name}</p>
            <span className="shrink-0 text-xs font-bold text-success-600">{ad.running_since_days}d running</span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {ad.hook_type && <HookTypeBadge type={ad.hook_type} />}
            <ConfidenceBadge score={ad.confidence_score} />
          </div>
          <p className="mt-2 text-[11px] text-text-tertiary">since {ad.running_since_date}</p>
        </div>
      </div>
    </Link>
  )
}

function Pagination({ page, perPage, total, onPage }) {
  const totalPages = Math.max(1, Math.ceil(total / perPage))
  const start = (page - 1) * perPage + 1
  const end   = Math.min(page * perPage, total)
  const first = Math.max(1, Math.min(page - 2, totalPages - 4))
  const pages = Array.from({ length: Math.min(totalPages, 5) }, (_, i) => first + i)
  const btn = 'flex h-9 w-9 items-center justify-center rounded-lg text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500'
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-default px-5 py-3">
      <p className="text-[13px] text-text-secondary">
        Showing <span className="font-semibold text-text-primary">{total > 0 ? start : 0}–{end}</span> of <span className="font-semibold text-text-primary">{total}</span>
      </p>
      <div className="flex items-center gap-1.5">
        <button type="button" aria-label="Previous page" onClick={() => onPage(page - 1)} disabled={page === 1} className={cn(btn, 'border border-border-default bg-white text-text-secondary hover:bg-gray-50 disabled:opacity-40')}>
          <ChevronLeft size={15} aria-hidden="true" />
        </button>
        {pages.map((p) => (
          <button key={p} type="button" aria-current={p === page ? 'page' : undefined} onClick={() => onPage(p)} className={cn(btn, p === page ? 'bg-primary-600 font-semibold text-white' : 'border border-border-default bg-white text-text-primary hover:bg-gray-50')}>
            {p}
          </button>
        ))}
        <button type="button" aria-label="Next page" onClick={() => onPage(page + 1)} disabled={page === totalPages} className={cn(btn, 'border border-border-default bg-white text-text-secondary hover:bg-gray-50 disabled:opacity-40')}>
          <ChevronRight size={15} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

function RowMenu({ ad }) {
  const item = 'flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-text-primary outline-none hover:bg-bg-app focus:bg-bg-app'
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label={`More actions for ${ad.competitor?.name ?? 'ad'}`}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-primary outline-none hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-primary-500"
      >
        <MoreHorizontal size={18} aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content sideOffset={4} align="end" className="z-50 min-w-[190px] rounded-xl border border-border-default bg-white p-1 shadow-card-hover">
          <DropdownMenu.Item asChild className={item}>
            <Link to={`/ads/${ad.id}`}><Eye size={14} className="text-text-secondary" aria-hidden="true" />View details</Link>
          </DropdownMenu.Item>
          {ad.ad_url && (
            <DropdownMenu.Item asChild className={item}>
              <a href={ad.ad_url} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} className="text-text-secondary" aria-hidden="true" />Open in Meta Ad Library</a>
            </DropdownMenu.Item>
          )}
          {ad.competitor?.id && (
            <DropdownMenu.Item asChild className={item}>
              <Link to={`/ai-analysis/competitors/${ad.competitor.id}`}><Sparkles size={14} className="text-text-secondary" aria-hidden="true" />Competitor analysis</Link>
            </DropdownMenu.Item>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

function WinningAdsTable({ data, isLoading }) {
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return data ?? []
    return (data ?? []).filter((ad) =>
      [ad.competitor?.name, ad.hook_type, ad.angle, ad.offer_type, ad.headline]
        .some((v) => v && String(v).toLowerCase().includes(q))
    )
  }, [data, query])
  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE))
  const current = Math.min(page, totalPages)
  const paged = filtered.slice((current - 1) * PER_PAGE, current * PER_PAGE)
  const th = 'px-4 py-3 text-left text-[13px] font-semibold text-text-primary whitespace-nowrap'

  return (
    <Card
      title="Winning Ads — active for more than 30 days"
      icon={Layers}
      bodyClassName="p-0 pt-4"
      rightSlot={
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setPage(1) }}
              placeholder="Search ads..."
              aria-label="Search winning ads"
              className="h-9 w-56 rounded-lg border border-border-default bg-white pl-9 pr-3 text-sm outline-none placeholder:text-text-tertiary focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20"
            />
          </div>
          <Link to="/ads" className="flex h-9 items-center gap-1 rounded-lg border border-border-default bg-white px-3 text-[13px] font-semibold text-primary-600 hover:bg-primary-50">
            View All <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </div>
      }
    >
      {/* Desktop table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border-default bg-slate-50">
              <th className={cn(th, 'w-12')}>#</th>
              <th className={th}>Ad Preview</th>
              <th className={th}>Competitor</th>
              <th className={th}>Hook / Angle</th>
              <th className={th}>Offer</th>
              <th className={th}>Days Running</th>
              <th className={cn(th, 'hidden lg:table-cell')}>Running Since</th>
              <th className={th}>AI Confidence</th>
              <th className={th}><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-default">
            {isLoading
              ? Array.from({ length: PER_PAGE }).map((_, i) => <TableRowSkeleton key={i} />)
              : paged.map((ad) => (
                  <tr key={ad.id} className="transition-colors hover:bg-primary-50/30">
                    <td className="px-4 py-3 text-sm text-text-secondary">#{ad.rank}</td>
                    <td className="px-4 py-3"><AdThumb ad={ad} /></td>
                    <td className="px-4 py-3">
                      <p className="max-w-[140px] truncate text-sm font-semibold text-text-primary">{ad.competitor?.name}</p>
                      <div className="mt-1 flex items-center gap-1.5">
                        {ad.competitor?.tier != null && (
                          <Badge color={TIER_COLOR[ad.competitor.tier] ?? 'gray'} className="text-[11px]">T{ad.competitor.tier}</Badge>
                        )}
                        <span className={cn('h-1.5 w-1.5 flex-shrink-0 rounded-full', PLATFORM_DOT[ad.platform] ?? 'bg-gray-400')} title={ad.platform} />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {ad.hook_type ? <HookTypeBadge type={ad.hook_type} /> : <span className="text-xs text-text-tertiary">—</span>}
                      {ad.angle && <p className="mt-1 text-xs text-text-secondary">{ad.angle}</p>}
                    </td>
                    <td className="px-4 py-3">
                      {ad.offer_type
                        ? (
                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary-50 px-2.5 py-1 text-xs font-semibold text-primary-700">
                            <Tag size={12} aria-hidden="true" />{ad.offer_type}
                          </span>
                        )
                        : <span className="text-xs text-text-tertiary">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-sm font-bold text-success-600">{ad.running_since_days}d</span>
                    </td>
                    <td className="hidden px-4 py-3 text-sm text-text-primary lg:table-cell">{ad.running_since_date}</td>
                    <td className="px-4 py-3">
                      {ad.analysis || ad.hook_type
                        ? <ConfidenceBadge score={ad.confidence_score} />
                        : <span className="text-xs text-text-tertiary">Not analyzed</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          to={`/ads/${ad.id}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-primary hover:bg-slate-100"
                          title="View ad"
                          aria-label={`View ${ad.competitor?.name ?? ''} ad`}
                        >
                          <Eye size={17} aria-hidden="true" />
                        </Link>
                        <RowMenu ad={ad} />
                      </div>
                    </td>
                  </tr>
                ))}
            {!isLoading && paged.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-sm text-text-secondary">
                  {query ? 'No winning ads match your search.' : 'No winning ads yet — ads appear here once they have run for more than 30 days.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile card list */}
      <div className="space-y-3 px-5 pb-5 md:hidden">
        {isLoading
          ? Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-20 animate-pulse rounded-card bg-gray-100" />)
          : paged.map((ad) => <MobileAdCard key={ad.id} ad={ad} />)}
      </div>

      {!isLoading && filtered.length > PER_PAGE && (
        <Pagination page={current} perPage={PER_PAGE} total={filtered.length} onPage={setPage} />
      )}
    </Card>
  )
}

// ── Main page ──────────────────────────────────────────────────────────────────
export default function AIAnalysisPage() {
  const canRun = useCan('ai.run')
  const { data: summary,  isLoading: sumLoading } = useAISummary()
  const { data: timeline } = usePerformanceTimeline({ days: 14 })
  const { data: angles,   isLoading: angLoading } = useTopAnglesDonut()
  const { data: confDist, isLoading: cdLoading  } = useConfidenceDist()
  const { data: winning,  isLoading: winLoading } = useWinningAds()
  const { data: competitorInsights } = useAllCompetitorInsights()

  const kpis = buildKPIs(summary, timeline)

  return (
    <div className="space-y-5">
      <Breadcrumb items={[
        { label: 'Dashboard',   to: '/dashboard' },
        { label: 'AI Analysis' },
      ]} />

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <Sparkles size={30} className="mt-0.5 shrink-0 text-primary-600" aria-hidden="true" />
          <div>
            <h1 className="text-[1.6rem] font-bold leading-tight tracking-tight text-text-primary">AI Analysis</h1>
            <p className="mt-1 text-sm text-text-secondary">Deep insights and performance analysis across your ad intelligence data.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ExportMenu competitors={competitorInsights} winningAds={winning} />
          {canRun && <AnalyzeAllButton />}
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {sumLoading
          ? Array.from({ length: 5 }).map((_, i) => <KPIShimmer key={i} />)
          : kpis.map((kpi) => <AIKpiCard key={kpi.title} {...kpi} />)}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.25fr_1.1fr_1fr]">
        <LineChartCard />
        {angLoading ? <ChartShimmer h={200} /> : <AnglesDonutCard data={angles ?? []} />}
        {cdLoading  ? <ChartShimmer h={200} /> : <ConfidenceBarCard data={confDist ?? []} />}
      </div>

      {/* Winning ads table */}
      <WinningAdsTable data={winning} isLoading={winLoading} />

      {/* Competitor-level analysis (market overview + per-competitor breakdown) */}
      <section aria-labelledby="competitor-insights" className="space-y-5 border-t border-border-default pt-5">
        <h2 id="competitor-insights" className="text-lg font-bold text-text-primary">Competitor Insights</h2>
        <MarketOverview />
        <CompetitorBreakdown />
      </section>
    </div>
  )
}
