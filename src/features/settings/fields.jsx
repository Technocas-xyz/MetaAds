import { X } from 'lucide-react'
import Card from '../../components/ui/Card'
import { cn } from '../../lib/utils'

// Shared form primitives for the settings sections.

const CONTROL_CLS =
  'w-full rounded-btn border border-border-default bg-white px-3 py-2 text-sm text-text-primary shadow-sm transition-colors focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-text-secondary'

/** The right-hand content card: bold section title, optional subtitle, form body. */
export function SectionCard({ title, subtitle, headerRight, children }) {
  return (
    <Card title={title} subtitle={subtitle} headerRight={headerRight} padding="lg">
      <div className="max-w-2xl">{children}</div>
    </Card>
  )
}

export function FieldRow({ label, helper, htmlFor, children }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-[13px] font-semibold text-text-primary">{label}</label>
      {children}
      {helper && <p className="text-[11px] text-text-tertiary">{helper}</p>}
    </div>
  )
}

export function SelectInput({ className, ...props }) {
  return <select className={cn(CONTROL_CLS, 'pr-8', className)} {...props} />
}

export function NumberInput({ className, ...props }) {
  return <input type="number" className={cn(CONTROL_CLS, className)} {...props} />
}

export function TextInput({ className, ...props }) {
  return <input type="text" className={cn(CONTROL_CLS, className)} {...props} />
}

export function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-1',
        checked ? 'bg-primary-600' : 'bg-slate-200'
      )}
    >
      <span
        className={cn(
          'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-[#fff] shadow transition-transform',
          checked ? 'translate-x-5' : 'translate-x-0'
        )}
      />
    </button>
  )
}

export function ToggleRow({ label, sub, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-text-primary">{label}</p>
        {sub && <p className="text-[11px] text-text-tertiary">{sub}</p>}
      </div>
      <Toggle checked={checked} onChange={onChange} label={label} />
    </div>
  )
}

export function ChipSelect({ value = [], onChange, options }) {
  const add = (opt) => {
    if (!value.includes(opt)) onChange([...value, opt])
  }
  const remove = (opt) => onChange(value.filter((v) => v !== opt))
  const remaining = options.filter((o) => !value.includes(o))

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {value.map((v) => (
          <span
            key={v}
            className="inline-flex items-center gap-1 rounded-full bg-primary-50 px-2.5 py-0.5 text-[11px] font-medium text-primary-700"
          >
            {v}
            <button
              type="button"
              onClick={() => remove(v)}
              aria-label={`Remove ${v}`}
              className="text-primary-400 hover:text-primary-700"
            >
              <X size={10} />
            </button>
          </span>
        ))}
      </div>
      {remaining.length > 0 && (
        <select
          className="w-full rounded-btn border border-border-default bg-white px-3 py-1.5 text-xs text-text-secondary focus:outline-none focus:ring-2 focus:ring-primary-500/30"
          value=""
          onChange={(e) => { if (e.target.value) add(e.target.value) }}
        >
          <option value="">+ Add classification...</option>
          {remaining.map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
      )}
    </div>
  )
}
