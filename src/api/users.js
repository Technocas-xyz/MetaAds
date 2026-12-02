import client, { USE_MOCKS, loadMock, mock, saveMock } from './transport'
import { usersSeed } from './_fixtures/users'
import { effectivePermissions, normalizePermissions } from '../lib/access'

// ── Mock store (local preview only): behaves like backend/app/routers/users.py ──
// Kept in this browser so created users survive a reload.
let store = loadMock('users', usersSeed.map((u) => ({ ...u, username: u.username ?? u.email.split('@')[0] })))
// Passwords set in Create User (mock only), keyed by user id.
const passwords = new Map(Object.entries(loadMock('user-passwords', {})))
const persist = () => {
  saveMock('users', store)
  saveMock('user-passwords', Object.fromEntries(passwords))
}

const out = (u) => ({
  ...u,
  status: u.is_active ? 'Active' : 'Inactive',
  permissions: effectivePermissions(u),
  custom_permissions: u.permissions !== null && u.role !== 'admin',
})

const fail = (message) => Promise.reject(Object.assign(new Error(message), { response: { data: { detail: message } } }))
const tempPassword = () => Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 8).toUpperCase()
const otherActiveAdmins = (id) => store.filter((u) => u.role === 'admin' && u.is_active && u.id !== id).length
const MOCK_SELF = 'admin@decoinks.com'

function mockUpdate(id, body) {
  const u = store.find((x) => x.id === id)
  if (!u) return fail('User not found')
  const isSelf = u.email === MOCK_SELF
  if (body.role !== undefined && u.role === 'admin' && body.role !== 'admin') {
    if (isSelf) return fail("You can't remove your own admin role")
    if (otherActiveAdmins(id) === 0) return fail('There must be at least one active administrator')
  }
  if (body.is_active === false && u.is_active) {
    if (isSelf) return fail("You can't deactivate your own account")
    if (u.role === 'admin' && otherActiveAdmins(id) === 0) return fail('There must be at least one active administrator')
  }
  if (body.role !== undefined) u.role = body.role
  if (body.is_active !== undefined) u.is_active = body.is_active
  if (body.name !== undefined) u.name = body.name.trim()
  if (u.role === 'admin' || body.reset_permissions) u.permissions = null
  else if (Array.isArray(body.permissions)) u.permissions = normalizePermissions(body.permissions)
  persist()
  return mock(out(u))
}

// ── API ─────────────────────────────────────────────────────────────────────

export const listUsers = () =>
  USE_MOCKS ? mock(store.map(out)) : client.get('/users').then((r) => r.data)

/** Creates the account. Without `password` the response carries a one-time temporary password. */
export const createUser = (body) => {
  if (!USE_MOCKS) return client.post('/users', body).then((r) => r.data)
  const email = body.email.trim().toLowerCase()
  if (store.some((u) => u.email === email)) return fail('A user with this email already exists')
  const username = body.username ? body.username.trim().toLowerCase() : null
  if (username && store.some((u) => u.username === username)) return fail('This username is already taken')
  const u = {
    id: `u-${Date.now()}`, name: body.name.trim(), email, username, role: body.role, is_active: true,
    permissions: body.permissions && body.role !== 'admin' ? normalizePermissions(body.permissions) : null,
    last_active_at: null, created_at: new Date().toISOString(),
  }
  store = [...store, u]
  const generated = !body.password
  const password = generated ? tempPassword() : body.password
  passwords.set(u.id, password)
  persist()
  return mock({ user: out(u), temporary_password: generated ? password : null })
}

/**
 * Mock sign-in for users created on the Users & Access page (by email or
 * username). Returns the user, 'disabled', or null.
 */
export function mockSignIn(loginId, password) {
  const id = loginId.trim().toLowerCase()
  const u = store.find((x) => (id.includes('@') ? x.email === id : x.username === id))
  if (!u || passwords.get(u.id) !== password) return null
  return u.is_active ? out(u) : 'disabled'
}

/** body: { name?, role?, is_active?, permissions?, reset_permissions? } */
export const updateUser = (id, body) =>
  USE_MOCKS ? mockUpdate(id, body) : client.put(`/users/${id}`, body).then((r) => r.data)

export const resetUserPassword = (id) => {
  if (!USE_MOCKS) return client.post(`/users/${id}/reset-password`).then((r) => r.data)
  const u = store.find((x) => x.id === id)
  if (!u) return fail('User not found')
  const password = tempPassword()
  passwords.set(u.id, password)
  persist()
  return mock({ user: out(u), temporary_password: password })
}

export const deleteUser = (id) => {
  if (!USE_MOCKS) return client.delete(`/users/${id}`).then((r) => r.data)
  const u = store.find((x) => x.id === id)
  if (!u) return fail('User not found')
  if (u.email === MOCK_SELF) return fail("You can't delete your own account")
  if (u.role === 'admin' && u.is_active && otherActiveAdmins(id) === 0) {
    return fail('There must be at least one active administrator')
  }
  store = store.filter((x) => x.id !== id)
  passwords.delete(id)
  persist()
  return mock({ id, deleted: true })
}

/** Signed-in user with current role and feature access. */
export const getMe = () => client.get('/auth/me').then((r) => r.data)
