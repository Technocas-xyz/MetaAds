import { useMemo, useState } from 'react'
import { Search, Download, LayoutGrid } from 'lucide-react'
import Table from '../../../components/ui/Table'
import Button from '../../../components/ui/Button'
import StatusPill from '../../../components/shared/StatusPill'
import EmptyState from '../../../components/ui/EmptyState'
import { downloadCSV, todayStamp } from '../../../lib/csv'
import { Thumb, SegmentedToggle } from '../shared'
import { adStatusLabel, fmtInt, fmtMoney, fmtPct, useSortedRows } from '../metrics'

const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PAUSED', label: 'Paused' },
]

const num = (v) => (v === null || v === undefined || Number(v) === 0 ? null : Number(v))

const COLUMNS = [
  {
    key: 'name',
    header: 'Ad',
    sortable: true,
    cell: (a) => (
      <div className="flex min-w-[200px] items-center gap-3">
        <Thumb src={a.thumbnail_url} />
        <p className="max-w-[260px] truncate font-medium text-text-primary" title={a.name}>{a.name}</p>
      </div>
    ),
  },
  {
    key: 'campaign',
    header: 'Campaign',
    sortable: true,
    hideOn: 'lg',
    cell: (a) => <span className="block max-w-[200px] truncate text-text-secondary" title={a.campaign}>{a.campaign ?? '—'}</span>,
  },
  { key: 'status', header: 'Status', sortable: true, cell: (a) => <StatusPill status={adStatusLabel(a.status)} /> },
  { key: 'spend', header: 'Spend', sortable: true, align: 'right', cell: (a) => <span className="tabular-nums">{fmtMoney(a.spend)}</span> },
  { key: 'impressions', header: 'Impr.', sortable: true, align: 'right', hideOn: 'md', cell: (a) => <span className="tabular-nums">{fmtInt(a.impressions)}</span> },
  { key: 'clicks', header: 'Clicks', sortable: true, align: 'right', cell: (a) => <span className="tabular-nums">{fmtInt(a.clicks)}</span> },
  { key: 'ctr', header: 'CTR', sortable: true, align: 'right', hideOn: 'sm', cell: (a) => <span className="tabular-nums">{fmtPct(num(a.ctr))}</span> },
  { key: 'cpc', header: 'CPC', sortable: true, align: 'right', hideOn: 'md', cell: (a) => <span className="tabular-nums">{fmtMoney(num(a.cpc))}</span> },
  { key: 'conversations', header: 'Conv.', sortable: true, align: 'right', cell: (a) => <span className="tabular-nums">{fmtInt(a.conversations)}</span> },
  { key: 'cost_per_convo', header: 'CPL', sortable: true, align: 'right', cell: (a) => <span className="font-semibold tabular-nums">{fmtMoney(num(a.cost_per_convo))}</span> },
]

const CSV_COLUMNS = [
  { label: 'Ad', value: (a) => a.name },
  { label: 'Meta ad ID', value: (a) => a.meta_ad_id },
  { label: 'Campaign', value: (a) => a.campaign },
  { label: 'Ad set', value: (a) => a.adset },
  { label: 'Status', value: (a) => a.status },
  { label: 'Spend', value: (a) => a.spend },
  { label: 'Impressions', value: (a) => a.impressions },
  { label: 'Clicks', value: (a) => a.clicks },
  { label: 'CTR %', value: (a) => a.ctr },
  { label: 'CPC', value: (a) => a.cpc },
  { label: 'Conversations', value: (a) => a.conversations },
  { label: 'Cost per conversation', value: (a) => a.cost_per_convo },
]

/** Per-ad report table with search, status filter, sortable columns and CSV export. */
export default function AdsTable({ ads = [], isLoading }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return ads.filter((a) =>
      (status === 'all' || a.status === status) &&
      (!q || `${a.name} ${a.campaign ?? ''} ${a.adset ?? ''}`.toLowerCase().includes(q))
    )
  }, [ads, query, status])
  const { sorted, sort } = useSortedRows(filtered, { key: 'spend', dir: 'desc' })

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <span className="sr-only">Search ads</span>
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search ads or campaigns…"
            className="h-9 w-full rounded-btn border border-border-default bg-white pl-9 pr-3 text-sm text-text-primary shadow-sm placeholder:text-text-tertiary focus:border-primary-400 focus:outline-none focus:ring-2 focus:ring-primary-100"
          />
        </label>
        <SegmentedToggle label="Status filter" options={STATUS_FILTERS} value={status} onChange={setStatus} />
        <div className="ml-auto flex items-center gap-3">
          <span className="text-xs text-text-tertiary">{sorted.length} of {ads.length} ads</span>
          <Button
            variant="outline"
            size="sm"
            icon={Download}
            disabled={!sorted.length}
            onClick={() => downloadCSV(`meta-ads-${todayStamp()}.csv`, CSV_COLUMNS, sorted)}
          >
            Export CSV
          </Button>
        </div>
      </div>

      <Table
        columns={COLUMNS}
        data={sorted}
        loading={isLoading}
        sort={sort}
        empty={
          <EmptyState
            icon={LayoutGrid}
            title={ads.length ? 'No ads match your filters' : 'No ads in this period'}
            description={ads.length ? 'Clear the search or status filter.' : 'Try a longer date range in the top bar.'}
            className="border-0 shadow-none"
          />
        }
      />
    </div>
  )
}
