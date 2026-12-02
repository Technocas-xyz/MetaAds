import { useMemo } from 'react'
import { Megaphone } from 'lucide-react'
import Table from '../../../components/ui/Table'
import StatusPill from '../../../components/shared/StatusPill'
import EmptyState from '../../../components/ui/EmptyState'
import { groupByCampaign } from '../../../hooks/queries/useOwnAds'
import { Thumb } from '../shared'
import { fmtInt, fmtMoney, fmtPct, useSortedRows } from '../metrics'

const OBJECTIVES = {
  OUTCOME_SALES: 'Sales',
  OUTCOME_LEADS: 'Leads',
  OUTCOME_AWARENESS: 'Awareness',
  OUTCOME_ENGAGEMENT: 'Engagement',
  OUTCOME_TRAFFIC: 'Traffic',
  OUTCOME_APP_PROMOTION: 'App promotion',
  MESSAGES: 'Messages',
}

const objectiveLabel = (o) =>
  OBJECTIVES[o] ?? (o ? o.replace(/^OUTCOME_/, '').replace(/_/g, ' ').toLowerCase() : null)

const COLUMNS = [
  {
    key: 'name',
    header: 'Campaign',
    sortable: true,
    cell: (c) => (
      <div className="flex min-w-[220px] items-center gap-3">
        <Thumb src={c.thumbnail_url} />
        <div className="min-w-0">
          <p className="truncate font-medium text-text-primary" title={c.name}>{c.name}</p>
          <p className="truncate text-xs capitalize text-text-tertiary">
            {[objectiveLabel(c.objective), `${c.ads.length} ad${c.ads.length === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}
          </p>
        </div>
      </div>
    ),
  },
  { key: 'status', header: 'Status', sortable: true, cell: (c) => <StatusPill status={c.status} /> },
  { key: 'spend', header: 'Spend', sortable: true, align: 'right', cell: (c) => <span className="tabular-nums">{fmtMoney(c.spend)}</span> },
  { key: 'impressions', header: 'Impressions', sortable: true, align: 'right', hideOn: 'md', cell: (c) => <span className="tabular-nums">{fmtInt(c.impressions)}</span> },
  { key: 'clicks', header: 'Clicks', sortable: true, align: 'right', cell: (c) => <span className="tabular-nums">{fmtInt(c.clicks)}</span> },
  { key: 'ctr', header: 'CTR', sortable: true, align: 'right', hideOn: 'sm', cell: (c) => <span className="tabular-nums">{fmtPct(c.ctr)}</span> },
  { key: 'results', header: 'Results', sortable: true, align: 'right', cell: (c) => <span className="tabular-nums">{fmtInt(c.results)}</span> },
  { key: 'cpl', header: 'CPL', sortable: true, align: 'right', cell: (c) => <span className="font-semibold tabular-nums">{fmtMoney(c.cpl)}</span> },
]

/** Campaign roll-up of the per-ad report. Results = conversations started; CPL = spend / results. */
export default function CampaignsTable({ ads = [], isLoading }) {
  const campaigns = useMemo(() => groupByCampaign(ads), [ads])
  const { sorted, sort } = useSortedRows(campaigns, { key: 'spend', dir: 'desc' })

  return (
    <div className="space-y-2">
      <Table
        columns={COLUMNS}
        data={sorted}
        loading={isLoading}
        sort={sort}
        empty={
          <EmptyState
            icon={Megaphone}
            title="No campaigns in this period"
            description="Try a longer date range in the top bar."
            className="border-0 shadow-none"
          />
        }
      />
      <p className="px-1 text-xs text-text-tertiary">
        Results are messaging conversations started; CPL is spend per conversation.
      </p>
    </div>
  )
}
