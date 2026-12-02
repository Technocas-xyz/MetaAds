import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '../../../lib/utils'

/**
 * Compact "Label: Value" filter pill (mockup's "Platform: All" / "Status: All").
 * options: Array<{ value, label }>
 */
export default function FilterDropdown({ label, value, options, onChange, className }) {
  const current = options.find((o) => o.value === value) ?? options[0]
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        className={cn(
          'flex h-9 items-center gap-1.5 rounded-btn border border-border-default bg-white px-3',
          'text-[13px] text-text-secondary outline-none transition-colors',
          'hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-primary-500',
          className
        )}
        aria-label={`${label}: ${current?.label}`}
      >
        <span>{label}:</span>
        <span className="font-medium text-text-primary">{current?.label}</span>
        <ChevronDown size={14} className="ml-1 text-text-tertiary" aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          sideOffset={6}
          align="start"
          className="z-50 min-w-[180px] overflow-hidden rounded-xl border border-border-default bg-white p-1 shadow-card-hover"
        >
          {options.map((o) => (
            <DropdownMenu.Item
              key={o.value}
              onSelect={() => onChange(o.value)}
              className={cn(
                'flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-[13px] text-text-primary outline-none',
                'hover:bg-bg-app focus:bg-bg-app',
                o.value === value && 'font-semibold text-primary-600'
              )}
            >
              <span className="flex-1">{o.label}</span>
              {o.value === value && <Check size={14} aria-hidden="true" />}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
