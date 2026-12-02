import { useSearchParams, useNavigate } from 'react-router-dom'
import {
  Settings2, User, Users, Bell, Link2, Code2, Brain, Activity, SlidersHorizontal,
  Database, Download, BarChart2, CreditCard, Server, ChevronRight,
} from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import Button from '../../components/ui/Button'
import { cn } from '../../lib/utils'
import { SectionCard } from './fields'
import { GeneralSection, ProfileSection } from './AccountSections'
import {
  AIModelSection, AnalysisQueueSection, AnalysisPrefsSection,
  ExportSection, DataProcessingSection, SystemInfoSection,
} from './AnalysisSections'

// ── Placeholder for sections that have no backend yet ────────────────────────

function ComingSoonSection({ icon: Icon, title, description, action }) {
  return (
    <SectionCard title={title}>
      <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100">
          <Icon size={26} className="text-text-tertiary" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-semibold text-text-primary">Coming soon</p>
          <p className="max-w-sm text-sm text-text-tertiary">{description}</p>
        </div>
        {action}
      </div>
    </SectionCard>
  )
}

// ── Menu definition ──────────────────────────────────────────────────────────
// `to` items navigate to another page; `soon` items have no backend yet.

const SECTIONS = [
  { id: 'general',       label: 'General',              icon: Settings2,         render: () => <GeneralSection /> },
  { id: 'profile',       label: 'Profile',              icon: User,              render: () => <ProfileSection /> },
  { id: 'team',          label: 'Users & Access',       icon: Users,             to: '/users' },
  {
    id: 'notifications', label: 'Notifications',        icon: Bell,              soon: true,
    render: () => (
      <ComingSoonSection
        icon={Bell}
        title="Notifications"
        description="Email and push notification preferences aren't available yet. In-app alerts are always on."
        action={<Button variant="outline" size="sm" to="/alerts">View Alerts</Button>}
      />
    ),
  },
  { id: 'integrations',  label: 'Integrations',         icon: Link2,             to: '/integrations' },
  {
    id: 'api',           label: 'API & Webhooks',       icon: Code2,             soon: true,
    render: () => (
      <ComingSoonSection
        icon={Code2}
        title="API & Webhooks"
        description="API keys and outgoing webhooks aren't available yet."
      />
    ),
  },
  { id: 'ai-model',      label: 'AI Model',             icon: Brain,             render: () => <AIModelSection /> },
  { id: 'queue',         label: 'Analysis Queue',       icon: Activity,          render: () => <AnalysisQueueSection /> },
  { id: 'analysis',      label: 'Analysis Preferences', icon: SlidersHorizontal, render: () => <AnalysisPrefsSection /> },
  { id: 'data',          label: 'Data & Processing',    icon: Database,          render: () => <DataProcessingSection /> },
  { id: 'export',        label: 'Export',               icon: Download,          render: () => <ExportSection /> },
  {
    id: 'competitors',   label: 'Competitors',          icon: BarChart2,         soon: true,
    render: () => (
      <ComingSoonSection
        icon={BarChart2}
        title="Competitors"
        description="Competitor tracking defaults aren't configurable yet. Manage tracked competitors on the Competitors page."
        action={<Button variant="outline" size="sm" to="/competitors">Open Competitors</Button>}
      />
    ),
  },
  {
    id: 'billing',       label: 'Billing',              icon: CreditCard,        soon: true,
    render: () => (
      <ComingSoonSection icon={CreditCard} title="Billing" description="Plans and invoices aren't available yet." />
    ),
  },
  { id: 'system',        label: 'System',               icon: Server,            render: () => <SystemInfoSection /> },
]

// Old tab ids (from the previous tabbed layout) that now map elsewhere.
const LEGACY_TABS = { ai: 'ai-model' }

function MenuItem({ item, active, onSelect }) {
  const Icon = item.icon
  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex shrink-0 items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 text-left text-[13px] font-medium transition-colors lg:w-full lg:shrink',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
        active
          ? 'bg-primary-600 text-white shadow-sm'
          : 'text-text-secondary hover:bg-slate-100 hover:text-text-primary'
      )}
    >
      <Icon size={16} className="shrink-0" aria-hidden="true" />
      <span className="flex-1 truncate">{item.label}</span>
      {item.soon && !active && (
        <span className="hidden rounded-full bg-slate-100 px-1.5 py-px text-[10px] font-semibold text-text-tertiary lg:inline">
          Soon
        </span>
      )}
      {item.to && <ChevronRight size={14} className="hidden shrink-0 opacity-60 lg:block" aria-hidden="true" />}
    </button>
  )
}

export default function SettingsPage() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()

  const requested = params.get('tab') ?? 'general'
  const tabId = LEGACY_TABS[requested] ?? requested
  const current = SECTIONS.find((s) => s.id === tabId && s.render) ?? SECTIONS[0]

  const select = (item) => {
    if (item.to) navigate(item.to)
    else setParams(item.id === 'general' ? {} : { tab: item.id }, { replace: true })
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        subtitle="Manage your account, preferences, and system configuration."
      />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
        <nav
          aria-label="Settings sections"
          className="rounded-card border border-border-default bg-white p-2 shadow-card lg:sticky lg:top-4"
        >
          <div className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
            {SECTIONS.map((item) => (
              <MenuItem key={item.id} item={item} active={item.id === current.id} onSelect={select} />
            ))}
          </div>
        </nav>

        <div className="min-w-0">{current.render()}</div>
      </div>
    </div>
  )
}
