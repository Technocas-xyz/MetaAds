/* global URLSearchParams, URL, Blob */
import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, SearchX, AlertTriangle } from 'lucide-react'
import toast from 'react-hot-toast'
import PageHeader from '../../components/ui/PageHeader'
import Button from '../../components/ui/Button'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import EmptyState from '../../components/ui/EmptyState'
import Pagination from '../../components/ui/Pagination'
import { useAds, useAdsSummary } from '../../hooks/queries/useAds'
import { useAnalyzeAd, useBulkAnalyze } from '../../hooks/queries/useAI'
import { useDebounce } from '../../hooks/useDebounce'
import { useCompetitors } from '../../hooks/queries/useCompetitors'
import { USE_MOCKS } from '../../api/transport'
import AdsKPIs from './components/AdsKPIs'
import AdsFilterBar from './components/AdsFilterBar'
import BulkActionBar from './components/BulkActionBar'
import AdsTable from './components/AdsTable'
import AdPreviewModal from './components/AdPreviewModal'
import AdCard, { AdCardSkeleton } from './components/AdCard'
import { parsePlatforms, analysisStatusOf } from './components/adMeta'

const PER_PAGE = { grid: 12, table: 10 }
const PAGE_SIZES = { grid: [12, 24, 48], table: [10, 25, 50] }

const FILTER_KEYS = [
  'competitor', 'hook_type', 'angle', 'offer', 'confidence', 'format',
  'analysis_status', 'platform', 'status', 'dateRange', 'search',
]

// ── URL param ↔ filter object ──────────────────────────────────────────────────
function paramsToFilters(sp) {
  return Object.fromEntries(FILTER_KEYS.map((k) => [k, sp.get(k) ?? '']))
}

// ── Client-side filter (mock mode only — the real API filters server-side) ────
function applyFilters(ads, filters) {
  const q = filters.search.toLowerCase()
  return ads.filter((ad) => {
    if (q) {
      const hay = [ad.headline, ad.primary_text, ad.competitor?.name].filter(Boolean).join(' ').toLowerCase()
      if (!hay.includes(q)) return false
    }
    if (filters.competitor && ad.competitor?.name !== filters.competitor) return false
    if (filters.hook_type  && ad.hook_type  !== filters.hook_type)  return false
    if (filters.angle      && ad.angle      !== filters.angle)      return false
    if (filters.offer      && ad.offer_type !== filters.offer)      return false
    if (filters.status     && ad.status     !== filters.status)     return false
    if (filters.platform   && !parsePlatforms(ad.platform).includes(filters.platform)) return false
    if (filters.format === 'video' && !ad.is_video) return false
    if (filters.format === 'image' &&  ad.is_video) return false
    const analysis = analysisStatusOf(ad)
    if (filters.analysis_status && analysis !== filters.analysis_status) return false
    if (filters.confidence) {
      // Only analyzed ads have a confidence level; unanalyzed never count as Low.
      if (analysis !== 'analyzed') return false
      const level = ad.confidence_score >= 70 ? 'High' : ad.confidence_score >= 40 ? 'Medium' : 'Low'
      if (level !== filters.confidence) return false
    }
    return true
  })
}

export default function AdsLibraryPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const spKey = searchParams.toString()

  // ── View (grid default) — lives in URL ─────────────────────────────────────
  const view = searchParams.get('view') === 'table' ? 'table' : 'grid'
  const setView = useCallback((v) => {
    setSearchParams((prev) => {
      const n = new URLSearchParams(prev)
      if (v === 'table') n.set('view', 'table')
      else n.delete('view')
      n.delete('page')
      n.delete('per_page')
      return n
    }, { replace: true })
  }, [setSearchParams])

  // ── Filter state — lives in URL ────────────────────────────────────────────
  const filters = useMemo(() => paramsToFilters(new URLSearchParams(spKey)), [spKey])
  const [localSearch, setLocalSearch] = useState(filters.search)
  const debouncedSearch = useDebounce(localSearch, 300)

  // Push debounced search into URL (skip when unchanged so a reload keeps ?page=)
  useEffect(() => {
    if ((searchParams.get('search') ?? '') === debouncedSearch) return
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      if (debouncedSearch) next.set('search', debouncedSearch)
      else next.delete('search')
      next.delete('page')
      return next
    }, { replace: true })
  }, [debouncedSearch]) // eslint-disable-line react-hooks/exhaustive-deps

  const setFilter = useCallback((key, value) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      if (value) next.set(key, value)
      else next.delete(key)
      next.delete('page')
      return next
    }, { replace: true })
  }, [setSearchParams])

  const resetKeys = useCallback((keys) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      keys.forEach((k) => next.delete(k))
      next.delete('page')
      return next
    }, { replace: true })
  }, [setSearchParams])

  const clearFilters = useCallback(() => {
    setLocalSearch('')
    setSearchParams((prev) => {
      const next = new URLSearchParams()
      // preserve only non-filter params (view, per_page)
      for (const [k, v] of prev) {
        if (![...FILTER_KEYS, 'page'].includes(k)) next.set(k, v)
      }
      return next
    }, { replace: true })
  }, [setSearchParams])

  // ── Pagination state — URL ─────────────────────────────────────────────────
  const page    = Math.max(1, Number(searchParams.get('page') ?? 1) || 1)
  const perPage = Number(searchParams.get('per_page') ?? PER_PAGE[view]) || PER_PAGE[view]

  const setPage = useCallback((p) => {
    setSearchParams((prev) => { const n = new URLSearchParams(prev); n.set('page', p); return n }, { replace: true })
  }, [setSearchParams])

  const setPerPage = useCallback((pp) => {
    setSearchParams((prev) => { const n = new URLSearchParams(prev); n.set('per_page', pp); n.set('page', 1); return n }, { replace: true })
  }, [setSearchParams])

  // Shared <Pagination> calls onPerPage(n) then onPage(1) in the same tick. With
  // URL-backed state the second write would clobber per_page (react-router v6
  // updaters see the render-time params), so swallow that trailing onPage.
  const skipNextPageRef = useRef(false)
  const handleGridPerPage = useCallback((n) => { skipNextPageRef.current = true; setPerPage(n) }, [setPerPage])
  const handleGridPage = useCallback((p) => {
    if (skipNextPageRef.current) { skipNextPageRef.current = false; return }
    setPage(p)
  }, [setPage])

  // ── Data fetching ──────────────────────────────────────────────────────────
  const queryParams = useMemo(() => {
    const p = { page, per_page: perPage }
    for (const [k, v] of Object.entries(filters)) {
      if (v && k !== 'dateRange') p[k] = v
    }
    return p
  }, [filters, page, perPage])

  const { data: adsData, isLoading: adsLoading, isError: adsError, refetch } = useAds(queryParams)
  const { data: summary, isLoading: summaryLoading } = useAdsSummary()
  const { data: competitorsData } = useCompetitors()

  const analyzeAd   = useAnalyzeAd()
  const bulkAnalyze = useBulkAnalyze()

  // Real API paginates/filters server-side; mock fixtures return everything,
  // so filter + slice locally to keep the preview faithful.
  const { paged, total } = useMemo(() => {
    const rows = adsData?.data ?? []
    if (!USE_MOCKS) return { paged: rows, total: adsData?.meta?.total ?? rows.length }
    const filtered = applyFilters(rows, filters)
    return { paged: filtered.slice((page - 1) * perPage, page * perPage), total: filtered.length }
  }, [adsData, filters, page, perPage])

  // ── Row selection ──────────────────────────────────────────────────────────
  const [selectedIds, setSelectedIds] = useState(new Set())

  const selectOne = useCallback((id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const selectAll = useCallback((ids) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      ids.forEach((id) => next.add(id))
      return next
    })
  }, [])

  const clearSelection = useCallback(() => setSelectedIds(new Set()), [])

  // Clear selection when the page / page size / view changes
  const [selectionScope, setSelectionScope] = useState(`${page}|${perPage}|${view}`)
  if (selectionScope !== `${page}|${perPage}|${view}`) {
    setSelectionScope(`${page}|${perPage}|${view}`)
    setSelectedIds(new Set())
  }

  // ── Preview modal ──────────────────────────────────────────────────────────
  const [previewAd, setPreviewAd] = useState(null)

  // ── Bulk delete confirm ────────────────────────────────────────────────────
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false)

  const handleBulkDelete = () => {
    toast.success(`${selectedIds.size} ad${selectedIds.size !== 1 ? 's' : ''} deleted`)
    clearSelection()
    setBulkDeleteOpen(false)
  }

  // ── Bulk actions ───────────────────────────────────────────────────────────
  const handleBulkAnalyze = () => {
    const count = selectedIds.size
    bulkAnalyze.mutate([...selectedIds], {
      onSuccess: () => toast.success(`Analyzed ${count} ad${count !== 1 ? 's' : ''}`),
      onError:   () => toast.error('Analysis failed — try again'),
    })
    clearSelection()
  }

  const handleBulkExport = () => {
    const selected = paged.filter((a) => selectedIds.has(a.id))
    const json = JSON.stringify(selected, null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href = url; a.download = 'ads-export.json'; a.click()
    URL.revokeObjectURL(url)
  }

  const competitors = Array.isArray(competitorsData) ? competitorsData : (competitorsData?.data ?? [])
  const isEmpty = !adsLoading && !adsError && paged.length === 0

  return (
    <div className="space-y-5">
      <PageHeader
        title="Competitor Ads"
        subtitle="Discover and analyze your competitors' active ads."
        rightSlot={
          <Button variant="primary" icon={Plus} to="/ads/new">
            Add New Ad
          </Button>
        }
      />

      {/* KPIs — table view only (the mockup's grid view has none) */}
      {view === 'table' && (
        <AdsKPIs
          summary={summary}
          isLoading={summaryLoading}
          activeStatus={filters.analysis_status}
          onStatusClick={(status) =>
            setFilter('analysis_status', filters.analysis_status === status ? '' : status)
          }
        />
      )}

      {/* Filter row */}
      <AdsFilterBar
        searchInput={localSearch}
        onSearchChange={setLocalSearch}
        filters={filters}
        onFilterChange={setFilter}
        onResetKeys={resetKeys}
        onClearAll={clearFilters}
        competitors={competitors}
        view={view}
        onViewChange={setView}
      />

      {/* Bulk action bar */}
      <BulkActionBar
        count={selectedIds.size}
        onAnalyze={handleBulkAnalyze}
        onReview={() => {}}
        onExport={handleBulkExport}
        onDelete={() => setBulkDeleteOpen(true)}
        onClear={clearSelection}
      />

      {adsError ? (
        <EmptyState
          icon={AlertTriangle}
          title="Couldn't load competitor ads"
          description="The ads service didn't respond. Check your connection and try again."
          actionLabel="Retry"
          onAction={() => refetch()}
        />
      ) : view === 'table' ? (
        <AdsTable
          ads={paged}
          isLoading={adsLoading}
          selectedIds={selectedIds}
          onSelectOne={selectOne}
          onSelectAll={selectAll}
          onClearAll={clearSelection}
          page={page}
          perPage={perPage}
          total={total}
          onPage={setPage}
          onPerPage={setPerPage}
          onPreview={setPreviewAd}
        />
      ) : adsLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => <AdCardSkeleton key={i} />)}
        </div>
      ) : isEmpty ? (
        <EmptyState
          icon={SearchX}
          title="No ads found"
          description="Try a different keyword, or clear some filters."
          actionLabel="Clear filters"
          onAction={clearFilters}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {paged.map((ad) => (
              <AdCard
                key={ad.id}
                ad={ad}
                selected={selectedIds.has(ad.id)}
                onSelect={selectOne}
                onPreview={setPreviewAd}
              />
            ))}
          </div>
          <Pagination
            page={page}
            perPage={perPage}
            total={total}
            onPage={handleGridPage}
            onPerPage={handleGridPerPage}
            pageSizeOptions={PAGE_SIZES.grid}
            className="rounded-card border border-border-default bg-white px-4 py-2.5 shadow-card"
          />
        </>
      )}

      {/* Preview modal */}
      <AdPreviewModal
        ad={previewAd}
        open={!!previewAd}
        onClose={() => setPreviewAd(null)}
        onAnalyze={(id) => analyzeAd.mutate(id, {
          onSuccess: () => toast.success('AI analysis complete'),
          onError:   () => toast.error('Analysis failed — try again'),
        })}
        onReview={() => {}}
      />

      {/* Bulk delete confirm */}
      <ConfirmDialog
        open={bulkDeleteOpen}
        onOpenChange={setBulkDeleteOpen}
        title={`Delete ${selectedIds.size} ad${selectedIds.size !== 1 ? 's' : ''}?`}
        description="The selected ads will be permanently removed from your library. This action cannot be undone."
        confirmText="Delete"
        variant="danger"
        onConfirm={handleBulkDelete}
      />
    </div>
  )
}
