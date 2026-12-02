import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import toast from 'react-hot-toast'
import Button from '../../../components/ui/Button'
import { MODULES, ROLE_DEFAULTS, normalizePermissions } from '../../../lib/access'
import { apiError, useUpdateUser } from '../../../hooks/queries/useUsers'
import { Avatar, StatusPill } from './userBits'
import { FeatureAccess, RoleSelect, SidePanel } from './accessFields'

const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x))

function DrawerBody({ user, isSelf, onClose }) {
  const update = useUpdateUser()
  const [role, setRole] = useState(user.role)
  const [perms, setPerms] = useState(() => user.permissions)
  const isAdmin = role === 'admin'
  const changeRole = (next) => {
    setRole(next)
    // Picking a role starts from that role's defaults; tweak from there.
    setPerms(ROLE_DEFAULTS[next])
  }

  const dirty = role !== user.role || (!isAdmin && !sameSet(perms, user.permissions))

  const save = async () => {
    const body = { id: user.id, role }
    if (!isAdmin) {
      const list = normalizePermissions(perms)
      if (sameSet(list, ROLE_DEFAULTS[role])) body.reset_permissions = true
      else body.permissions = list
    }
    try {
      await update.mutateAsync(body)
      toast.success(`Access updated for ${user.name}`)
      onClose()
    } catch (e) {
      toast.error(apiError(e, 'Could not save changes'))
    }
  }

  return (
    <>
      <div className="flex items-start justify-between gap-3 px-6 pb-4 pt-6">
        <div>
          <Dialog.Title className="text-xl font-bold text-text-primary">Edit User Access</Dialog.Title>
          <Dialog.Description className="mt-1 text-[13px] text-text-secondary">
            Update user role and choose which features they can access.
          </Dialog.Description>
        </div>
        <Dialog.Close aria-label="Close" className="rounded-md p-1 text-text-secondary hover:bg-slate-100 hover:text-text-primary">
          <X size={20} aria-hidden="true" />
        </Dialog.Close>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto border-t border-border-default px-6 py-5">
        {/* User */}
        <div className="flex items-center gap-3.5">
          <Avatar user={{ ...user, role }} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-bold text-text-primary">{user.name}</p>
            <p className="truncate text-[13px] text-text-secondary">{user.email}</p>
          </div>
          <StatusPill active={user.is_active} />
        </div>

        {/* Role */}
        <div>
          <p className="mb-1.5 text-sm font-semibold text-text-primary">Role</p>
          <RoleSelect value={role} onChange={changeRole} disabled={isSelf && user.role === 'admin'} />
        </div>

        <FeatureAccess
          perms={perms}
          setPerms={setPerms}
          isAdmin={isAdmin}
          subtitle="Select the specific modules and actions this user can access."
          initialOpen={MODULES
            .filter((m) => m.actions.length > 1 && user.permissions.some((p) => p.startsWith(`${m.key}.`)))
            .map((m) => m.key)}
        />
      </div>

      <div className="flex justify-end gap-3 border-t border-border-default px-6 py-4">
        <Dialog.Close asChild>
          <Button size="lg" variant="outline" className="px-6">Cancel</Button>
        </Dialog.Close>
        <Button size="lg" onClick={save} loading={update.isPending} disabled={!dirty} className="px-6 font-semibold">
          Save Changes
        </Button>
      </div>
    </>
  )
}

/** Right-hand panel for changing one user's role and feature access. */
export default function EditAccessDrawer({ user, isSelf, onClose }) {
  return (
    <SidePanel open={!!user} onClose={onClose}>
      {user && <DrawerBody key={user.id} user={user} isSelf={isSelf} onClose={onClose} />}
    </SidePanel>
  )
}
