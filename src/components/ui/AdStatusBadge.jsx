import { cn } from '../../lib/utils'

/**
 * Small inline badge showing ad activity status.
 * Use next to ad name in tables/lists.
 */
export default function AdStatusBadge({ ad }) {
  if (ad.removed_at || ad.status === 'removed') {
    return (
      <span className="inline-flex items-center rounded-full bg-gray-100 px-1.5 py-0.5 text-[9px] font-semibold text-gray-600 ring-1 ring-gray-200">
        Inactive
      </span>
    )
  }
  if (ad.status === 'paused') {
    return (
      <span className="inline-flex items-center rounded-full bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold text-amber-700 ring-1 ring-amber-200">
        Paused
      </span>
    )
  }
  return null
}
