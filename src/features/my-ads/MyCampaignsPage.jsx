import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Plus, Library, Download, X, Link2, RefreshCw } from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import Button from '../../components/ui/Button'
import Pagination from '../../components/ui/Pagination'
import EmptyState from '../../components/ui/EmptyState'
import useCan from '../../hooks/useCan'
import { useDatePreset, useFbReport, groupByCampaign } from '../../hooks/queries/useOwnAds'
import { datePresetLabel, parseCustomPreset } from '../../lib/datePresets'
import { formatRelative } from '../../lib/formatters'
import { downloadCSV, todayStamp } from '../../lib/csv'
import FilterDropdown from './components/FilterDropdown'
import CampaignsTable from './components/CampaignsTable'

// Our own ads only come from Meta, so "platform" can only honestly be Meta.
const PLATFORM_OPTIONS = [
  { value: 'all',  label: 'All' },
  { value: 'meta', label: 'Facebook & Instagram' },
]

const STATUS_OPTIONS = [
  { value: 'all',    label: 'All' },
  { value: 'Active', label: 'Active' },
  { value: 'Paused', label: 'Paused' },
]

const CSV_COLUMNS = [
  { label: 'Campaign',          value: (c) => c.name },
  { label: 'Campaign ID',       value: (c) => c.campaign_id },
  { label: 'Objective',         value: (c) => c.objective },
  { label: 'Platform',          value: () => 'Meta (Facebook/Instagram)' },
  { label: 'Status',            value: (c) => c.status },
  { label: 'Ads',               value: (c) => c.ads.length },
  { label: 'Spend',             value: (c) => c.spend },
  { label: 'Impressions',       value: (c) => c.impressions },
  { label: 'Clicks',            value: (c) => c.clicks },
  { label: 'Results (Conversations)', value: (c) => c.results },
  { label: 'CPL (Cost per Conversation)', value: (c) => c.cpl },
  { label: 'CTR %',             value: (c) => c.ctr },
]

export default function MyCampaignsPage() {
  const navigate = useNavigate()
  const preset = useDatePreset()
  const canEdit = useCan('my_ads.edit')
  const { data: report, isLoading, isError, refetch, isFetching } = useFbReport(preset)

  const [search, setSearch] = useState('')
  const [platform, setPlatform] = useState('all')
  const [status, setStatus] = useState('all')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)
  const [selected, setSelected] = useState(() => new Set())
  const [expanded, setExpanded] = useState(() => new Set())

  const noData = !isLoading && !isError && (!report?.ok || !(report?.ads?.length > 0))

  const campaigns = useMemo(
    () => groupByCampaign(report?.ok ? report.ads : []).sort((a, b) => b.spend - a.spend),
    [report]
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return campaigns.filter((c) => {
      if (status !== 'all' && c.status !== status) return false
      // platform: every row is Meta, so both options keep all rows
      if (q && !c.name.toLowerCase().includes(q)) return false
      return true
    })
  }, [campaigns, search, status])

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage))
  const safePage = Math.min(page, totalPages)
  const pageRows = filtered.slice((safePage - 1) * perPage, safePage * perPage)

  const selectedRows = campaigns.filter((c) => selected.has(c.name))
  const filtersActive = search.trim() !== '' || status !== 'all' || platform !== 'all'

  const resetPage = (fn) => (v) => { fn(v); setPage(1) }

  const toggle = (name) =>
    setSelected((prev) => {
      const next = new Set(prev)
      next.has(name) ? next.delete(name) : next.add(name)
      return next
    })

  const toggleAll = () =>
    setSelected((prev) => {
      const next = new Set(prev)
      const allOn = pageRows.every((r) => next.has(r.name))
      pageRows.forEach((r) => (allOn ? next.delete(r.name) : next.add(r.name)))
      return next
    })

  const toggleExpand = (name) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      next.has(name) ? next.delete(name) : next.add(name)
      return next
    })

  const exportSelected = () =>
    downloadCSV(`campaigns-${preset.replace(/:/g, '_')}-${todayStamp()}.csv`, CSV_COLUMNS, selectedRows)

  const clearFilters = () => {
    setSearch('')
    setStatus('all')
    setPlatform('all')
    setPage(1)
  }

  // ── Empty / error bodies ───────────────────────────────────────────────────
  let emptyBody
  if (isError) {
    emptyBody = (
      <EmptyState
        icon={RefreshCw}
        title="Couldn't load your campaigns"
        description="The performance report failed to load. Check the backend and try again."
        action={<Button size="sm" variant="outline" icon={RefreshCw} onClick={() => refetch()} loading={isFetching}>Retry</Button>}
        className="rounded-none border-0 shadow-none"
      />
    )
  } else if (noData) {
    emptyBody = (
      <EmptyState
        icon={Link2}
        title="No Meta ads synced yet"
        description={
          report?.ok === false && report?.error
            ? `${report.error} Connect your Meta ad account or run a sync to see campaigns here.`
            : `No ad data for ${parseCustomPreset(preset) ? datePresetLabel(preset) : datePresetLabel(preset).toLowerCase()}. Connect your Meta ad account or run a sync.`
        }
        action={<Button size="sm" icon={Link2} to="/integrations">Go to Integrations</Button>}
        className="rounded-none border-0 shadow-none"
      />
    )
  } else {
    emptyBody = (
      <EmptyState
        icon={Search}
        title="No campaigns match your filters"
        description="Try a different search term or status."
        action={<Button size="sm" variant="outline" onClick={clearFilters}>Clear filters</Button>}
        className="rounded-none border-0 shadow-none"
      />
    )
  }

  const lastSync = report?.data_freshness?.last_sync

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Ads"
        subtitle="Manage and track your advertising campaigns."
        rightSlot={
          <Button variant="ghost" size="sm" icon={Library} to="/my-ads/library" className="text-text-secondary">
            Brand Ad Library
          </Button>
        }
      />

      <div className="overflow-hidden rounded-card border border-border-default bg-white shadow-card">
        {/* Filter row */}
        <div className="flex flex-wrap items-center gap-2.5 px-4 py-4 sm:px-5">
          <div className="relative w-full sm:w-64">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
              placeholder="Search campaigns..."
              aria-label="Search campaigns"
              className="h-9 w-full rounded-btn border border-border-default bg-white pl-9 pr-3 text-[13px] text-text-primary placeholder:text-text-tertiary focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <FilterDropdown label="Platform" value={platform} options={PLATFORM_OPTIONS} onChange={resetPage(setPlatform)} />
          <FilterDropdown label="Status" value={status} options={STATUS_OPTIONS} onChange={resetPage(setStatus)} />
          {filtersActive && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-text-secondary hover:text-text-primary"
            >
              <X size={13} aria-hidden="true" /> Clear
            </button>
          )}
          {canEdit && (
            <div className="ml-auto">
              <Button icon={Plus} onClick={() => navigate('/campaigns/new')}>Create Campaign</Button>
            </div>
          )}
        </div>

        {/* Selection action bar */}
        {selectedRows.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 border-t border-primary-100 bg-primary-50 px-4 py-2.5 text-[13px] sm:px-5">
            <span className="font-semibold text-primary-700">{selectedRows.length} selected</span>
            <span className="text-primary-300" aria-hidden="true">·</span>
            <button
              type="button"
              onClick={exportSelected}
              disabled={selectedRows.length === 0}
              className="inline-flex items-center gap-1.5 font-medium text-primary-600 hover:text-primary-700 disabled:opacity-50"
            >
              <Download size={14} aria-hidden="true" /> Export CSV
            </button>
            <button
              type="button"
              onClick={() => setSelected(new Set())}
              className="ml-auto text-xs font-medium text-text-secondary hover:text-text-primary"
            >
              Clear selection
            </button>
          </div>
        )}

        <CampaignsTable
          rows={isError || noData ? [] : pageRows}
          loading={isLoading}
          selected={selected}
          onToggle={toggle}
          onToggleAll={toggleAll}
          expanded={expanded}
          onToggleExpand={toggleExpand}
          empty={emptyBody}
        />

        {/* Footer: freshness + pagination */}
        {!isLoading && !isError && !noData && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-default px-4 py-3 sm:px-5">
            <p className="text-xs text-text-tertiary">
              {filtered.length} {filtered.length === 1 ? 'campaign' : 'campaigns'} · {datePresetLabel(preset)}
              {lastSync && <> · Synced {formatRelative(lastSync)}</>}
              {' · '}Results = messaging conversations, CPL = cost per conversation
            </p>
            {filtered.length > 10 && (
              <Pagination
                page={safePage}
                perPage={perPage}
                total={filtered.length}
                onPage={setPage}
                onPerPage={setPerPage}
                pageSizeOptions={[10, 25, 50]}
              />
            )}
          </div>
        )}
      </div>
    </div>
  )
}
