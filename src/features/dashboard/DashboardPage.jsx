import { useMemo } from 'react'
import {
  Layers, CircleCheck, Clock, TriangleAlert,
  Database, MousePointerClick, Users, Tag, Percent,
} from 'lucide-react'
import toast from 'react-hot-toast'
import PageHeader from '../../components/ui/PageHeader'
import { SkeletonKPI } from '../../components/ui/Skeleton'
import BarChartCard from './components/BarChartCard'
import DonutChartCard from './components/DonutChartCard'
import RecentAdsTable from './components/RecentAdsTable'
import AdPerformanceChart from './components/AdPerformanceChart'
import SpendByCampaignCard from './components/SpendByCampaignCard'
import OverviewKpiCard from './components/OverviewKpiCard'
import InsightKpiCard from './components/InsightKpiCard'
import DashboardActions from './components/DashboardActions'
import { MetaDataEmpty } from '../analytics/shared'
import {
  fmtMoney, fmtInt, fmtPct, compareLabelFor,
  isDailyUnavailable, ratioOrNull, trendFor, withDerived,
} from '../analytics/metrics'
import {
  useDashboardSummary,
  useDashboardHooks,
  useDashboardAngles,
} from '../../hooks/queries/useDashboard'
import { useAds } from '../../hooks/queries/useAds'
import { useAnalyzeAd } from '../../hooks/queries/useAI'
import { useDatePreset, useFbDaily, useFbReport } from '../../hooks/queries/useOwnAds'
import { pctChange } from '../../lib/datePresets'

// ── Own-ads KPI definitions (Meta daily totals vs previous period) ────────────
function buildAdKPIs(totals, prev, series) {
  const t = totals ?? {}
  const p = prev ?? {}
  const cpl = ratioOrNull(t.cost_per_conversation)
  const ctr = t.impressions ? ratioOrNull(t.ctr) : null
  const row = (title, value, format, icon, cur, before, key, opts) => {
    const { pct, good } = trendFor(prev ? pctChange(cur, before) : null, opts)
    return { title, value, format, icon, trendPct: pct, good, spark: series.map((d) => d[key] ?? null) }
  }
  return [
    row('Total Ad Spend', t.spend ?? null, fmtMoney, Database, t.spend, p.spend, 'spend'),
    row('Total Clicks', t.clicks ?? null, fmtInt, MousePointerClick, t.clicks, p.clicks, 'clicks'),
    row('Total Leads', t.conversations ?? null, fmtInt, Users, t.conversations, p.conversations, 'conversations'),
    row('Cost per Lead (CPL)', cpl, fmtMoney, Tag, cpl, ratioOrNull(p.cost_per_conversation), 'cpl', { lowerIsBetter: true }),
    row('Average CTR', ctr, (v) => fmtPct(v), Percent, ctr, ratioOrNull(p.ctr), 'ctr'),
  ]
}

// ── Competitor KPI definitions ────────────────────────────────────────────────
function buildCompetitorKPIs(summary) {
  const t = summary?.trends ?? {}
  return [
    { title: 'Total Ads Captured', value: summary?.total_ads,        icon: Layers,        trendPct: t.total_ads,        href: '/ads' },
    { title: 'Analyzed Ads',       value: summary?.analyzed_ads,     icon: CircleCheck,   trendPct: t.analyzed_ads,     href: '/ads?status=analyzed' },
    { title: 'Pending Analysis',   value: summary?.pending_analysis, icon: Clock,         trendPct: t.pending_analysis, href: '/ads?status=pending' },
    { title: 'Low Confidence',     value: summary?.low_confidence,   icon: TriangleAlert, trendPct: t.low_confidence,   href: '/low-confidence' },
  ]
}

// ── Page ───────────────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const preset = useDatePreset()
  const dailyQuery = useFbDaily(preset)
  const reportQuery = useFbReport(preset)

  const { data: summary, isLoading: summaryLoading } = useDashboardSummary()
  const { data: hooksData, isLoading: hooksLoading }   = useDashboardHooks()
  const { data: anglesData, isLoading: anglesLoading }  = useDashboardAngles()
  const { data: adsData, isLoading: adsLoading }        = useAds({ limit: 10, sort: '-captured_at' })
  const { mutate: analyzeAd } = useAnalyzeAd()

  const daily = dailyQuery.data
  const report = reportQuery.data
  const fbUnavailable = isDailyUnavailable(dailyQuery)
  const series = useMemo(() => withDerived(daily?.series ?? []), [daily])
  const adKpis = buildAdKPIs(daily?.totals, daily?.previous_totals, series)
  const reportAds = report?.ok === false ? [] : report?.ads ?? []
  const compareLabel = compareLabelFor(preset)

  const barData    = hooksData?.map((h) => ({ name: h.type,  value: h.count })) ?? []
  const donutData  = anglesData?.map((a) => ({ name: a.angle, value: a.count, pct: a.pct })) ?? []
  const ads        = adsData?.data ?? []
  const competitorKpis = buildCompetitorKPIs(summary)

  return (
    <div className="space-y-6">
      {/* Header — the date range comes from the global picker in the top bar */}
      <PageHeader
        eyebrow="Overview"
        title="Performance Overview"
        subtitle="Monitor your campaigns, track performance and discover market opportunities."
        rightSlot={<DashboardActions />}
      />

      {/* ── Own ad performance (Meta) ─────────────────────────────────────── */}
      {fbUnavailable ? (
        <MetaDataEmpty error={daily?.error ?? report?.error} />
      ) : (
        <>
          <div className="stagger grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {dailyQuery.isLoading
              ? Array.from({ length: 5 }).map((_, i) => <SkeletonKPI key={i} />)
              : adKpis.map((k) => (
                <OverviewKpiCard key={k.title} {...k} compareLabel={compareLabel} />
              ))}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <AdPerformanceChart
              className="lg:col-span-2"
              series={series}
              isLoading={dailyQuery.isLoading}
            />
            <SpendByCampaignCard ads={reportAds} isLoading={reportQuery.isLoading} />
          </div>
        </>
      )}

      {/* ── Market insights (competitor intelligence) ─────────────────────── */}
      <section aria-labelledby="market-insights" className="space-y-4 pt-2">
        <div>
          <h2 id="market-insights" className="text-xl font-bold text-text-primary">Market Insights</h2>
          <p className="mt-0.5 text-sm text-text-secondary">What your competitors are running right now.</p>
        </div>

        <div className="stagger grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {summaryLoading
            ? Array.from({ length: 4 }).map((_, i) => <SkeletonKPI key={i} />)
            : competitorKpis.map((kpi) => <InsightKpiCard key={kpi.title} {...kpi} />)}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <BarChartCard
            title="Hook Type Distribution"
            data={barData}
            viewAllHref="/hooks"
            isLoading={hooksLoading}
          />
          <DonutChartCard
            title="Angle Distribution"
            data={donutData}
            centerValue={summary?.analyzed_ads}
            centerLabel="Ads"
            viewAllHref="/angles"
            isLoading={anglesLoading}
          />
        </div>

        <RecentAdsTable
          ads={ads}
          isLoading={adsLoading}
          onAnalyze={(id) => analyzeAd(id, {
            onSuccess: () => toast.success('AI analysis complete'),
            onError:   () => toast.error('Analysis failed — try again'),
          })}
        />
      </section>
    </div>
  )
}
