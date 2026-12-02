import { useMemo, useState } from 'react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import * as RadixTabs from '@radix-ui/react-tabs'
import {
  Plus, Search, Users, Shield, KeyRound, MoreVertical, Pencil, UserX, UserCheck,
  Trash2, ChevronLeft, ChevronRight, X, Check, Minus,
} from 'lucide-react'
import toast from 'react-hot-toast'
import Breadcrumb from '../../components/layout/Breadcrumb'
import Button from '../../components/ui/Button'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import { cn } from '../../lib/utils'
import useAuthStore from '../../store/useAuthStore'
import {
  MODULES, ROLES, ROLE_DEFAULTS, accessSummary, effectivePermissions, roleLabel,
} from '../../lib/access'
import {
  apiError, useDeleteUser, useResetUserPassword, useUpdateUser, useUsers,
} from '../../hooks/queries/useUsers'
import FilterDropdown from '../my-ads/components/FilterDropdown'
import EditAccessDrawer from './components/EditAccessDrawer'
import CreateUserDrawer from './components/CreateUserDrawer'
import { PasswordDialog } from './components/UserDialogs'
import { Avatar, StatusPill } from './components/userBits'
import { ROLE_STYLE, lastActiveText } from './components/userUtils'

const PER_PAGE = 5

const ROLE_OPTIONS = [{ value: 'all', label: 'All' }, ...ROLES.map((r) => ({ value: r.value, label: r.label }))]
const STATUS_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'Active', label: 'Active' },
  { value: 'Inactive', label: 'Inactive' },
]

const ITEM_CLS = 'flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-text-primary outline-none hover:bg-bg-app focus:bg-bg-app'

// ── KPI card ────────────────────────────────────────────────────────────────

function StatCard({ icon: Icon, value, label, title }) {
  return (
    <div className="flex items-center gap-5 rounded-card border border-border-default bg-white p-5 shadow-card" title={title}>
      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary-50">
        <Icon size={26} className="text-primary-600" aria-hidden="true" />
      </span>
      <div>
        <p className="text-[1.75rem] font-bold leading-tight text-text-primary tabular-nums">{value ?? '—'}</p>
        <p className="text-[15px] text-text-secondary">{label}</p>
      </div>
    </div>
  )
}

// ── Row actions ─────────────────────────────────────────────────────────────

function RowMenu({ user, isSelf, onEdit, onToggleActive, onResetPassword, onDelete }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label={`Actions for ${user.name}`}
        className="rounded-lg p-1.5 text-text-secondary outline-none hover:bg-slate-100 hover:text-text-primary focus-visible:ring-2 focus-visible:ring-primary-500"
      >
        <MoreVertical size={18} aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={4} className="z-50 min-w-[190px] rounded-xl border border-border-default bg-white p-1 shadow-card-hover">
          <DropdownMenu.Item onSelect={() => onEdit(user)} className={ITEM_CLS}>
            <Pencil size={14} className="text-text-secondary" aria-hidden="true" /> Edit access
          </DropdownMenu.Item>
          <DropdownMenu.Item onSelect={() => onResetPassword(user)} className={ITEM_CLS}>
            <KeyRound size={14} className="text-text-secondary" aria-hidden="true" /> Reset password
          </DropdownMenu.Item>
          {!isSelf && (
            <DropdownMenu.Item onSelect={() => onToggleActive(user)} className={ITEM_CLS}>
              {user.is_active
                ? <><UserX size={14} className="text-text-secondary" aria-hidden="true" /> Deactivate</>
                : <><UserCheck size={14} className="text-text-secondary" aria-hidden="true" /> Activate</>}
            </DropdownMenu.Item>
          )}
          {!isSelf && (
            <>
              <DropdownMenu.Separator className="my-1 h-px bg-border-default" />
              <DropdownMenu.Item onSelect={() => onDelete(user)} className={cn(ITEM_CLS, 'text-danger-600 hover:bg-danger-50 focus:bg-danger-50')}>
                <Trash2 size={14} aria-hidden="true" /> Delete user
              </DropdownMenu.Item>
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

// ── Pager ───────────────────────────────────────────────────────────────────

function Pager({ page, pages, onPage }) {
  const btn = 'flex h-9 min-w-[36px] items-center justify-center rounded-lg border px-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40'
  const nums = pages <= 7
    ? Array.from({ length: pages }, (_, i) => i + 1)
    : [...new Set([1, page - 1, page, page + 1, pages].filter((n) => n >= 1 && n <= pages))]
  return (
    <div className="flex items-center gap-2">
      <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)} className={cn(btn, 'border-border-default bg-white text-text-primary hover:bg-slate-50')}>
        <ChevronLeft size={16} aria-hidden="true" />
      </button>
      {nums.map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onPage(n)}
          aria-current={n === page ? 'page' : undefined}
          className={cn(btn, n === page ? 'border-primary-600 bg-primary-600 text-white' : 'border-border-default bg-white text-text-primary hover:bg-slate-50')}
        >
          {n}
        </button>
      ))}
      <button type="button" aria-label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)} className={cn(btn, 'border-border-default bg-white text-text-primary hover:bg-slate-50')}>
        <ChevronRight size={16} aria-hidden="true" />
      </button>
    </div>
  )
}

// ── Users tab ───────────────────────────────────────────────────────────────

function UsersTab({ users, loading, error, selfEmail, roleFilter, setRoleFilter, onEdit }) {
  const updateUser = useUpdateUser()
  const resetPw = useResetUserPassword()
  const deleteUser = useDeleteUser()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(() => new Set())
  const [confirm, setConfirm] = useState(null)     // { kind: 'delete'|'deactivate'|'reset', user }
  const [password, setPassword] = useState(null)   // { user, temporary_password }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return users.filter((u) =>
      (roleFilter === 'all' || u.role === roleFilter) &&
      (statusFilter === 'all' || u.status === statusFilter) &&
      (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || (u.username ?? '').includes(q))
    )
  }, [users, search, roleFilter, statusFilter])

  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE))
  const safePage = Math.min(page, pages)
  const rows = filtered.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE)
  const from = filtered.length ? (safePage - 1) * PER_PAGE + 1 : 0
  const to = Math.min(safePage * PER_PAGE, filtered.length)

  const selectedUsers = users.filter((u) => selected.has(u.id))
  const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r.id))
  const toggleAll = () => setSelected((prev) => {
    const next = new Set(prev)
    rows.forEach((r) => (allOnPage ? next.delete(r.id) : next.add(r.id)))
    return next
  })
  const toggle = (id) => setSelected((prev) => {
    const next = new Set(prev)
    next.has(id) ? next.delete(id) : next.add(id)
    return next
  })

  const setActive = async (list, isActive) => {
    const targets = list.filter((u) => u.is_active !== isActive && u.email !== selfEmail)
    if (targets.length === 0) { toast(isActive ? 'Already active' : 'Nothing to deactivate'); return }
    const results = await Promise.allSettled(targets.map((u) => updateUser.mutateAsync({ id: u.id, is_active: isActive })))
    const failed = results.filter((r) => r.status === 'rejected')
    const ok = targets.length - failed.length
    if (ok) toast.success(`${ok} ${ok === 1 ? 'user' : 'users'} ${isActive ? 'activated' : 'deactivated'}`)
    if (failed.length) toast.error(apiError(failed[0].reason))
    setSelected(new Set())
  }

  const runConfirm = async () => {
    const { kind, user } = confirm
    try {
      if (kind === 'delete') {
        await deleteUser.mutateAsync(user.id)
        toast.success(`${user.name} deleted`)
        setSelected((prev) => { const n = new Set(prev); n.delete(user.id); return n })
      } else if (kind === 'deactivate') {
        await updateUser.mutateAsync({ id: user.id, is_active: false })
        toast.success(`${user.name} deactivated`)
      } else if (kind === 'reset') {
        setPassword(await resetPw.mutateAsync(user.id))
      }
    } catch (e) {
      toast.error(apiError(e))
    } finally {
      setConfirm(null)
    }
  }

  const activate = async (user) => {
    try {
      await updateUser.mutateAsync({ id: user.id, is_active: true })
      toast.success(`${user.name} activated`)
    } catch (e) {
      toast.error(apiError(e))
    }
  }

  const resetFilters = (fn) => (v) => { fn(v); setPage(1) }

  return (
    <div className="overflow-hidden rounded-card border border-border-default bg-white shadow-card">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 px-4 py-4 sm:px-5">
        <div className="relative w-full sm:w-64">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="Search users..."
            aria-label="Search users"
            className="h-10 w-full rounded-btn border border-border-default bg-white pl-9 pr-3 text-[13px] text-text-primary placeholder:text-text-tertiary focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>
        <FilterDropdown label="Role" value={roleFilter} options={ROLE_OPTIONS} onChange={resetFilters(setRoleFilter)} className="h-10" />
        <FilterDropdown label="Status" value={statusFilter} options={STATUS_OPTIONS} onChange={resetFilters(setStatusFilter)} className="h-10" />
        {(search || roleFilter !== 'all' || statusFilter !== 'all') && (
          <button
            type="button"
            onClick={() => { setSearch(''); setRoleFilter('all'); setStatusFilter('all'); setPage(1) }}
            className="inline-flex items-center gap-1 text-xs font-medium text-text-secondary hover:text-text-primary"
          >
            <X size={13} aria-hidden="true" /> Clear
          </button>
        )}
      </div>

      {/* Bulk actions */}
      {selectedUsers.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 border-t border-primary-100 bg-primary-50 px-4 py-2.5 text-[13px] sm:px-5">
          <span className="font-semibold text-primary-700">{selectedUsers.length} selected</span>
          <span className="text-primary-300" aria-hidden="true">·</span>
          <button type="button" onClick={() => setActive(selectedUsers, true)} className="inline-flex items-center gap-1.5 font-medium text-primary-600 hover:text-primary-700">
            <UserCheck size={14} aria-hidden="true" /> Activate
          </button>
          <button type="button" onClick={() => setActive(selectedUsers, false)} className="inline-flex items-center gap-1.5 font-medium text-primary-600 hover:text-primary-700">
            <UserX size={14} aria-hidden="true" /> Deactivate
          </button>
          <button type="button" onClick={() => setSelected(new Set())} className="ml-auto text-xs font-medium text-text-secondary hover:text-text-primary">
            Clear selection
          </button>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-y border-border-default bg-slate-50/70 text-left text-[13px] font-semibold text-text-primary">
              <th className="w-12 px-4 py-3">
                <input
                  type="checkbox"
                  checked={allOnPage}
                  onChange={toggleAll}
                  aria-label="Select all users on this page"
                  className="h-4 w-4 cursor-pointer rounded border-gray-300 accent-primary-600"
                />
              </th>
              <th className="px-3 py-3">User</th>
              <th className="px-3 py-3">Role</th>
              <th className="px-3 py-3">Access (Features)</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-3 py-3">Last Active</th>
              <th className="px-4 py-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-default">
            {loading && Array.from({ length: PER_PAGE }, (_, i) => (
              <tr key={i}><td colSpan={7} className="px-4 py-4"><div className="h-9 animate-pulse rounded-lg bg-slate-100" /></td></tr>
            ))}
            {!loading && error && (
              <tr><td colSpan={7} className="py-12 text-center text-sm text-danger-600">{apiError(error, "Couldn't load users")}</td></tr>
            )}
            {!loading && !error && rows.length === 0 && (
              <tr><td colSpan={7} className="py-12 text-center text-sm text-text-tertiary">No users match your filters.</td></tr>
            )}
            {!loading && !error && rows.map((u) => {
              const isSelf = u.email === selfEmail
              return (
                <tr key={u.id} className={cn('transition-colors hover:bg-slate-50/60', selected.has(u.id) && 'bg-primary-50/40')}>
                  <td className="px-4 py-3.5">
                    <input
                      type="checkbox"
                      checked={selected.has(u.id)}
                      onChange={() => toggle(u.id)}
                      aria-label={`Select ${u.name}`}
                      className="h-4 w-4 cursor-pointer rounded border-gray-300 accent-primary-600"
                    />
                  </td>
                  <td className="px-3 py-3.5">
                    <button type="button" onClick={() => onEdit(u)} className="flex items-center gap-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded-lg">
                      <Avatar user={u} />
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] font-semibold text-text-primary">
                          {u.name}{isSelf && <span className="ml-1.5 text-xs font-medium text-text-tertiary">(you)</span>}
                        </span>
                        <span className="block truncate text-[13px] text-text-secondary">{u.email}</span>
                      </span>
                    </button>
                  </td>
                  <td className="px-3 py-3.5">
                    <span className={cn('inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold', ROLE_STYLE[u.role] ?? ROLE_STYLE.viewer)}>
                      {roleLabel(u.role)}
                    </span>
                  </td>
                  <td className="max-w-[300px] px-3 py-3.5 text-text-primary">
                    <span className="block truncate" title={accessSummary(u)}>{accessSummary(u)}</span>
                  </td>
                  <td className="px-3 py-3.5"><StatusPill active={u.is_active} /></td>
                  <td className="whitespace-nowrap px-3 py-3.5 text-text-secondary">{lastActiveText(u.last_active_at)}</td>
                  <td className="px-4 py-3.5 text-center">
                    <RowMenu
                      user={u}
                      isSelf={isSelf}
                      onEdit={onEdit}
                      onResetPassword={(user) => setConfirm({ kind: 'reset', user })}
                      onToggleActive={(user) => (user.is_active ? setConfirm({ kind: 'deactivate', user }) : activate(user))}
                      onDelete={(user) => setConfirm({ kind: 'delete', user })}
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      {!loading && !error && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-default px-4 py-4 sm:px-5">
          <p className="text-sm text-text-secondary">
            Showing {from}–{to} of <span className="font-semibold text-text-primary">{filtered.length}</span>
          </p>
          {pages > 1 && <Pager page={safePage} pages={pages} onPage={setPage} />}
        </div>
      )}

      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(v) => { if (!v) setConfirm(null) }}
        title={{
          delete: `Delete ${confirm?.user.name}?`,
          deactivate: `Deactivate ${confirm?.user.name}?`,
          reset: `Reset password for ${confirm?.user.name}?`,
        }[confirm?.kind] ?? ''}
        description={{
          delete: 'This permanently removes the account. Records they created stay in the workspace. To keep the account for later, deactivate it instead.',
          deactivate: "They won't be able to sign in until you activate them again.",
          reset: 'Their current password stops working. You will get a new temporary password to give them.',
        }[confirm?.kind] ?? ''}
        confirmText={{ delete: 'Delete', deactivate: 'Deactivate', reset: 'Reset password' }[confirm?.kind]}
        variant={confirm?.kind === 'delete' ? 'danger' : 'warning'}
        loading={updateUser.isPending || deleteUser.isPending || resetPw.isPending}
        onConfirm={runConfirm}
      />
      <PasswordDialog result={password} reset onClose={() => setPassword(null)} />
    </div>
  )
}

// ── Roles tab ───────────────────────────────────────────────────────────────

function RolesTab({ users, onShowUsers }) {
  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
      {ROLES.map((r) => {
        const count = users.filter((u) => u.role === r.value).length
        const mods = MODULES.filter((m) => ROLE_DEFAULTS[r.value].some((p) => p.startsWith(`${m.key}.`)))
        return (
          <div key={r.value} className="flex flex-col rounded-card border border-border-default bg-white p-5 shadow-card">
            <div className="flex items-center justify-between gap-3">
              <span className={cn('rounded-full px-3 py-1 text-xs font-semibold', ROLE_STYLE[r.value])}>{r.label}</span>
              <span className="text-sm text-text-secondary">{count} {count === 1 ? 'user' : 'users'}</span>
            </div>
            <p className="mt-3 text-sm text-text-secondary">{r.description}</p>
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-text-tertiary">Default access</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {mods.map((m) => (
                <span key={m.key} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-text-primary">{m.short}</span>
              ))}
            </div>
            <div className="mt-auto pt-5">
              <Button size="sm" variant="outline" onClick={() => onShowUsers(r.value)} disabled={count === 0}>
                View users
              </Button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ── Permissions tab ─────────────────────────────────────────────────────────

function PermissionsTab() {
  return (
    <div className="overflow-hidden rounded-card border border-border-default bg-white shadow-card">
      <div className="border-b border-border-default px-5 py-4">
        <h3 className="text-base font-bold text-text-primary">Default permissions by role</h3>
        <p className="mt-0.5 text-[13px] text-text-secondary">
          What each role gets when a user is invited. Change one person&apos;s access from the Users tab.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="bg-slate-50/70 text-[13px] font-semibold text-text-primary">
              <th className="px-5 py-3 text-left">Feature</th>
              {ROLES.map((r) => <th key={r.value} className="whitespace-nowrap px-3 py-3 text-center">{r.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {MODULES.map((m) => m.actions.map((a, ai) => (
              <tr key={`${m.key}.${a.key}`} className={cn(ai === 0 && 'border-t border-border-default')}>
                <td className={cn('px-5 py-2.5', ai === 0 ? 'font-semibold text-text-primary' : 'pl-10 text-text-secondary')}>
                  {ai === 0 ? <>{m.label} <span className="font-normal text-text-tertiary">· {a.label}</span></> : a.label}
                </td>
                {ROLES.map((r) => {
                  const on = ROLE_DEFAULTS[r.value].includes(`${m.key}.${a.key}`)
                  return (
                    <td key={r.value} className="px-3 py-2.5 text-center">
                      {on
                        ? <Check size={16} className="mx-auto text-success-600" aria-label="Included" />
                        : <Minus size={16} className="mx-auto text-slate-300" aria-label="Not included" />}
                    </td>
                  )
                })}
              </tr>
            )))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ── Page ────────────────────────────────────────────────────────────────────

const TAB_CLS = cn(
  'rounded-lg px-7 py-2.5 text-[15px] font-medium outline-none transition-colors',
  'focus-visible:ring-2 focus-visible:ring-primary-500',
  'data-[state=active]:bg-primary-600 data-[state=active]:text-white data-[state=active]:shadow-sm',
  'data-[state=inactive]:text-text-primary data-[state=inactive]:hover:bg-slate-50'
)

export default function UsersPage() {
  const { data, isLoading, error } = useUsers()
  const users = useMemo(() => data ?? [], [data])
  const selfEmail = useAuthStore((s) => s.user?.email)

  const [tab, setTab] = useState('users')
  const [roleFilter, setRoleFilter] = useState('all')
  const [createOpen, setCreateOpen] = useState(false)
  const [created, setCreated] = useState(null)
  const [editId, setEditId] = useState(null)
  const editUser = users.find((u) => u.id === editId) ?? null

  const activePermissions = users
    .filter((u) => u.is_active)
    .reduce((sum, u) => sum + effectivePermissions(u).length, 0)

  return (
    <div className="space-y-5">
      <Breadcrumb items={[{ label: 'Management' }, { label: 'Users & Access' }]} />
      <div>
        <h1 className="text-[1.75rem] font-bold leading-tight text-text-primary">Users &amp; Access</h1>
        <p className="mt-1 text-sm text-text-secondary">Manage team members, roles, and feature access across your workspace.</p>
      </div>

      <RadixTabs.Root value={tab} onValueChange={setTab} className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <RadixTabs.List aria-label="Users & Access sections" className="flex gap-1 rounded-xl border border-border-default bg-white p-1 shadow-card">
            <RadixTabs.Trigger value="users" className={TAB_CLS}>Users</RadixTabs.Trigger>
            <RadixTabs.Trigger value="roles" className={TAB_CLS}>Roles</RadixTabs.Trigger>
            <RadixTabs.Trigger value="permissions" className={TAB_CLS}>Permissions</RadixTabs.Trigger>
          </RadixTabs.List>
          <Button size="lg" icon={Plus} onClick={() => setCreateOpen(true)} className="px-6 font-semibold">
            Invite User
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <StatCard icon={Users} value={isLoading ? null : users.length} label="Total Users" />
          <StatCard icon={Shield} value={ROLES.length} label="Roles" />
          <StatCard
            icon={KeyRound}
            value={isLoading ? null : activePermissions}
            label="Active Permissions"
            title="Feature permissions granted across all active users"
          />
        </div>

        <RadixTabs.Content value="users" className="outline-none">
          <UsersTab
            users={users}
            loading={isLoading}
            error={error}
            selfEmail={selfEmail}
            roleFilter={roleFilter}
            setRoleFilter={setRoleFilter}
            onEdit={(u) => setEditId(u.id)}
          />
        </RadixTabs.Content>
        <RadixTabs.Content value="roles" className="outline-none">
          <RolesTab users={users} onShowUsers={(role) => { setRoleFilter(role); setTab('users') }} />
        </RadixTabs.Content>
        <RadixTabs.Content value="permissions" className="outline-none">
          <PermissionsTab />
        </RadixTabs.Content>
      </RadixTabs.Root>

      <CreateUserDrawer
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(res) => {
          if (res.temporary_password) setCreated(res)
          else toast.success(`${res.user.name} can now sign in as ${res.user.username ?? res.user.email}`)
        }}
      />
      <PasswordDialog result={created} onClose={() => setCreated(null)} />
      <EditAccessDrawer
        user={editUser}
        isSelf={editUser?.email === selfEmail}
        onClose={() => setEditId(null)}
      />
    </div>
  )
}
