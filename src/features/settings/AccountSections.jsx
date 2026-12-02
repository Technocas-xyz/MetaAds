import { useState } from 'react'
import { Users } from 'lucide-react'
import toast from 'react-hot-toast'
import Button from '../../components/ui/Button'
import useUIStore from '../../store/useUIStore'
import useAuthStore from '../../store/useAuthStore'
import { DATE_PRESETS, datePresetLabel, parseCustomPreset } from '../../lib/datePresets'
import { THEME_OPTIONS } from '../../hooks/useTheme'
import { SectionCard, FieldRow, SelectInput, TextInput, ToggleRow } from './fields'

/** "(GMT+05:00) Karachi" for the browser's own time zone. */
function browserTimeZoneLabel() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' })
      .formatToParts(new Date())
    const offset = parts.find((p) => p.type === 'timeZoneName')?.value ?? 'GMT'
    const city = (tz.split('/').pop() ?? tz).replace(/_/g, ' ')
    return `(${offset === 'GMT' ? 'GMT+00:00' : offset}) ${city}`
  } catch {
    return 'Browser default'
  }
}

// ── General ─────────────────────────────────────────────────────────────────────
// Every control here is real: the date range drives the top-bar picker and all
// date-filtered pages; the sidebar toggle is the same preference as the
// collapse button. Both persist in this browser via the UI store.

export function GeneralSection() {
  const datePreset     = useUIStore((s) => s.datePreset)
  const setDatePreset  = useUIStore((s) => s.setDatePreset)
  const collapsed      = useUIStore((s) => s.sidebarCollapsed)
  const toggleCollapse = useUIStore((s) => s.toggleCollapse)
  const theme          = useUIStore((s) => s.theme)
  const setTheme       = useUIStore((s) => s.setTheme)

  // null = untouched, so the form follows the store until the user edits it.
  const [draftPreset, setDraftPreset] = useState(null)
  const [draftCompact, setDraftCompact] = useState(null)
  const [draftTheme, setDraftTheme] = useState(null)
  const preset  = draftPreset ?? datePreset
  const compact = draftCompact ?? collapsed
  const themeValue = draftTheme ?? theme
  const dirty   = preset !== datePreset || compact !== collapsed || themeValue !== theme

  const [timeZone] = useState(browserTimeZoneLabel)

  const save = (e) => {
    e.preventDefault()
    if (preset !== datePreset) setDatePreset(preset)
    if (compact !== collapsed) toggleCollapse()
    if (themeValue !== theme) setTheme(themeValue)
    setDraftPreset(null)
    setDraftCompact(null)
    setDraftTheme(null)
    toast.success('Settings saved')
  }

  return (
    <SectionCard title="General Settings" subtitle="Preferences for how Decoinks looks and behaves in this browser.">
      <form onSubmit={save} className="space-y-5">
        <FieldRow
          label="Default Date Range"
          htmlFor="settings-date-range"
          helper="Used by the date picker in the top bar and every page that reports on a period."
        >
          <SelectInput
            id="settings-date-range"
            value={preset}
            onChange={(e) => setDraftPreset(e.target.value)}
          >
            {DATE_PRESETS.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
            {/* A custom range is picked in the top bar; keep it selectable here. */}
            {parseCustomPreset(datePreset) && (
              <option value={datePreset}>Custom: {datePresetLabel(datePreset)}</option>
            )}
          </SelectInput>
        </FieldRow>

        <FieldRow
          label="Theme"
          htmlFor="settings-theme"
          helper="Dark is easier on the eyes at night. System follows your computer's setting. The sun/moon button in the top bar switches it too."
        >
          <SelectInput id="settings-theme" value={themeValue} onChange={(e) => setDraftTheme(e.target.value)}>
            {THEME_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </SelectInput>
        </FieldRow>

        <FieldRow
          label="Time Zone"
          htmlFor="settings-timezone"
          helper="Detected from your browser. Dates and times are shown in this time zone."
        >
          <TextInput id="settings-timezone" value={timeZone} disabled readOnly />
        </FieldRow>

        <div className="border-t border-slate-100 pt-4">
          <ToggleRow
            label="Compact Sidebar"
            sub="Collapse the sidebar to icons on desktop screens."
            checked={compact}
            onChange={setDraftCompact}
          />
        </div>

        <div className="border-t border-slate-100 pt-4">
          <Button variant="primary" type="submit" disabled={!dirty}>Save Changes</Button>
        </div>
      </form>
    </SectionCard>
  )
}

// ── Profile ─────────────────────────────────────────────────────────────────────
// The backend has no self-service profile endpoint, so this is read-only and
// shows what the sign-in returned.

function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || 'U'
}

export function ProfileSection() {
  const user = useAuthStore((s) => s.user)

  return (
    <SectionCard title="Profile" subtitle="Your account details from sign-in.">
      <div className="space-y-5">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary-600 text-lg font-bold text-white">
            {initials(user?.name)}
          </div>
          <div className="min-w-0">
            <p className="truncate text-base font-bold text-text-primary">{user?.name ?? 'Unknown user'}</p>
            <p className="truncate text-sm text-text-secondary">{user?.email ?? 'No email on file'}</p>
            {user?.role && (
              <span className="mt-1 inline-flex rounded-full bg-primary-50 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-primary-700">
                {user.role}
              </span>
            )}
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <FieldRow label="Full Name" htmlFor="profile-name">
            <TextInput id="profile-name" value={user?.name ?? ''} disabled readOnly />
          </FieldRow>
          <FieldRow label="Email" htmlFor="profile-email">
            <TextInput id="profile-email" value={user?.email ?? ''} disabled readOnly />
          </FieldRow>
        </div>

        <div className="flex flex-col gap-3 rounded-xl bg-slate-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-text-secondary">
            Name, email and role are managed by an admin under Users &amp; Access.
          </p>
          <Button variant="outline" size="sm" icon={Users} to="/users" className="shrink-0">
            Users &amp; Access
          </Button>
        </div>
      </div>
    </SectionCard>
  )
}
