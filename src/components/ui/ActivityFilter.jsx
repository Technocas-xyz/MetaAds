import { cn } from '../../lib/utils'

/**
 * Three-way toggle for Active / Removed / Both filter.
 * Consistent across all ad-list pages.
 */
const OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'removed', label: 'Removed' },
  { value: 'both', label: 'Both' },
]

export default function ActivityFilter({ value = 'active', onChange }) {
  return (
    <div className="inline-flex items-center rounded-btn border border-border-default bg-white shadow-sm">
      {OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={cn(
            'px-3 py-1.5 text-xs font-medium transition-colors first:rounded-l-btn last:rounded-r-btn',
            value === opt.value
              ? 'bg-primary-50 text-primary-700 ring-1 ring-inset ring-primary-200'
              : 'text-text-secondary hover:bg-gray-50 hover:text-text-primary',
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}
