import { describe, it, expect } from 'vitest'
import {
  ALL_PERMISSIONS, ROLE_DEFAULTS, ROLES, accessSummary, can, canOpenPath,
  effectivePermissions, homePathFor, moduleForPath, normalizePermissions,
} from '../../../lib/access'
import { lastActiveText } from '../../../features/users/components/userUtils'

const admin = { role: 'admin', permissions: [] }
const viewer = { role: 'viewer', permissions: null }
const custom = { role: 'analyst', permissions: ['my_ads.edit', 'reports.view'] }

describe('access', () => {
  it('has defaults for every role, using known keys', () => {
    for (const r of ROLES) {
      expect(ROLE_DEFAULTS[r.value].every((p) => ALL_PERMISSIONS.includes(p))).toBe(true)
    }
  })

  it('gives admins everything regardless of stored list', () => {
    expect(effectivePermissions(admin)).toEqual(ALL_PERMISSIONS)
    expect(can(admin, 'settings.edit')).toBe(true)
    expect(canOpenPath(admin, '/users')).toBe(true)
  })

  it('uses role defaults when permissions are null', () => {
    expect(effectivePermissions(viewer)).toEqual(ROLE_DEFAULTS.viewer)
  })

  it('normalizes: an action implies view, unknown keys dropped', () => {
    expect(normalizePermissions(['my_ads.edit', 'nope.view'])).toEqual(['my_ads.view', 'my_ads.edit'])
    expect(effectivePermissions(custom)).toEqual(['my_ads.view', 'my_ads.edit', 'reports.view'])
  })

  it('checks module and action access', () => {
    expect(can(custom, 'my_ads')).toBe(true)
    expect(can(custom, 'my_ads.delete')).toBe(false)
    expect(can(custom, 'analytics')).toBe(false)
  })

  it('guards pages by module and keeps Users & Access admin-only', () => {
    expect(moduleForPath('/my-ads/library')).toBe('my_ads')
    expect(moduleForPath('/ads/123')).toBe('competitor_ads')
    expect(moduleForPath('/activity-logs')).toBeNull()
    expect(canOpenPath(custom, '/my-ads')).toBe(true)
    expect(canOpenPath(custom, '/analytics')).toBe(false)
    expect(canOpenPath(custom, '/users')).toBe(false)
    expect(canOpenPath(custom, '/activity-logs')).toBe(true)
  })

  it('picks the first allowed home page', () => {
    expect(homePathFor(viewer)).toBe('/dashboard')
    expect(homePathFor(custom)).toBe('/my-ads')
    expect(homePathFor({ role: 'analyst', permissions: [] })).toBe('/no-access')
  })

  it('summarizes access for the table', () => {
    expect(accessSummary(admin)).toBe('All Features')
    expect(accessSummary({ role: 'viewer', permissions: ['reports.view'] })).toBe('Reports (View Only)')
    expect(accessSummary(custom)).toBe('My Ads, Reports')
    expect(accessSummary({ role: 'analyst', permissions: [] })).toBe('No access')
  })
})

describe('lastActiveText', () => {
  const now = Date.parse('2026-12-01T12:00:00Z')
  it('reads like the design', () => {
    expect(lastActiveText(null, now)).toBe('Never')
    expect(lastActiveText('2026-12-01T11:59:40Z', now)).toBe('Just now')
    expect(lastActiveText('2026-12-01T10:00:00Z', now)).toBe('2 hours ago')
    expect(lastActiveText('2026-11-30T12:00:00Z', now)).toBe('1 day ago')
    expect(lastActiveText('2026-11-24T12:00:00Z', now)).toBe('7 days ago')
  })
})
