import { Search, X, ChevronDown } from 'lucide-react'
import { cn } from '../../../lib/utils'
import { NICHES, WINNING_DAY_OPTIONS, DEFAULT_WINNING_DAYS } from '../../../lib/constants'

/** Pill select with an inline gray prefix ("Status: All"), matching the Competitor Ads filter row. */
function PrefixSelect({ prefix, value, onChange, children }) {
  return (
    <label
      className={cn(
        'relative inline-flex h-9 items-center rounded-btn border border-border-default bg-white pl-3 shadow-sm',
        'text-sm transition-colors hover:bg-slate-50 focus-within:ring-2 focus-within:ring-primary-500'
      )}
    >
      <span className="whitespace-nowrap text-text-secondary">{prefix}:</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={prefix}
        className="h-full cursor-pointer appearance-none bg-transparent pl-1 pr-8 font-medium text-text-primary focus:outline-none"
      >
        {children}
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute right-2.5 text-text-tertiary" aria-hidden="true" />
    </label>
  )
}

export default function FilterBar({ filters, onChange, onClear, search = '', onSearchChange }) {
  const set = (key) => (val) => onChange({ ...filters, [key]: val })
  const hasActive = !!search || Object.entries(filters).some(
    ([k, v]) => v !== '' && v !== null && v !== undefined && !(k === 'winningDays' && v === DEFAULT_WINNING_DAYS)
  )

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {onSearchChange && (
        <div className="relative w-full sm:w-64">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search competitor or website..."
            aria-label="Search competitors"
            className="h-9 w-full rounded-btn border border-border-default bg-white pl-9 pr-8 text-sm text-text-primary shadow-sm placeholder:text-text-tertiary focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          {search && (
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
      )}

      <PrefixSelect prefix="Status" value={filters.status ?? ''} onChange={set('status')}>
        <option value="">All</option>
        <option value="Active">Active</option>
        <option value="Paused">Paused</option>
        <option value="Inactive">Inactive</option>
      </PrefixSelect>

      <PrefixSelect prefix="Priority" value={filters.priorityTier ?? ''} onChange={set('priorityTier')}>
        <option value="">All</option>
        <option value="High">High</option>
        <option value="Medium">Medium</option>
        <option value="Low">Low</option>
      </PrefixSelect>

      <PrefixSelect prefix="Niche" value={filters.niche ?? ''} onChange={set('niche')}>
        <option value="">All</option>
        {NICHES.map((n) => (
          <option key={n.value} value={n.value}>{n.label}</option>
        ))}
      </PrefixSelect>

      {/* Winning threshold — recalculates Winning Ads count and % */}
      <PrefixSelect
        prefix="Winning"
        value={filters.winningDays ?? DEFAULT_WINNING_DAYS}
        onChange={(v) => set('winningDays')(Number(v))}
      >
        {WINNING_DAY_OPTIONS.map((d) => (
          <option key={d} value={d}>Active {d}+ days</option>
        ))}
      </PrefixSelect>

      {hasActive && (
        <button
          type="button"
          onClick={onClear}
          className="px-1 text-xs font-medium text-primary-600 hover:underline focus-visible:outline-none"
        >
          Clear all
        </button>
      )}
    </div>
  )
}
