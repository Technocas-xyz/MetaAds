import { cn } from '../../../lib/utils'
import { initials } from './userUtils'

export function Avatar({ user, size = 'md' }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-bold',
        size === 'lg' ? 'h-12 w-12 text-base' : 'h-10 w-10 text-sm',
        user.role === 'admin' ? 'bg-primary-600 text-white' : 'bg-primary-50 text-primary-700'
      )}
      aria-hidden="true"
    >
      {initials(user.name)}
    </span>
  )
}

export function StatusPill({ active }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium',
        active ? 'bg-success-50 text-success-700' : 'bg-slate-100 text-slate-600'
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', active ? 'bg-success-500' : 'bg-slate-400')} aria-hidden="true" />
      {active ? 'Active' : 'Inactive'}
    </span>
  )
}
