// Sample team for VITE_USE_MOCKS=true (local preview only).
const now = Date.now()
const ago = (mins) => new Date(now - mins * 60_000).toISOString()

const SEED = [
  ['Admin User',     'admin@decoinks.com',   'admin',            true,  0],
  ['John Doe',       'john@decoinks.com',    'analyst',          true,  120,
    ['dashboard.view', 'my_ads.view', 'my_ads.edit', 'analytics.view', 'reports.view', 'reports.export', 'ai.view', 'ai.run']],
  ['Sarah Smith',    'sarah@decoinks.com',   'campaign_manager', true,  300],
  ['Mike Taylor',    'mike@decoinks.com',    'researcher',       true,  1440],
  ['Emma Wilson',    'emma@decoinks.com',    'viewer',           false, 10080],
  ['Analyst User',   'analyst@decoinks.com', 'analyst',          true,  2880],
  ['Priya Nair',     'priya@decoinks.com',   'analyst',          true,  4320],
  ['Lucas Becker',   'lucas@decoinks.com',   'viewer',           true,  5760],
  ['Chloe Dupont',   'chloe@decoinks.com',   'campaign_manager', true,  720],
  ['Marco Rossi',    'marco@decoinks.com',   'researcher',       true,  8640],
  ['Yuki Tanaka',    'yuki@decoinks.com',    'analyst',          false, 20160],
  ['Hassan Al-Amin', 'hassan@decoinks.com',  'admin',            true,  60],
]

export const usersSeed = SEED.map(([name, email, role, isActive, mins, permissions = null], i) => ({
  id: `u-${i + 1}`,
  name,
  email,
  role,
  is_active: isActive,
  permissions,
  last_active_at: ago(mins),
  created_at: ago(60 * 24 * (40 - i)),
}))
