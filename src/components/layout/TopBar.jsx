import { useRef, useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import {
  Menu,
  Search,
  ChevronDown,
  User,
  Settings,
  LogOut,
  HelpCircle,
  Bell,
  Calendar,
  CalendarRange,
  Check,
  Infinity as InfinityIcon,
  RefreshCw,
  Link2,
  Moon,
  Sun,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import useUIStore from '../../store/useUIStore'
import { useResolvedTheme } from '../../hooks/useTheme'
import useAuthStore from '../../store/useAuthStore'
import client from '../../api/client'
import * as Popover from '@radix-ui/react-popover'
import {
  DATE_PRESETS, customPreset, datePresetLabel, parseCustomPreset, toISODate,
} from '../../lib/datePresets'
import { useAlerts } from '../../hooks/queries/useAlerts'
import { metaConnection, useFbStatus, useFbSyncStatus, useTriggerFbSync } from '../../hooks/queries/useOwnAds'
import { formatRelative } from '../../lib/formatters'

const MENU_CLS = cn(
  'z-50 overflow-hidden rounded-xl border border-border-default bg-bg-card p-1 shadow-card-hover',
  'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
  'data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95'
)

// ── Global date range (drives every Meta-performance view) ───────────────────
const DATE_INPUT_CLS = cn(
  'h-9 w-full rounded-lg border border-border-default bg-white px-2.5 text-[13px] text-text-primary',
  'focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500'
)

function GlobalDateRange() {
  const datePreset = useUIStore((s) => s.datePreset)
  const setDatePreset = useUIStore((s) => s.setDatePreset)
  const current = parseCustomPreset(datePreset)
  const [open, setOpen] = useState(false)
  const [showCustom, setShowCustom] = useState(false)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const today = toISODate(new Date())

  const onOpenChange = (next) => {
    setOpen(next)
    if (next) {
      // Reopen on the custom form when a custom range is active.
      setShowCustom(!!current)
      const monthAgo = new Date()
      monthAgo.setDate(monthAgo.getDate() - 30)
      setFrom(current?.from ?? toISODate(monthAgo))
      setTo(current?.to ?? today)
    }
  }

  const pick = (value) => {
    setDatePreset(value)
    setOpen(false)
  }

  const valid = !!from && !!to && from <= to && to <= today

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger
        className={cn(
          'flex h-10 items-center gap-2 rounded-xl border border-border-default bg-white px-3.5',
          'text-[13px] font-medium text-text-primary shadow-card outline-none transition-colors',
          'hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-primary-500'
        )}
        aria-label="Date range"
      >
        <Calendar size={15} className="text-text-secondary" aria-hidden="true" />
        <span className="whitespace-nowrap">{datePresetLabel(datePreset)}</span>
        <ChevronDown size={14} className="text-text-secondary" aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content sideOffset={8} align="end" className={cn(MENU_CLS, 'w-[220px]')}>
          <ul role="listbox" aria-label="Date range">
            {DATE_PRESETS.map((p) => {
              const active = p.value === datePreset
              return (
                <li key={p.value}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => pick(p.value)}
                    className={cn(ITEM_CLS, 'w-full text-left', active && 'font-semibold text-primary-600')}
                  >
                    <span className="flex-1">{p.label}</span>
                    {active && <Check size={14} aria-hidden="true" />}
                  </button>
                </li>
              )
            })}
          </ul>

          <div className="my-1 h-px bg-border-default" />

          <button
            type="button"
            onClick={() => setShowCustom((v) => !v)}
            aria-expanded={showCustom}
            className={cn(ITEM_CLS, 'w-full text-left', current && 'font-semibold text-primary-600')}
          >
            <CalendarRange size={14} aria-hidden="true" />
            <span className="flex-1">Custom Range</span>
            {current
              ? <Check size={14} aria-hidden="true" />
              : <ChevronDown size={14} className={cn('transition-transform', showCustom && 'rotate-180')} aria-hidden="true" />}
          </button>

          {showCustom && (
            <form
              className="space-y-2.5 px-3 pb-2.5 pt-1.5"
              onSubmit={(e) => {
                e.preventDefault()
                if (valid) pick(customPreset(from, to))
              }}
            >
              <label className="block text-[12px] font-medium text-text-secondary">
                From
                <input
                  type="date"
                  value={from}
                  max={to || today}
                  onChange={(e) => setFrom(e.target.value)}
                  className={cn(DATE_INPUT_CLS, 'mt-1')}
                  required
                />
              </label>
              <label className="block text-[12px] font-medium text-text-secondary">
                To
                <input
                  type="date"
                  value={to}
                  min={from || undefined}
                  max={today}
                  onChange={(e) => setTo(e.target.value)}
                  className={cn(DATE_INPUT_CLS, 'mt-1')}
                  required
                />
              </label>
              {from && to && from > to && (
                <p className="text-[12px] text-danger-600">Start date must be before the end date.</p>
              )}
              <button
                type="submit"
                disabled={!valid}
                className="h-9 w-full rounded-lg bg-primary-600 text-[13px] font-semibold text-white transition-colors hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Apply
              </button>
            </form>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

// ── Meta connection (real /facebook/status) ──────────────────────────────────
const META_STATE = {
  connected: { label: 'Meta Connected',  dot: 'bg-success-500' },
  off:       { label: 'Meta Not Connected', dot: 'bg-slate-400' },
  error:     { label: 'Meta Error',      dot: 'bg-danger-500' },
}

function MetaConnectionMenu() {
  const statusQ = useFbStatus()
  const syncQ = useFbSyncStatus()
  const sync = useTriggerFbSync()
  const navigate = useNavigate()
  const { status, hint } = metaConnection(statusQ)
  const state = META_STATE[status] ?? { label: 'Meta', dot: 'bg-slate-300' }
  const running = syncQ.data?.current?.status === 'running' || syncQ.data?.current?.running === true || sync.isPending
  const last = syncQ.data?.history?.find((h) => h.status === 'completed')
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        className={cn(
          'flex h-10 items-center gap-2 rounded-xl border border-border-default bg-white px-3.5',
          'text-[13px] font-medium text-text-primary shadow-card outline-none transition-colors',
          'hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-primary-500'
        )}
        aria-label={`${state.label}. Meta account menu`}
      >
        <InfinityIcon size={20} strokeWidth={2.5} className="text-[#0866FF]" aria-hidden="true" />
        {state.label}
        <ChevronDown size={14} className="text-text-secondary" aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content sideOffset={8} align="end" className={cn(MENU_CLS, 'w-72')}>
          <div className="border-b border-border-default px-3 py-2.5">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-text-primary">
              <span className={cn('h-2 w-2 rounded-full', state.dot)} aria-hidden="true" />
              {state.label}
            </p>
            {statusQ.data?.account_id_preview && (
              <p className="mt-0.5 text-xs text-text-secondary">Ad account {statusQ.data.account_id_preview}</p>
            )}
            {hint && <p className="mt-0.5 text-xs text-text-secondary">{hint}</p>}
            <p className="mt-0.5 text-xs text-text-tertiary">
              {running
                ? 'Syncing now…'
                : last
                  ? `Last synced ${formatRelative(last.completed_at || last.started_at)}`
                  : 'Never synced'}
            </p>
          </div>
          <DropdownMenu.Item
            disabled={status !== 'connected' || running}
            onSelect={() => sync.mutate()}
            className={cn(ITEM_CLS, 'mt-1 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50')}
          >
            <RefreshCw size={14} className={cn('shrink-0 text-text-secondary', running && 'animate-spin')} aria-hidden="true" />
            Sync now
          </DropdownMenu.Item>
          <DropdownMenu.Item onSelect={() => navigate('/integrations')} className={ITEM_CLS}>
            <Link2 size={14} className="shrink-0 text-text-secondary" aria-hidden="true" />
            Manage integrations
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

// ── Notifications bell (real alerts, see useAlerts) ──────────────────────────
const LEVEL_DOT = { danger: 'bg-danger-500', warning: 'bg-warning-500', info: 'bg-primary-500' }

/** Sun/moon button: switches between light and dark theme. */
function ThemeToggle() {
  const resolved = useResolvedTheme()
  const setTheme = useUIStore((s) => s.setTheme)
  const next = resolved === 'dark' ? 'light' : 'dark'
  const Icon = resolved === 'dark' ? Sun : Moon
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      className={cn(
        'flex h-10 w-10 items-center justify-center rounded-xl text-text-secondary outline-none',
        'transition-colors hover:bg-bg-app hover:text-text-primary focus-visible:ring-2 focus-visible:ring-primary-500'
      )}
    >
      <Icon size={19} aria-hidden="true" />
    </button>
  )
}

function NotificationsBell() {
  const { alerts } = useAlerts()
  const navigate = useNavigate()
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        className={cn(
          'relative flex h-10 w-10 items-center justify-center rounded-xl text-text-secondary outline-none',
          'transition-colors hover:bg-bg-app hover:text-text-primary focus-visible:ring-2 focus-visible:ring-primary-500'
        )}
        aria-label={alerts.length ? `Notifications (${alerts.length})` : 'Notifications'}
      >
        <Bell size={19} aria-hidden="true" />
        {alerts.length > 0 && (
          <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-danger-500 ring-2 ring-bg-card" aria-hidden="true" />
        )}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content sideOffset={8} align="end" className={cn(MENU_CLS, 'w-80')}>
          <div className="flex items-center justify-between border-b border-border-default px-3 py-2.5">
            <p className="text-[13px] font-semibold text-text-primary">Notifications</p>
            <Link to="/alerts" className="text-xs font-medium text-primary-600 hover:underline">View all</Link>
          </div>
          {alerts.length === 0 ? (
            <p className="px-3 py-6 text-center text-[13px] text-text-secondary">You&apos;re all caught up.</p>
          ) : (
            alerts.slice(0, 5).map((a) => (
              <DropdownMenu.Item
                key={a.id}
                onSelect={() => navigate(a.to)}
                className="flex cursor-pointer items-start gap-2.5 rounded-lg px-3 py-2.5 outline-none hover:bg-bg-app focus:bg-bg-app"
              >
                <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', LEVEL_DOT[a.level])} aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-[13px] font-medium text-text-primary">{a.title}</span>
                  <span className="block text-xs text-text-secondary">{a.description}</span>
                </span>
              </DropdownMenu.Item>
            ))
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}


function Avatar({ name }) {
  const initials = name
    ? name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
    : 'U'
  return (
    <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-600 text-sm font-semibold text-white ring-2 ring-primary-100 select-none">
      {initials}
    </span>
  )
}

const ITEM_CLS = cn(
  'flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] outline-none select-none',
  'text-text-primary transition-colors hover:bg-bg-app focus:bg-bg-app'
)

function UserDropdown({ user, logout }) {
  const navigate = useNavigate()
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        className={cn(
          'flex items-center gap-2.5 rounded-full py-1 pl-1 pr-3 outline-none',
          'transition-colors hover:bg-bg-app',
          'focus-visible:ring-2 focus-visible:ring-primary-500'
        )}
        aria-label="User menu"
      >
        <Avatar name={user?.name} />
        <p className="hidden text-left text-[13px] font-semibold leading-tight text-text-primary sm:block">
          {user?.name ?? 'User'}
        </p>
        <ChevronDown size={14} className="hidden text-text-secondary sm:block" aria-hidden="true" />
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          sideOffset={8}
          align="end"
          className={cn(
            'z-50 min-w-[210px] overflow-hidden rounded-xl bg-bg-card p-1',
            'border border-border-default shadow-card-hover',
            'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
            'data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95',
            'data-[side=bottom]:slide-in-from-top-2'
          )}
        >
          <div className="border-b border-border-default px-3 py-2.5 mb-1">
            <p className="text-[13px] font-semibold text-text-primary">{user?.name ?? 'User'}</p>
            <p className="text-[11px] text-text-secondary truncate">{user?.email ?? 'admin@decoinks.com'}</p>
          </div>

          <DropdownMenu.Item onSelect={() => navigate('/settings?tab=profile')} className={ITEM_CLS}>
            <User size={14} className="shrink-0 text-text-secondary" aria-hidden="true" />
            Profile
          </DropdownMenu.Item>

          <DropdownMenu.Item onSelect={() => navigate('/settings')} className={ITEM_CLS}>
            <Settings size={14} className="shrink-0 text-text-secondary" aria-hidden="true" />
            Settings
          </DropdownMenu.Item>

          <DropdownMenu.Item
            onSelect={() => window.open('https://docs.decoinks.com', '_blank', 'noopener')}
            className={ITEM_CLS}
          >
            <HelpCircle size={14} className="shrink-0 text-text-secondary" aria-hidden="true" />
            Help &amp; Docs
          </DropdownMenu.Item>

          <DropdownMenu.Separator className="my-1 h-px bg-border-default" />

          <DropdownMenu.Item
            onSelect={logout}
            className={cn(
              'flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] outline-none select-none',
              'text-danger-500 transition-colors hover:bg-danger-50 focus:bg-danger-50'
            )}
          >
            <LogOut size={14} className="shrink-0" aria-hidden="true" />
            Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

export default function Topbar() {
  const toggleSidebar = useUIStore((s) => s.toggleSidebar)
  const user   = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const searchRef = useRef(null)
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState(null)
  const [showResults, setShowResults] = useState(false)
  const containerRef = useRef(null)

  // Debounced search
  useEffect(() => {
    if (!query || query.length < 2) {
      setResults(null)
      setShowResults(false)
      return
    }
    const timer = setTimeout(async () => {
      try {
        const res = await client.get('/search', { params: { q: query } })
        setResults(res.data)
        setShowResults(true)
      } catch {
        setResults(null)
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [query])

  // Ctrl/⌘+K focuses search from anywhere; Escape closes results
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        searchRef.current?.focus()
        searchRef.current?.select()
      } else if (e.key === 'Escape') {
        setShowResults(false)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  // Close on outside click
  useEffect(() => {
    const handleClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setShowResults(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const handleNavigate = (path) => {
    setShowResults(false)
    setQuery('')
    navigate(path)
  }

  const totalResults = results
    ? (results.competitors?.length || 0) + (results.ads?.length || 0) + (results.hooks?.length || 0) + (results.angles?.length || 0) + (results.offers?.length || 0)
    : 0

  return (
    <header
      className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border-default bg-white/90 px-4 backdrop-blur sm:px-6"
    >
      {/* Hamburger — mobile/tablet only */}
      <button
        onClick={toggleSidebar}
        aria-label="Open navigation"
        className={cn(
          'shrink-0 rounded-lg p-2 text-text-secondary outline-none lg:hidden',
          'transition-colors hover:bg-bg-app hover:text-text-primary',
          'focus-visible:ring-2 focus-visible:ring-primary-500'
        )}
      >
        <Menu size={20} aria-hidden="true" />
      </button>

      {/* Global search */}
      <div ref={containerRef} role="search" className="relative w-full max-w-md">
        <Search
          size={15}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary"
          aria-hidden="true"
        />
        <input
          ref={searchRef}
          type="search"
          placeholder="Search ads, competitors, hooks, angles..."
          aria-label="Global search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => { if (results && query.length >= 2) setShowResults(true) }}
          className={cn(
            'h-10 w-full rounded-xl border border-border-default bg-bg-app',
            'pl-9 pr-24 text-sm text-text-primary placeholder:text-text-tertiary',
            'outline-none transition-all',
            'hover:border-slate-300',
            'focus:border-primary-500 focus:bg-bg-card focus:ring-2 focus:ring-primary-500/20'
          )}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-0.5"
        >
          <kbd className="inline-flex h-5 items-center justify-center rounded border border-border-default bg-bg-card px-1.5 text-[11px] font-medium text-text-tertiary shadow-sm">
            Ctrl + K
          </kbd>
        </div>

        {/* Search results dropdown */}
        {showResults && results && (
          <div className="absolute top-full left-0 right-0 z-50 mt-1 max-h-[400px] overflow-y-auto rounded-xl border border-border-default bg-white shadow-lg animate-in fade-in-0 slide-in-from-top-1 duration-150">
            {totalResults === 0 ? (
              <div className="px-4 py-6 text-center text-sm text-text-secondary">
                No results for "{query}"
              </div>
            ) : (
              <div className="py-2">
                {/* Competitors */}
                {results.competitors?.length > 0 && (
                  <div>
                    <p className="px-4 py-1 text-[11px] font-semibold text-text-tertiary uppercase">Competitors</p>
                    {results.competitors.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => handleNavigate(`/competitors/${c.id}`)}
                        className="w-full px-4 py-2 text-left text-sm text-text-primary hover:bg-gray-50 flex items-center gap-2"
                      >
                        <span className="font-medium">{c.name}</span>
                        <span className="text-xs text-text-tertiary">{c.domain}</span>
                      </button>
                    ))}
                  </div>
                )}
                {/* Ads */}
                {results.ads?.length > 0 && (
                  <div>
                    <p className="px-4 py-1 text-[11px] font-semibold text-text-tertiary uppercase">Ads</p>
                    {results.ads.map((a) => (
                      <button
                        key={a.id}
                        onClick={() => handleNavigate(`/ads/${a.id}`)}
                        className="w-full px-4 py-2 text-left text-sm text-text-primary hover:bg-gray-50 truncate"
                      >
                        {a.headline || 'Untitled Ad'}
                      </button>
                    ))}
                  </div>
                )}
                {/* Hooks */}
                {results.hooks?.length > 0 && (
                  <div>
                    <p className="px-4 py-1 text-[11px] font-semibold text-text-tertiary uppercase">Hooks</p>
                    {results.hooks.map((h, i) => (
                      <button
                        key={i}
                        onClick={() => handleNavigate('/hooks')}
                        className="w-full px-4 py-2 text-left text-sm text-text-primary hover:bg-gray-50 truncate"
                      >
                        <span className="text-xs text-primary-600 mr-1">[{h.type}]</span> {h.text}
                      </button>
                    ))}
                  </div>
                )}
                {/* Angles */}
                {results.angles?.length > 0 && (
                  <div>
                    <p className="px-4 py-1 text-[11px] font-semibold text-text-tertiary uppercase">Angles</p>
                    {results.angles.map((a, i) => (
                      <button
                        key={i}
                        onClick={() => handleNavigate('/angles')}
                        className="w-full px-4 py-2 text-left text-sm text-text-primary hover:bg-gray-50"
                      >
                        {a.name}
                      </button>
                    ))}
                  </div>
                )}
                {/* Offers */}
                {results.offers?.length > 0 && (
                  <div>
                    <p className="px-4 py-1 text-[11px] font-semibold text-text-tertiary uppercase">Offers</p>
                    {results.offers.map((o, i) => (
                      <button
                        key={i}
                        onClick={() => handleNavigate('/offers')}
                        className="w-full px-4 py-2 text-left text-sm text-text-primary hover:bg-gray-50"
                      >
                        {o.type}{o.value && o.value !== 'None' ? ` — ${o.value}` : ''}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right actions */}
      <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
        <div className="hidden lg:block"><MetaConnectionMenu /></div>
        <div className="hidden md:block"><GlobalDateRange /></div>
        <ThemeToggle />
        <NotificationsBell />
        <UserDropdown user={user} logout={logout} />
      </div>
    </header>
  )
}
