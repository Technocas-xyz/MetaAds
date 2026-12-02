import * as Popover from '@radix-ui/react-popover'
import { Search, SlidersHorizontal, X, ChevronDown, LayoutGrid, List } from 'lucide-react'
import { HOOK_TYPES, ANGLES, OFFER_TYPES } from '../../../lib/constants'
import { cn } from '../../../lib/utils'
import { AD_STATUS_OPTIONS } from './adMeta'

const CONFIDENCE = ['High', 'Medium', 'Low']
const ANALYSIS_STATUS = [
  { value: 'analyzed', label: 'Analyzed' },
  { value: 'pending',  label: 'Pending'  },
  { value: 'failed',   label: 'Failed'   },
]
const PLATFORM_OPTIONS = ['Facebook', 'Instagram', 'Messenger', 'Audience Network']
const TYPE_OPTIONS = [
  { value: 'image', label: 'Image' },
  { value: 'video', label: 'Video' },
]

// Keys that live behind the "More filters" popover.
const MORE_KEYS = ['competitor', 'hook_type', 'angle', 'offer', 'confidence', 'analysis_status']

/** Pill-style select with an inline gray prefix ("Platform: All"). */
function PrefixSelect({ prefix, value, onChange, allLabel = 'All', options, className, ariaLabel }) {
  return (
    <label
      className={cn(
        'relative inline-flex h-10 items-center rounded-btn border border-border-default bg-white pl-3 shadow-sm',
        'text-sm transition-colors hover:bg-slate-50 focus-within:ring-2 focus-within:ring-primary-500',
        className
      )}
    >
      {prefix && <span className="whitespace-nowrap text-text-secondary">{prefix}:</span>}
      <select
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        aria-label={ariaLabel ?? prefix}
        className="h-full cursor-pointer appearance-none bg-transparent pl-1 pr-8 font-medium text-text-primary focus:outline-none"
      >
        <option value="">{allLabel}</option>
        {options.map((o) =>
          typeof o === 'string'
            ? <option key={o} value={o}>{o}</option>
            : <option key={o.value} value={o.value}>{o.label}</option>
        )}
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute right-2.5 text-text-tertiary" aria-hidden="true" />
    </label>
  )
}

function FieldSelect({ label, value, onChange, children, placeholder }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-text-secondary">{label}</span>
      <span className="relative block">
        <select
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            'h-9 w-full cursor-pointer appearance-none rounded-btn border border-border-default bg-white pl-3 pr-8 text-sm',
            'focus:outline-none focus:ring-2 focus:ring-primary-500',
            value ? 'text-text-primary' : 'text-text-tertiary'
          )}
        >
          <option value="">{placeholder}</option>
          {children}
        </select>
        <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-text-tertiary" aria-hidden="true" />
      </span>
    </label>
  )
}

function ViewToggle({ view, onViewChange }) {
  const btn = (value, Icon, label) => (
    <button
      type="button"
      onClick={() => onViewChange(value)}
      aria-label={label}
      aria-pressed={view === value}
      title={label}
      className={cn(
        'flex h-8 w-8 items-center justify-center rounded-lg transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
        view === value ? 'bg-primary-600 text-white shadow-sm' : 'text-text-secondary hover:bg-slate-50 hover:text-text-primary'
      )}
    >
      <Icon size={16} />
    </button>
  )
  return (
    <div className="flex items-center gap-0.5 rounded-btn border border-border-default bg-white p-0.5 shadow-sm">
      {btn('grid', LayoutGrid, 'Grid view')}
      {btn('table', List, 'Table view')}
    </div>
  )
}

export default function AdsFilterBar({
  searchInput,
  onSearchChange,
  filters,
  onFilterChange,
  onClearAll,
  onResetKeys,
  competitors = [],
  view = 'grid',
  onViewChange,
}) {
  const moreCount  = MORE_KEYS.filter((k) => !!filters[k]).length
  const hasFilters = moreCount > 0 || !!filters.platform || !!filters.format || !!filters.status || !!searchInput

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {/* Search */}
      <div className="relative w-full sm:w-72 lg:w-80">
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary" />
        <input
          type="text"
          value={searchInput}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search ads, brand or keyword..."
          aria-label="Search ads"
          className={cn(
            'h-10 w-full rounded-btn border border-border-default bg-white pl-9 pr-8 text-sm shadow-sm',
            'text-text-primary placeholder:text-text-tertiary',
            'focus:outline-none focus:ring-2 focus:ring-primary-500'
          )}
        />
        {searchInput && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-text-tertiary hover:text-text-primary"
          >
            <X size={13} />
          </button>
        )}
      </div>

      <PrefixSelect
        prefix="Platform"
        value={filters.platform}
        onChange={(v) => onFilterChange('platform', v)}
        options={PLATFORM_OPTIONS}
      />

      <PrefixSelect
        prefix="Type"
        value={filters.format}
        onChange={(v) => onFilterChange('format', v)}
        options={TYPE_OPTIONS}
      />

      {/* More filters: competitor, hook, angle, offer, confidence, analysis */}
      <Popover.Root>
        <Popover.Trigger asChild>
          <button
            type="button"
            className={cn(
              'inline-flex h-10 items-center gap-2 rounded-btn border bg-white px-3 text-sm font-medium shadow-sm transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
              moreCount > 0
                ? 'border-primary-300 text-primary-700 hover:bg-primary-50'
                : 'border-border-default text-text-primary hover:bg-slate-50'
            )}
          >
            <SlidersHorizontal size={15} />
            More filters
            {moreCount > 0 && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-primary-600 px-1.5 text-[11px] font-semibold text-white">
                {moreCount}
              </span>
            )}
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={6}
            className="z-50 w-[min(92vw,30rem)] rounded-card border border-border-default bg-white p-4 shadow-lg"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FieldSelect label="Competitor" value={filters.competitor} onChange={(v) => onFilterChange('competitor', v)} placeholder="All competitors">
                {competitors.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
              </FieldSelect>
              <FieldSelect label="Hook type" value={filters.hook_type} onChange={(v) => onFilterChange('hook_type', v)} placeholder="Any hook">
                {HOOK_TYPES.map((h) => <option key={h} value={h}>{h}</option>)}
              </FieldSelect>
              <FieldSelect label="Angle" value={filters.angle} onChange={(v) => onFilterChange('angle', v)} placeholder="Any angle">
                {ANGLES.map((a) => <option key={a} value={a}>{a}</option>)}
              </FieldSelect>
              <FieldSelect label="Offer type" value={filters.offer} onChange={(v) => onFilterChange('offer', v)} placeholder="Any offer">
                {OFFER_TYPES.map((o) => <option key={o} value={o}>{o}</option>)}
              </FieldSelect>
              <FieldSelect label="AI confidence" value={filters.confidence} onChange={(v) => onFilterChange('confidence', v)} placeholder="Any confidence">
                {CONFIDENCE.map((c) => <option key={c} value={c}>{c}</option>)}
              </FieldSelect>
              <FieldSelect label="Analysis" value={filters.analysis_status} onChange={(v) => onFilterChange('analysis_status', v)} placeholder="Any status">
                {ANALYSIS_STATUS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
              </FieldSelect>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => onResetKeys?.(MORE_KEYS)}
                disabled={moreCount === 0}
                className="text-xs font-medium text-text-secondary hover:text-text-primary disabled:opacity-40"
              >
                Reset these
              </button>
              <Popover.Close className="rounded-btn bg-primary-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-700">
                Done
              </Popover.Close>
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>

      {hasFilters && (
        <button
          type="button"
          onClick={onClearAll}
          className="px-1 text-xs font-medium text-primary-600 hover:underline focus-visible:outline-none"
        >
          Clear all
        </button>
      )}

      {/* Right side */}
      <div className="ml-auto flex items-center gap-2.5">
        {onViewChange && <ViewToggle view={view} onViewChange={onViewChange} />}
        <PrefixSelect
          value={filters.status}
          onChange={(v) => onFilterChange('status', v)}
          allLabel={AD_STATUS_OPTIONS[0].label}
          options={AD_STATUS_OPTIONS.slice(1)}
          ariaLabel="Ad status"
          className="pl-2"
        />
      </div>
    </div>
  )
}
