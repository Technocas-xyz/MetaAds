import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { USE_MOCKS } from '../../api/transport'
import {
  createUser, deleteUser, getMe, listUsers, resetUserPassword, updateUser,
} from '../../api/users'
import useAuthStore from '../../store/useAuthStore'

/** Readable message from an API error (FastAPI puts it in `detail`). */
export function apiError(e, fallback = 'Something went wrong') {
  const d = e?.response?.data?.detail
  if (typeof d === 'string') return d
  if (Array.isArray(d) && d[0]?.msg) return d[0].msg
  return e?.message || fallback
}

export function useUsers() {
  return useQuery({ queryKey: ['users'], queryFn: listUsers })
}

function useUsersMutation(fn) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  })
}

export const useCreateUser = () => useUsersMutation(createUser)
export const useUpdateUser = () => useUsersMutation(({ id, ...body }) => updateUser(id, body))
export const useResetUserPassword = () => useUsersMutation(resetUserPassword)
export const useDeleteUser = () => useUsersMutation(deleteUser)

/**
 * Keep the signed-in user's role and feature access fresh: an admin may have
 * changed them since login. Real backend only (mock users never change).
 */
export function useRefreshCurrentUser() {
  const token = useAuthStore((s) => s.token)
  const setUser = useAuthStore((s) => s.setUser)
  const { data } = useQuery({
    queryKey: ['auth', 'me', token],
    queryFn: getMe,
    enabled: !!token && !USE_MOCKS,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  })
  useEffect(() => {
    if (data) setUser(data)
  }, [data, setUser])
}
