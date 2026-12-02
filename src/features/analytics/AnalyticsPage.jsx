import { useMemo, useState } from 'react'
import {
  Eye, MousePointerClick, Percent, Coins,
  LayoutGrid, Layers, Play, TrendingUp, Infinity as InfinityIcon,
} from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import Breadcrumb from '../../components/layout/Breadcrumb'
import { Tabs, TabsContent } from '../../components/ui/Tabs'
import { SkeletonKPI } from '../../components/ui/Skeleton'
import { useDatePreset, useFbDaily, useFbReport, groupByCampaign } from '../../hooks/queries/useOwnAds'
import { pctChange } from '../../lib/datePresets'
import { MetaDataEmpty } from './shared'
import OverviewKpiCard from '../dashboard/components/OverviewKpiCard'
import OverviewInsights from './components/OverviewInsights'
import {
  compareLabelFor, fmtInt, fmtMoney, fmtPct,
  isDailyUnavailable, ratioOrNull, trendFor, withDerived,
} from './metrics'
import PerformanceTrendChart from './components/PerformanceTrendChart'
import CampaignsTable from './components/CampaignsTable'
import AdsTable from './components/AdsTable'
import TrendsGrid from './components/TrendsGrid'

function buildOverviewKPIs(totals, prev, series) {
  const t = totals ?? {}
  const p = prev ?? {}
  const ctr = t.impressions ? ratioOrNull(t.ctr) : null
  const cpc = ratioOrNull(t.cpc)
  const row = (title, value, format, icon, cur, before, key, opts) => {
    const { pct, good } = trendFor(prev ? pctChange(cur, before) : null, opts)
    return { title, value, format, icon, trendPct: pct, good, spark: series.map((d) => d[key] ?? null) }
  }
  return [
    row('Impressions', t.impressions ?? null, fmtInt, Eye, t.impressions, p.impressions, 'impressions'),
    row('Clicks', t.clicks ?? null, fmtInt, MousePointerClick, t.clicks, p.clicks, 'clicks'),
    row('CTR', ctr, (v) => fmtPct(v), Percent, ctr, ratioOrNull(p.ctr), 'ctr'),
    row('CPC', cpc, fmtMoney, Coins, cpc, ratioOrNull(p.cpc), 'cpc', { lowerIsBetter: true }),
  ]
}

export default function AnalyticsPage() {
  const preset = useDatePreset()
  const dailyQuery = useFbDaily(preset)
  const reportQuery = useFbReport(preset)
  const [tab, setTab] = useState('overview')

  const daily = dailyQuery.data
  const report = reportQuery.data
  const series = useMemo(() => withDerived(daily?.series ?? []), [daily])
  const reportAds = useMemo(() => (report?.ok === false ? [] : report?.ads ?? []), [report])
  const campaignCount = useMemo(() => groupByCampaign(reportAds).length, [reportAds])
  const kpis = buildOverviewKPIs(daily?.totals, daily?.previous_totals, series)
  const compareLabel = compareLabelFor(preset)
  const unavailable = isDailyUnavailable(dailyQuery)
  const reportLoading = reportQuery.isLoading

  const tabs = [
    { value: 'overview', label: 'Overview', icon: LayoutGrid },
    { value: 'campaigns', label: 'Campaigns', icon: Layers, badge: reportLoading ? undefined : campaignCount },
    { value: 'ads', label: 'Ads', icon: Play, badge: reportLoading ? undefined : reportAds.length },
    { value: 'trends', label: 'Trends', icon: TrendingUp },
  ]

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <Breadcrumb />
        <PageHeader
          title="Analytics"
          subtitle="Deep insights into ad performance and market trends."
          rightSlot={
            <span className="inline-flex items-center gap-2 rounded-full border border-border-default bg-white px-4 py-2 text-xs font-semibold text-text-primary shadow-card">
              <InfinityIcon size={18} strokeWidth={2.5} className="text-[#0866FF]" aria-hidden="true" />
              Meta ads (Facebook &amp; Instagram)
            </span>
          }
        />
      </div>

      {unavailable ? (
        <MetaDataEmpty error={daily?.error ?? report?.error} />
      ) : (
        <Tabs tabs={tabs} value={tab} onValueChange={setTab} size="lg">
          <TabsContent value="overview" className="mt-5 space-y-6 focus-visible:outline-none">
            <div className="stagger grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {dailyQuery.isLoading
                ? Array.from({ length: 4 }).map((_, i) => <SkeletonKPI key={i} />)
                : kpis.map((k) => <OverviewKpiCard key={k.title} {...k} layout="inline" compareLabel={compareLabel} />)}
            </div>
            <PerformanceTrendChart series={series} isLoading={dailyQuery.isLoading} />
            {!dailyQuery.isLoading && (
              <OverviewInsights totals={daily?.totals} prevTotals={daily?.previous_totals} preset={preset} />
            )}
          </TabsContent>

          <TabsContent value="campaigns" className="mt-5 focus-visible:outline-none">
            <CampaignsTable ads={reportAds} isLoading={reportLoading} />
          </TabsContent>

          <TabsContent value="ads" className="mt-5 focus-visible:outline-none">
            <AdsTable ads={reportAds} isLoading={reportLoading} />
          </TabsContent>

          <TabsContent value="trends" className="mt-5 focus-visible:outline-none">
            <TrendsGrid
              series={series}
              totals={daily?.totals}
              prevTotals={daily?.previous_totals}
              isLoading={dailyQuery.isLoading}
              compareLabel={compareLabel}
            />
          </TabsContent>
        </Tabs>
      )}
    </div>
  )
}
