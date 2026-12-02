/**
 * Feature access: which modules (and actions inside them) a user may use.
 *
 * A user's access is a list of "module.action" keys, e.g. "my_ads.view",
 * "my_ads.edit". `null` means "use the defaults for the user's role".
 * Administrators always have everything.
 *
 * Keep MODULES and ROLE_DEFAULTS in sync with backend/app/services/access.py.
 */

export const MODULES = [
  { key: 'dashboard', label: 'Dashboard', short: 'Dashboard',
    actions: [{ key: 'view', label: 'View dashboard' }] },
  { key: 'my_ads', label: 'My Ads', short: 'My Ads',
    actions: [
      { key: 'view',   label: 'View campaigns' },
      { key: 'edit',   label: 'Create & edit campaigns' },
      { key: 'delete', label: 'Delete campaigns' },
    ] },
  { key: 'competitor_ads', label: 'Competitor Ads', short: 'Competitor Ads',
    actions: [
      { key: 'view', label: 'View competitor ads' },
      { key: 'edit', label: 'Add & discover ads' },
    ] },
  { key: 'competitors', label: 'Competitors', short: 'Competitors',
    actions: [
      { key: 'view', label: 'View competitors' },
      { key: 'edit', label: 'Add & edit competitors' },
    ] },
  { key: 'analytics', label: 'Analytics', short: 'Analytics',
    actions: [{ key: 'view', label: 'View analytics' }] },
  { key: 'reports', label: 'Reports', short: 'Reports',
    actions: [
      { key: 'view',   label: 'View reports' },
      { key: 'export', label: 'Export reports' },
    ] },
  { key: 'ai', label: 'AI Intelligence', short: 'AI Analysis',
    actions: [
      { key: 'view', label: 'View AI analysis & recommendations' },
      { key: 'run',  label: 'Run AI analysis' },
    ] },
  { key: 'libraries', label: 'Libraries (Hook / Angle / Offer)', short: 'Libraries',
    actions: [{ key: 'view', label: 'View hook, angle & offer libraries' }] },
  { key: 'review_queue', label: 'Review Queue', short: 'Review Queue',
    actions: [
      { key: 'view',   label: 'View review queue' },
      { key: 'review', label: 'Approve & reject ads' },
    ] },
  { key: 'settings', label: 'Settings', short: 'Settings',
    actions: [
      { key: 'view', label: 'View settings & integrations' },
      { key: 'edit', label: 'Change settings & integrations' },
    ] },
]

export const ALL_PERMISSIONS = MODULES.flatMap((m) => m.actions.map((a) => `${m.key}.${a.key}`))

export const ROLES = [
  { value: 'admin',            label: 'Administrator',
    description: 'Full access to every feature, plus user and access management.' },
  { value: 'analyst',          label: 'Analyst',
    description: 'Analyses performance and competitors; runs AI analysis and exports reports.' },
  { value: 'campaign_manager', label: 'Campaign Manager',
    description: 'Can create & manage campaigns, view analytics, and access reports.' },
  { value: 'researcher',       label: 'Researcher',
    description: 'Discovers and organises competitor ads and creative libraries.' },
  { value: 'viewer',           label: 'Viewer',
    description: 'Read-only access to the dashboard and reports.' },
]

export const ROLE_DEFAULTS = {
  admin: ALL_PERMISSIONS,
  analyst: [
    'dashboard.view', 'analytics.view', 'reports.view', 'reports.export',
    'ai.view', 'ai.run', 'competitor_ads.view', 'competitors.view', 'libraries.view',
  ],
  campaign_manager: [
    'dashboard.view', 'my_ads.view', 'my_ads.edit', 'my_ads.delete',
    'analytics.view', 'reports.view', 'reports.export',
  ],
  researcher: [
    'dashboard.view', 'competitor_ads.view', 'competitor_ads.edit',
    'competitors.view', 'competitors.edit', 'libraries.view', 'ai.view',
    'review_queue.view', 'review_queue.review',
  ],
  viewer: ['dashboard.view', 'reports.view'],
}

export const roleLabel = (role) => ROLES.find((r) => r.value === role)?.label ?? role ?? '—'

/** Effective permission keys for a user object ({ role, permissions }). */
export function effectivePermissions(user) {
  if (!user) return []
  if (user.role === 'admin') return ALL_PERMISSIONS
  if (Array.isArray(user.permissions)) return normalizePermissions(user.permissions)
  return ROLE_DEFAULTS[user.role] ?? ROLE_DEFAULTS.viewer
}

/** True when `user` may do `perm` ("module.action", or just "module" for any access). */
export function can(user, perm) {
  if (!user) return false
  if (user.role === 'admin') return true
  const granted = effectivePermissions(user)
  return perm.includes('.') ? granted.includes(perm) : granted.some((p) => p.startsWith(`${perm}.`))
}

/**
 * Keep a permission list consistent: any action in a module needs its view
 * action, and unknown keys are dropped. Returns a sorted copy.
 */
export function normalizePermissions(perms) {
  const set = new Set(perms.filter((p) => ALL_PERMISSIONS.includes(p)))
  for (const p of [...set]) set.add(`${p.split('.')[0]}.view`)
  return ALL_PERMISSIONS.filter((p) => set.has(p))
}

/** Short "Access (Features)" text for the users table. */
export function accessSummary(user) {
  if (user.role === 'admin') return 'All Features'
  const granted = effectivePermissions(user)
  if (granted.length === 0) return 'No access'
  if (granted.length === ALL_PERMISSIONS.length) return 'All Features'
  const mods = MODULES.filter((m) => granted.some((p) => p.startsWith(`${m.key}.`)))
  const names = mods.map((m) => {
    const onlyView = m.actions.length > 1 && m.actions.every((a) => a.key === 'view' || !granted.includes(`${m.key}.${a.key}`))
    return onlyView && mods.length === 1 ? `${m.short} (View Only)` : m.short
  })
  return names.length > 3 ? `${names.slice(0, 3).join(', ')} +${names.length - 3} more` : names.join(', ')
}

// Which module guards which page (first match by path prefix wins).
// Pages not listed here are open to every signed-in user.
const ROUTE_MODULES = [
  ['/dashboard', 'dashboard'],
  ['/my-ads', 'my_ads'], ['/campaigns', 'my_ads'], ['/facebook', 'my_ads'],
  ['/ads', 'competitor_ads'], ['/removed-ads', 'competitor_ads'], ['/scraper', 'competitor_ads'],
  ['/competitors', 'competitors'],
  ['/analytics', 'analytics'], ['/performance', 'analytics'],
  ['/reports', 'reports'],
  ['/ai-analysis', 'ai'], ['/ai-recommendation', 'ai'], ['/recommendations', 'ai'],
  ['/learning-loop', 'ai'], ['/insight-log', 'ai'], ['/prediction-accuracy', 'ai'], ['/low-confidence', 'ai'],
  ['/hooks', 'libraries'], ['/angles', 'libraries'], ['/offers', 'libraries'],
  ['/review', 'review_queue'], ['/creative-review', 'review_queue'],
  ['/settings', 'settings'], ['/integrations', 'settings'], ['/alerts', 'settings'],
]

export const ADMIN_ONLY_PATHS = ['/users']

/** Module key that guards a path, or null when the page is open to everyone. */
export function moduleForPath(pathname) {
  const hit = ROUTE_MODULES.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`))
  return hit ? hit[1] : null
}

/** Whether `user` may open `pathname`. */
export function canOpenPath(user, pathname) {
  if (!user) return false
  if (user.role === 'admin') return true
  if (ADMIN_ONLY_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return false
  const mod = moduleForPath(pathname)
  return mod ? can(user, `${mod}.view`) : true
}

/** First page this user can open (for redirects after login / when blocked). */
export function homePathFor(user) {
  const candidates = ['/dashboard', '/my-ads', '/analytics', '/reports', '/ads', '/competitors', '/ai-analysis', '/hooks', '/review', '/settings']
  return candidates.find((p) => canOpenPath(user, p)) ?? '/no-access'
}
