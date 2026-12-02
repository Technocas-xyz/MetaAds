import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { X, Eye, EyeOff, Info } from 'lucide-react'
import toast from 'react-hot-toast'
import Button from '../../../components/ui/Button'
import { cn } from '../../../lib/utils'
import { ROLES, ROLE_DEFAULTS, normalizePermissions } from '../../../lib/access'
import { apiError, useCreateUser } from '../../../hooks/queries/useUsers'
import { FeatureAccess, RoleSelect, SidePanel } from './accessFields'

const DEFAULT_ROLE = 'viewer'
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x))

/** "Alex Carter" -> "alexcarter" */
const suggestUsername = (name) => name.toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 50)

const INPUT = cn(
  'h-11 w-full rounded-xl border border-border-default bg-white px-3.5 text-sm text-text-primary',
  'placeholder:text-text-tertiary focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30',
  'aria-[invalid=true]:border-danger-500'
)

function Field({ id, label, error, children }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-text-primary">
        {label} <span className="text-danger-600" aria-hidden="true">*</span>
      </label>
      {children}
      {error && <p id={`${id}-error`} className="mt-1 text-xs text-danger-600">{error}</p>}
    </div>
  )
}

function validate(form) {
  const errors = {}
  if (!form.name.trim()) errors.name = 'Full name is required'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = 'Enter a valid email'
  if (!/^[A-Za-z0-9._-]{3,50}$/.test(form.username.trim())) {
    errors.username = '3–50 letters, numbers, dots, dashes or underscores'
  }
  if (form.password.length < 8) errors.password = 'At least 8 characters'
  return errors
}

function CreateBody({ onClose, onCreated }) {
  const create = useCreateUser()
  const [form, setForm] = useState({ name: '', email: '', username: '', password: '' })
  const [usernameTouched, setUsernameTouched] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [role, setRole] = useState(DEFAULT_ROLE)
  const [perms, setPerms] = useState(ROLE_DEFAULTS[DEFAULT_ROLE])
  const [errors, setErrors] = useState({})
  const isAdmin = role === 'admin'
  const roleInfo = ROLES.find((r) => r.value === role)

  const set = (key) => (e) => {
    const value = e.target.value
    setForm((f) => ({
      ...f,
      [key]: value,
      // Suggest a username from the name until the admin types their own.
      ...(key === 'name' && !usernameTouched ? { username: suggestUsername(value) } : {}),
    }))
    if (key === 'username') setUsernameTouched(true)
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }))
  }

  const changeRole = (next) => {
    setRole(next)
    setPerms(ROLE_DEFAULTS[next])
  }

  const submit = async (e) => {
    e.preventDefault()
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length) return

    const body = {
      name: form.name.trim(),
      email: form.email.trim(),
      username: form.username.trim().toLowerCase(),
      password: form.password,
      role,
    }
    if (!isAdmin) {
      const list = normalizePermissions(perms)
      if (!sameSet(list, ROLE_DEFAULTS[role])) body.permissions = list
    }
    try {
      const res = await create.mutateAsync(body)
      onCreated(res)
      onClose()
    } catch (err) {
      const msg = apiError(err, 'Could not create user')
      if (/username/i.test(msg)) setErrors({ username: msg })
      else if (/email/i.test(msg)) setErrors({ email: msg })
      else toast.error(msg)
    }
  }

  const aria = (key) => ({
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': errors[key] ? `cu-${key}-error` : undefined,
  })

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-start justify-between gap-3 px-6 pb-4 pt-6">
        <div>
          <Dialog.Title className="text-xl font-bold text-text-primary">Create User</Dialog.Title>
          <Dialog.Description className="mt-1 text-[13px] text-text-secondary">
            Add a new user, set their role, and choose feature access.
          </Dialog.Description>
        </div>
        <Dialog.Close aria-label="Close" className="rounded-md p-1 text-text-secondary hover:bg-slate-100 hover:text-text-primary">
          <X size={20} aria-hidden="true" />
        </Dialog.Close>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto border-t border-border-default px-6 py-5">
        <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
          <Field id="cu-name" label="Full Name" error={errors.name}>
            <input id="cu-name" value={form.name} onChange={set('name')} placeholder="Alex Carter"
              autoComplete="off" autoFocus className={INPUT} {...aria('name')} />
          </Field>
          <Field id="cu-email" label="Email" error={errors.email}>
            <input id="cu-email" type="email" value={form.email} onChange={set('email')} placeholder="alex@decoinks.com"
              autoComplete="off" className={INPUT} {...aria('email')} />
          </Field>
          <Field id="cu-username" label="Username" error={errors.username}>
            <input id="cu-username" value={form.username} onChange={set('username')} placeholder="alexcarter"
              autoComplete="off" spellCheck={false} className={INPUT} {...aria('username')} />
          </Field>
          <Field id="cu-password" label="Password" error={errors.password}>
            <div className="relative">
              <input id="cu-password" type={showPassword ? 'text' : 'password'} value={form.password}
                onChange={set('password')} placeholder="Min. 8 characters" autoComplete="new-password"
                className={cn(INPUT, 'pr-10')} {...aria('password')} />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-text-secondary hover:text-text-primary"
              >
                {showPassword ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />}
              </button>
            </div>
          </Field>
        </div>

        <div>
          <label htmlFor="cu-role" className="mb-1.5 block text-sm font-semibold text-text-primary">
            Role <span className="text-danger-600" aria-hidden="true">*</span>
          </label>
          <RoleSelect id="cu-role" value={role} onChange={changeRole} />
          <div className="mt-3 flex items-start gap-3 rounded-xl bg-primary-50/70 px-4 py-3">
            <Info size={18} className="mt-0.5 shrink-0 text-primary-600" aria-hidden="true" />
            <div>
              <p className="text-[13px] font-semibold text-text-primary">{roleInfo.label}</p>
              <p className="mt-0.5 text-xs text-text-secondary">{roleInfo.description}</p>
            </div>
          </div>
        </div>

        <FeatureAccess
          perms={perms}
          setPerms={setPerms}
          isAdmin={isAdmin}
          subtitle="Customize what this user can access."
        />
      </div>

      <div className="flex justify-end gap-3 border-t border-border-default px-6 py-4">
        <Dialog.Close asChild>
          <Button type="button" size="lg" variant="outline" className="px-6">Cancel</Button>
        </Dialog.Close>
        <Button type="submit" size="lg" loading={create.isPending} className="px-6 font-semibold">
          Create User
        </Button>
      </div>
    </form>
  )
}

/** Right-hand panel for adding a user with username, password, role and access. */
export default function CreateUserDrawer({ open, onClose, onCreated }) {
  return (
    <SidePanel open={open} onClose={onClose}>
      {open && <CreateBody onClose={onClose} onCreated={onCreated} />}
    </SidePanel>
  )
}
