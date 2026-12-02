import { forwardRef, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { cn } from '../../../lib/utils'
import { isEmail } from '../utils'

/**
 * Email chips plus a fixed-size "+ Add Email" field (Enter, comma or leaving
 * the field adds). The field never changes size, so clicking a button below
 * right after typing doesn't shift the page under the cursor.
 */
const RecipientsInput = forwardRef(function RecipientsInput({ value, onChange, disabled, invalid }, ref) {
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')

  const commit = () => {
    const parts = draft.split(/[\s,;]+/).map((p) => p.trim().toLowerCase()).filter(Boolean)
    if (!parts.length) { setError(''); return }
    const bad = parts.find((p) => !isEmail(p))
    if (bad) { setError(`"${bad}" isn't a valid email`); return }
    onChange([...value, ...parts.filter((p) => !value.includes(p))])
    setDraft('')
    setError('')
  }

  return (
    <div>
      <div
        className={cn(
          'flex min-h-[44px] flex-wrap items-center gap-2 rounded-xl border bg-white px-2 py-1.5',
          invalid || error ? 'border-danger-500' : 'border-border-default'
        )}
      >
        {value.map((email) => (
          <span key={email} className="inline-flex items-center gap-1 rounded-lg bg-primary-50 px-2 py-1 text-[12.5px] font-medium text-text-primary">
            {email}
            {!disabled && (
              <button
                type="button"
                onClick={() => onChange(value.filter((e) => e !== email))}
                aria-label={`Remove ${email}`}
                className="rounded text-text-secondary hover:text-danger-600"
              >
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </span>
        ))}
        {!disabled && (
          <label className="relative inline-flex w-[124px] items-center">
            <Plus size={14} className="pointer-events-none absolute left-2.5 text-text-primary" aria-hidden="true" />
            <input
              ref={ref}
              type="email"
              value={draft}
              onChange={(e) => { setDraft(e.target.value); setError('') }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); commit() }
                if (e.key === 'Escape') { setDraft(''); setError('') }
                if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1))
              }}
              onBlur={commit}
              placeholder="Add Email"
              aria-label="Add recipient email"
              className="h-8 w-full rounded-lg border border-border-default bg-white pl-7 pr-2 text-[13px] font-medium text-text-primary outline-none placeholder:text-text-primary focus:border-primary-500 focus:placeholder:text-text-tertiary"
            />
          </label>
        )}
      </div>
      {error && <p className="mt-1 text-xs text-danger-600" role="alert">{error}</p>}
    </div>
  )
})

export default RecipientsInput
