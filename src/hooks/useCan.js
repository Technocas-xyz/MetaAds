import useAuthStore from '../store/useAuthStore'
import { can } from '../lib/access'

/** Whether the signed-in user may do `perm` ("module.action"). */
export default function useCan(perm) {
  const user = useAuthStore((s) => s.user)
  return can(user, perm)
}
