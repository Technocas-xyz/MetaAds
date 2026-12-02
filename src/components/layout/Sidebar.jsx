import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  Megaphone,
  Layers,
  Users2,
  BarChart3,
  FileText,
  Bell,
  Link2,
  UserCog,
  Mail,
  Settings,
  Search,
  Trash2,
  Brain,
  Inbox,
  AlertTriangle,
  Anchor,
  Compass,
  Tag,
  Wand2,
  Sparkles,
  Lightbulb,
  TrendingUp,
  RefreshCcw,
  ScrollText,
  Target,
  Zap,
  Database,
  ClipboardCheck,
  Activity,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  LayoutGrid,
  X,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import useUIStore from '../../store/useUIStore'
import useAuthStore from '../../store/useAuthStore'
import { canOpenPath } from '../../lib/access'

// ── Design tokens (sidebar-specific) ────────────────────────────────────────
const SIDEBAR_W   = 'w-56'      // 224px at 16px root — keep in sync with AppShell
const SIDEBAR_W_C = 'w-14'      // 56px collapsed

// ── Nav data ─────────────────────────────────────────────────────────────────
// Main navigation, grouped and ordered as in the product design.
const MAIN_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { label: 'Dashboard',      to: '/dashboard',   icon: LayoutDashboard },
      { label: 'My Ads',         to: '/my-ads',      icon: Megaphone, end: true },
      { label: 'Competitor Ads', to: '/ads',         icon: Layers },
      { label: 'Competitors',    to: '/competitors', icon: Users2 },
      { label: 'Analytics',      to: '/analytics',   icon: BarChart3 },
      { label: 'Reports',        to: '/reports',     icon: FileText },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { label: 'Ad Discovery',       to: '/scraper/competitors', icon: Search },
      { label: 'Removed Ads',        to: '/removed-ads',         icon: Trash2 },
      { label: 'AI Analysis',        to: '/ai-analysis',         icon: Sparkles },
      { label: 'Review Queue',       to: '/review',              icon: Inbox },
      { label: 'Hook Library',       to: '/hooks',               icon: Anchor },
      { label: 'Angle Library',      to: '/angles',              icon: Compass },
      { label: 'Offer Library',      to: '/offers',              icon: Tag },
      { label: 'AI Recommendations', to: '/ai-recommendation',   icon: Wand2 },
    ],
  },
  {
    label: 'Management',
    items: [
      { label: 'Users & Access', to: '/users',        icon: UserCog },
      { label: 'Automated Reports', to: '/reports/automated', icon: Mail },
      { label: 'Alerts',         to: '/alerts',       icon: Bell },
      { label: 'Integrations',   to: '/integrations', icon: Link2 },
      { label: 'Settings',       to: '/settings',     icon: Settings },
    ],
  },
]

// Every other page of the app stays one click away under "More tools".
const MORE_GROUPS = [
  {
    label: 'Insights',
    items: [
      { label: 'Low Confidence',           to: '/low-confidence',      icon: AlertTriangle },
      { label: 'Creative Recommendations', to: '/recommendations',     icon: Lightbulb },
      { label: 'Performance Intelligence', to: '/performance',         icon: TrendingUp },
      { label: 'Learning Loop',            to: '/learning-loop',       icon: RefreshCcw },
      { label: 'Insight Log',              to: '/insight-log',         icon: ScrollText },
      { label: 'Prediction Accuracy',      to: '/prediction-accuracy', icon: Target },
    ],
  },
  {
    label: 'Own ads',
    items: [
      { label: 'Own Ads Performance', to: '/facebook/performance', icon: TrendingUp },
      { label: 'Brand Ad Library',    to: '/my-ads/library',       icon: Zap },
      { label: 'FB API Explorer',     to: '/facebook/explorer',    icon: Database },
    ],
  },
  {
    label: 'Workflows',
    items: [
      { label: 'Creative Review & QA', to: '/creative-review', icon: ClipboardCheck },
      { label: 'Creative Briefs',      to: '/briefs',          icon: Brain },
      { label: 'Campaigns',            to: '/campaigns',       icon: Megaphone },
      { label: 'Activity Logs',        to: '/activity-logs',   icon: Activity },
    ],
  },
]

const MORE_PATHS = MORE_GROUPS.flatMap((g) => g.items.map((i) => i.to))

/** Groups with only the pages this user may open (empty groups dropped). */
function useAllowedGroups(groups) {
  const user = useAuthStore((s) => s.user)
  return groups
    .map((g) => ({ ...g, items: g.items.filter((i) => canOpenPath(user, i.to)) }))
    .filter((g) => g.items.length > 0)
}

// ── Logo ─────────────────────────────────────────────────────────────────────
function LogoMark({ size = 36 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect x="4"  y="17" width="6" height="11" rx="1.5" fill="#FFFFFF" fillOpacity="0.75" />
      <rect x="13" y="11" width="6" height="17" rx="1.5" fill="#FFFFFF" fillOpacity="0.9" />
      <rect x="22" y="4"  width="6" height="24" rx="1.5" fill="#FFFFFF" />
    </svg>
  )
}

// ── NavItem ───────────────────────────────────────────────────────────────────
function NavItem({ item, collapsed, onNavigate, small = false }) {
  const { label, to, icon: Icon, end } = item

  return (
    <NavLink
      to={to}
      end={end}
      title={collapsed ? label : undefined}
      aria-label={label}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'group relative flex items-center rounded-lg font-medium outline-none',
          'transition-colors duration-150',
          'focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-1',
          small ? 'text-[12.5px]' : 'text-[13.5px]',
          collapsed ? 'mx-1 justify-center py-2.5' : cn('gap-2.5 px-3', small ? 'py-1.5' : 'py-[7px]'),
          isActive
            ? 'bg-primary-600 text-white shadow-sm shadow-primary-600/30'
            : 'text-slate-600 hover:bg-primary-50 hover:text-primary-700'
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon
            size={small ? 15 : 17}
            className={cn('shrink-0 transition-colors', isActive ? 'text-white' : 'text-slate-500 group-hover:text-primary-600')}
            aria-hidden="true"
          />

          {!collapsed && <span className="min-w-0 flex-1 truncate leading-tight" title={label}>{label}</span>}

          {/* Hover tooltip (collapsed only) */}
          {collapsed && (
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute left-full z-50 ml-3 whitespace-nowrap rounded-md',
                'bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-white shadow-xl',
                'translate-x-[-4px] opacity-0 transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100'
              )}
            >
              {label}
            </span>
          )}
        </>
      )}
    </NavLink>
  )
}

// ── "More tools" section ─────────────────────────────────────────────────────
function MoreTools({ collapsed, onNavigate }) {
  const { pathname } = useLocation()
  const { navGroupsClosed, toggleNavGroup } = useUIStore()
  const inMore = MORE_PATHS.some((p) => pathname === p || pathname.startsWith(p + '/'))
  // Stored flag means "opened by the user"; the section is folded by default
  // and always open while the user is on one of its pages.
  const open = collapsed || inMore || !!navGroupsClosed?.more_open
  const groups = useAllowedGroups(MORE_GROUPS)
  if (groups.length === 0) return null

  return (
    <div className="mt-2 border-t border-border-default pt-2">
      {!collapsed && (
        <button
          type="button"
          onClick={() => toggleNavGroup('more_open')}
          aria-expanded={open}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium text-slate-600 outline-none transition-colors hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-primary-500"
        >
          <LayoutGrid size={18} className="shrink-0 text-slate-500" aria-hidden="true" />
          <span className="flex-1 text-left">More tools</span>
          <ChevronDown
            size={14}
            aria-hidden="true"
            className={cn('text-slate-400 transition-transform duration-200', !open && '-rotate-90')}
          />
        </button>
      )}
      <div className={cn('grid transition-[grid-template-rows] duration-200 ease-out', open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
        <div className={cn('min-w-0', open ? 'overflow-visible' : 'overflow-hidden')}>
          {groups.map((group) => (
            <div key={group.label} className="mt-1">
              {collapsed ? (
                <div className="mx-3 my-2 border-t border-border-default" />
              ) : (
                <p className="px-3 pb-0.5 pt-2 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                  {group.label}
                </p>
              )}
              <div className="space-y-px">
                {group.items.map((item) => (
                  <NavItem key={item.to} item={item} collapsed={collapsed} onNavigate={onNavigate} small />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── Sidebar ───────────────────────────────────────────────────────────────────
export default function Sidebar({ mobile = false, onClose }) {
  const { sidebarCollapsed, toggleCollapse } = useUIStore()
  const collapsed = mobile ? false : sidebarCollapsed
  const onNavigate = mobile ? onClose : undefined
  const mainGroups = useAllowedGroups(MAIN_GROUPS)

  return (
    <aside
      className={cn(
        'flex h-full flex-col border-r border-border-default bg-bg-sidebar transition-[width] duration-200',
        !mobile && 'fixed inset-y-0 left-0 z-30',
        !mobile && (collapsed ? SIDEBAR_W_C : SIDEBAR_W)
      )}
    >
      {/* ── Logo ── */}
      <div
        className={cn(
          'flex h-[68px] shrink-0 items-center rounded-br-[28px] bg-gradient-to-br from-primary-700 via-primary-600 to-primary-500 text-white shadow-sm',
          collapsed && !mobile ? 'justify-center px-0' : 'gap-2.5 px-5'
        )}
      >
        <LogoMark size={30} />
        {(!collapsed || mobile) && (
          <div className="min-w-0">
            <p className="truncate text-[19px] font-bold leading-tight tracking-tight">Decoinks</p>
            <p className="whitespace-nowrap text-[10.5px] font-medium leading-tight text-white/85">Ad Intelligence Platform</p>
          </div>
        )}

        {/* Close button on mobile */}
        {mobile && onClose && (
          <button
            onClick={onClose}
            className="ml-auto rounded-lg p-1.5 text-white/80 outline-none hover:bg-white/15 hover:text-white focus-visible:ring-2 focus-visible:ring-white"
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* ── Scrollable nav ── */}
      <nav
        aria-label="Main navigation"
        className={cn('flex-1 overflow-y-auto px-2.5 pb-3 pt-3', collapsed ? 'scrollbar-hide' : 'scrollbar-dark')}
      >
        {mainGroups.map((group, gi) => (
          <div key={group.label} className={cn(gi > 0 && 'mt-2 border-t border-border-default pt-2')}>
            {!collapsed && (
              <p className="px-3 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavItem key={item.to} item={item} collapsed={collapsed} onNavigate={onNavigate} />
              ))}
            </div>
          </div>
        ))}
        <MoreTools collapsed={collapsed} onNavigate={onNavigate} />
      </nav>

      {/* ── Collapse toggle (desktop only) ── */}
      {!mobile && (
        <div className={cn('shrink-0 border-t border-border-default p-2', collapsed && 'flex justify-center')}>
          <button
            onClick={toggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'flex items-center gap-2 rounded-lg py-1.5 text-slate-500 outline-none',
              'transition-colors hover:bg-slate-100 hover:text-text-primary',
              'focus-visible:ring-2 focus-visible:ring-primary-500',
              collapsed ? 'justify-center px-2' : 'w-full px-2.5'
            )}
          >
            {collapsed ? (
              <ChevronRight size={16} aria-hidden="true" />
            ) : (
              <>
                <ChevronLeft size={16} aria-hidden="true" />
                <span className="text-xs font-medium">Collapse</span>
              </>
            )}
          </button>
        </div>
      )}
    </aside>
  )
}
