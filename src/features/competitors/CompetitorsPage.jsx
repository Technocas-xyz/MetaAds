/* global URL, Blob */
import { useState, useMemo } from 'react'
import { Plus, Upload, Download, X, AlertTriangle } from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import CompetitorKPIs from './components/CompetitorKPIs'
import FilterBar from './components/FilterBar'
import CompetitorsTable from './components/CompetitorsTable'
import AddCompetitorModal from './components/AddCompetitorModal'
import { useCompetitors, useCompetitorsSummary } from '../../hooks/queries/useCompetitors'
import { DEFAULT_WINNING_DAYS } from '../../lib/constants'

const EMPTY_FILTERS = { status: '', priorityTier: '', niche: '', winningDays: DEFAULT_WINNING_DAYS }

function csvCell(v) {
  const s = v == null ? '' : String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function exportCsv(rows) {
  const head = ['Name', 'Website', 'Status', 'Priority', 'Niches', 'Active Ads', 'Total Ads', 'Removed Ads', 'Winning Ads', 'Meta Available', 'Avg Duration (days)', 'Last Activity']
  const lines = rows.map((c) => {
    const s = c.stats ?? {}
    return [
      c.name, c.domain, c.status, c.priority_tier, (c.niches ?? []).join('; '),
      s.existing_ads, s.total_ads, s.removed_ads, s.winning_ads, s.meta_available_ads,
      s.avg_duration, s.last_activity,
    ].map(csvCell).join(',')
  })
  const blob = new Blob([[head.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement('a')
  a.href = url; a.download = 'competitors.csv'; a.click()
  URL.revokeObjectURL(url)
}

export default function CompetitorsPage() {
  const [modalOpen, setModalOpen] = useState(false)
  const [filters,   setFilters]   = useState(EMPTY_FILTERS)
  const [search,    setSearch]    = useState('')
  const [page,      setPage]      = useState(1)
  const [perPage,   setPerPage]   = useState(7)
  const [selectedIds, setSelectedIds] = useState(() => new Set())

  // Build server-side query params from filters
  const queryParams = useMemo(() => {
    const p = {}
    if (filters.status)       p.status = filters.status
    if (filters.priorityTier) p.priority_tier = filters.priorityTier
    if (filters.niche)        p.niche = filters.niche
    p.winning_days = filters.winningDays
    return p
  }, [filters])

  const winningDays = filters.winningDays
  const { data: competitors = [], isLoading, isError, refetch } = useCompetitors(queryParams)
  const { data: summary, isLoading: kpiLoading } = useCompetitorsSummary({ winning_days: winningDays })

  // Name / website search is client-side (the list endpoint returns every match).
  const visible = useMemo(() => {
    const list = Array.isArray(competitors) ? competitors : (competitors?.data ?? [])
    const q = search.trim().toLowerCase()
    if (!q) return list
    return list.filter((c) => `${c.name ?? ''} ${c.domain ?? ''}`.toLowerCase().includes(q))
  }, [competitors, search])

  // Pagination (server returns all matching; paginate client-side for now)
  const total = visible.length
  const paged = visible.slice((page - 1) * perPage, page * perPage)

  const handleFilterChange = (next) => { setFilters(next); setPage(1) }
  const handleSearch       = (v)    => { setSearch(v); setPage(1) }
  const handleClearFilters = ()     => { setFilters(EMPTY_FILTERS); setSearch(''); setPage(1) }
  const handlePerPage      = (n)    => { setPerPage(n); setPage(1) }

  // ── Selection ────────────────────────────────────────────────────────────
  const toggleOne = (id) => setSelectedIds((prev) => {
    const next = new Set(prev)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })
  const togglePage = (ids, select) => setSelectedIds((prev) => {
    const next = new Set(prev)
    ids.forEach((id) => (select ? next.add(id) : next.delete(id)))
    return next
  })
  const clearSelection = () => setSelectedIds(new Set())
  const selectedRows = visible.filter((c) => selectedIds.has(c.id))

  return (
    <>
      <div className="space-y-5">
        {/* Header */}
        <PageHeader
          title="Competitors"
          subtitle="Track and compare your key competitors."
          rightSlot={
            <>
              <Button variant="outline" icon={Upload}>
                Import
              </Button>
              <Button variant="primary" icon={Plus} onClick={() => setModalOpen(true)}>
                Add Competitor
              </Button>
            </>
          }
        />

        {/* Compact summary strip */}
        <CompetitorKPIs
          summary={summary}
          isLoading={kpiLoading}
          winningDays={winningDays}
          competitors={Array.isArray(competitors) ? competitors : []}
        />

        {/* Filters */}
        <FilterBar
          filters={filters}
          onChange={handleFilterChange}
          onClear={handleClearFilters}
          search={search}
          onSearchChange={handleSearch}
        />

        {/* Selection bar */}
        {selectedRows.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 rounded-card border border-primary-200 bg-primary-50 px-4 py-2.5">
            <span className="text-sm font-medium text-primary-700">
              {selectedRows.length} competitor{selectedRows.length !== 1 ? 's' : ''} selected
            </span>
            <Button variant="outline" size="sm" icon={Download} onClick={() => exportCsv(selectedRows)}>
              Export CSV
            </Button>
            <button
              type="button"
              onClick={clearSelection}
              aria-label="Clear selection"
              className="ml-auto rounded-md p-1 text-primary-500 hover:bg-primary-100 hover:text-primary-700"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* Data table */}
        {isError ? (
          <EmptyState
            icon={AlertTriangle}
            title="Couldn't load competitors"
            description="The competitors service didn't respond. Check your connection and try again."
            actionLabel="Retry"
            onAction={() => refetch()}
          />
        ) : (
          <CompetitorsTable
            competitors={paged}
            isLoading={isLoading}
            page={page}
            perPage={perPage}
            total={total}
            winningDays={winningDays}
            onPage={setPage}
            onPerPage={handlePerPage}
            selectedIds={selectedIds}
            onSelectOne={toggleOne}
            onSelectPage={togglePage}
            emptyState={
              <EmptyState
                className="rounded-none border-0"
                title={search || filters.status || filters.priorityTier || filters.niche ? 'No competitors match' : 'No competitors yet'}
                description={search || filters.status || filters.priorityTier || filters.niche
                  ? 'Try adjusting your search or filters.'
                  : 'Add a competitor to start tracking their ads.'}
                actionLabel="Add Competitor"
                actionIcon={Plus}
                onAction={() => setModalOpen(true)}
              />
            }
          />
        )}
      </div>

      <AddCompetitorModal open={modalOpen} onOpenChange={setModalOpen} />
    </>
  )
}
