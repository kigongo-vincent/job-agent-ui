import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { env } from '@/config/env'
import { http, isApiError } from '@/lib/api'
import { authKeys } from './keys'
import type { Session } from './types'

const fetchSession = async (signal: AbortSignal): Promise<Session | null> => {
  try {
    return await http.get<Session>('/auth/session', {
      signal,
      ignoreUnauthorized: true,
    })
  } catch (e) {
    if (isApiError(e) && e.isUnauthorized) return null // signed out is a state, not an error
    throw e
  }
}

export const sessionQuery = () =>
  queryOptions({
    queryKey: authKeys.session(),
    queryFn: ({ signal }) => fetchSession(signal),
    staleTime: 5 * 60_000,
    meta: { persist: true },
  })

export const useSession = () => useQuery(sessionQuery())

/**
 * Start Google sign-in. Real API: full-page redirect to the Go OAuth flow, which
 * returns to /auth/callback. Mock mode: a dev endpoint signs in instantly.
 */
export function useSignIn() {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: [...authKeys.all, 'sign-in'],
    mutationFn: async () => {
      if (!env.mockApi) {
        const redirect = `${window.location.origin}/auth/callback`
        window.location.assign(`${env.googleAuthUrl}?redirect_uri=${encodeURIComponent(redirect)}`)
        return new Promise<Session>(() => {}) // the page navigates away
      }
      return http.post<Session>('/auth/dev-login')
    },
    onSuccess: (session) => qc.setQueryData(authKeys.session(), session),
  })
}

export function useSignOut() {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: [...authKeys.all, 'sign-out'],
    mutationFn: () => http.post<void>('/auth/logout'),
    onSettled: () => {
      // Drop every cached query (and the persisted copy) for this user.
      qc.clear()
      qc.setQueryData(authKeys.session(), null)
      sessionStorage.clear()
    },
  })
}
