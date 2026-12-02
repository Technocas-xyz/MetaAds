import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import {
  ChevronDown, ChevronUp, Check, UsersRound,
  LayoutDashboard, Megaphone, Layers, Users2, BarChart3, FileText, Sparkles, BookOpen, Inbox, Settings,
} from 'lucide-react'
import { cn } from '../../../lib/utils'
import { ALL_PERMISSIONS, MODULES, ROLES, normalizePermissions } from '../../../lib/access'
import { ROLE_STYLE } from './userUtils'

// Shared by the Create User and Edit User Access side panels.

const MODULE_ICONS = {
  dashboard: LayoutDashboard, my_ads: Megaphone, competitor_ads: Layers, competitors: Users2,
  analytics: BarChart3, reports: FileText, ai: Sparkles, libraries: BookOpen,
  review_queue: Inbox, settings: Settings,
}

/** Right-hand slide-in panel. */
export function SidePanel({ open, onClose, children }) {
  return (
    <Dialog.Root open={open} onOpenChange={(v) => { if (!v) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-900/5" />
        <Dialog.Content
          className={cn(
            // Sits under the top bar on larger screens, like the mockup.
            'fixed bottom-0 right-0 top-0 z-50 flex w-full max-w-[460px] flex-col border-l border-border-default bg-white shadow-2xl outline-none',
            'sm:top-16 sm:rounded-tl-2xl',
            'data-[state=open]:animate-in data-[state=open]:slide-in-from-right'
          )}
        >
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Box({ checked, disabled, onChange, label, size = 'md' }) {
  return (
    <input
      type="checkbox"
      checked={checked}
      disabled={disabled}
      onChange={onChange}
      aria-label={label}
      className={cn(
        'cursor-pointer rounded border-gray-300 accent-primary-600 disabled:cursor-not-allowed',
        size === 'sm' ? 'h-4 w-4' : 'h-[18px] w-[18px]'
      )}
    />
  )
}

export function RoleSelect({ value, onChange, disabled, id }) {
  const current = ROLES.find((r) => r.value === value) ?? ROLES[ROLES.length - 1]
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        id={id}
        disabled={disabled}
        className="flex h-11 w-full items-center gap-2.5 rounded-xl border border-border-default bg-white px-3 text-left text-sm font-semibold text-text-primary outline-none transition-colors hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-60"
        aria-label={`Role: ${current.label}`}
        title={disabled ? "You can't change your own administrator role" : undefined}
      >
        <span className={cn('flex h-7 w-7 items-center justify-center rounded-lg', ROLE_STYLE[current.value])}>
          <UsersRound size={15} aria-hidden="true" />
        </span>
        <span className="flex-1">{current.label}</span>
        <ChevronDown size={16} className="text-text-secondary" aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={6}
          className="z-[60] w-[var(--radix-dropdown-menu-trigger-width)] rounded-xl border border-border-default bg-white p-1 shadow-card-hover"
        >
          {ROLES.map((r) => (
            <DropdownMenu.Item
              key={r.value}
              onSelect={() => onChange(r.value)}
              className="flex cursor-pointer items-start gap-2.5 rounded-lg px-3 py-2 outline-none hover:bg-bg-app focus:bg-bg-app"
            >
              <span className="min-w-0 flex-1">
                <span className={cn('block text-[13px] font-semibold', r.value === value ? 'text-primary-600' : 'text-text-primary')}>{r.label}</span>
                <span className="block text-xs text-text-secondary">{r.description}</span>
              </span>
              {r.value === value && <Check size={15} className="mt-0.5 text-primary-600" aria-hidden="true" />}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

/**
 * "Feature Access" block: module checkboxes with expandable per-action
 * checkboxes, plus Select All / Clear All. Admins always have everything.
 */
export function FeatureAccess({ perms, setPerms, isAdmin, subtitle, initialOpen = [] }) {
  const [open, setOpen] = useState(() => new Set(initialOpen))
  const granted = isAdmin ? ALL_PERMISSIONS : perms
  const allOn = granted.length === ALL_PERMISSIONS.length

  const toggleModule = (m) => {
    const keys = m.actions.map((a) => `${m.key}.${a.key}`)
    const any = keys.some((k) => perms.includes(k))
    setPerms((prev) => normalizePermissions(any ? prev.filter((p) => !keys.includes(p)) : [...prev, ...keys]))
  }

  const toggleAction = (m, a) => {
    const key = `${m.key}.${a.key}`
    setPerms((prev) => {
      if (!prev.includes(key)) return normalizePermissions([...prev, key])
      // Turning off "view" turns off the whole module.
      return a.key === 'view' ? prev.filter((p) => !p.startsWith(`${m.key}.`)) : prev.filter((p) => p !== key)
    })
  }

  const toggleOpen = (key) => setOpen((prev) => {
    const next = new Set(prev)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    return next
  })

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-base font-bold text-text-primary">Feature Access</p>
          <p className="mt-0.5 text-xs text-text-secondary">{subtitle}</p>
        </div>
        {!isAdmin && (
          <button
            type="button"
            onClick={() => setPerms(allOn ? [] : ALL_PERMISSIONS)}
            className="shrink-0 text-[13px] font-semibold text-primary-600 hover:text-primary-700"
          >
            {allOn ? 'Clear All' : 'Select All'}
          </button>
        )}
      </div>
      {isAdmin && (
        <p className="mt-2 rounded-lg bg-primary-50 px-3 py-2 text-xs text-primary-700">
          Administrators always have access to every feature, including Users &amp; Access.
        </p>
      )}

      <ul className="mt-3 divide-y divide-border-default overflow-hidden rounded-xl border border-border-default">
        {MODULES.map((m) => {
          const Icon = MODULE_ICONS[m.key]
          const on = m.actions.some((a) => granted.includes(`${m.key}.${a.key}`))
          const expanded = open.has(m.key)
          return (
            <li key={m.key}>
              <div className="flex items-center gap-3 px-3.5 py-2.5">
                <Icon size={17} className="shrink-0 text-text-primary" aria-hidden="true" />
                <span className="flex-1 text-[13px] font-semibold text-text-primary">{m.label}</span>
                <Box checked={on} disabled={isAdmin} onChange={() => toggleModule(m)} label={`${m.label} access`} />
                <button
                  type="button"
                  onClick={() => toggleOpen(m.key)}
                  aria-expanded={expanded}
                  aria-label={`${expanded ? 'Hide' : 'Show'} ${m.label} actions`}
                  className="rounded p-0.5 text-text-secondary hover:bg-slate-100"
                >
                  {expanded ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
                </button>
              </div>
              {expanded && (
                <ul className="space-y-2 pb-3 pl-11 pr-3.5">
                  {m.actions.map((a) => (
                    <li key={a.key}>
                      <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-text-primary">
                        <Box
                          size="sm"
                          checked={granted.includes(`${m.key}.${a.key}`)}
                          disabled={isAdmin}
                          onChange={() => toggleAction(m, a)}
                          label={a.label}
                        />
                        {a.label}
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
