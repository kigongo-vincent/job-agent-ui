import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { authKeys, type GoogleGrants, type Session } from '@/features/auth'
import { http } from '@/lib/api'
import type { Settings } from './types'

export const settingsKeys = {
  all: ['settings'] as const,
  current: () => [...settingsKeys.all, 'current'] as const,
  ai: () => [...settingsKeys.all, 'ai'] as const,
}

export const settingsQuery = () =>
  queryOptions({
    queryKey: settingsKeys.current(),
    queryFn: ({ signal }) => http.get<Settings>('/settings', { signal }),
    meta: { persist: true },
  })

export const useSettings = () => useQuery(settingsQuery())

/** Saves the whole settings object; the screen updates before the server answers. */
export function useSaveSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: [...settingsKeys.all, 'save'],
    mutationFn: (s: Settings) => http.put<Settings>('/settings', s),
    onMutate: async (s) => {
      await qc.cancelQueries({ queryKey: settingsKeys.current() })
      const before = qc.getQueryData<Settings>(settingsKeys.current())
      qc.setQueryData(settingsKeys.current(), s)
      return { before }
    },
    onError: (_e, _v, ctx) => qc.setQueryData(settingsKeys.current(), ctx?.before),
    onSuccess: (s) => qc.setQueryData(settingsKeys.current(), s),
  })
}

/** Grant more Google scopes. The real API returns a consent URL; mock mode grants at once. */
export function useConnectGoogle() {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: [...settingsKeys.all, 'connect-google'],
    mutationFn: (scopes: (keyof GoogleGrants)[]) =>
      http.post<{ redirectUrl: string | null; grants: GoogleGrants }>('/integrations/google/authorize', {
        scopes,
        returnTo: `${window.location.origin}/settings`,
      }),
    onSuccess: ({ redirectUrl, grants }) => {
      if (redirectUrl) return window.location.assign(redirectUrl)
      qc.setQueryData<Session | null>(authKeys.session(), (s) => (s ? { ...s, grants } : s))
    },
  })
}

/** Show a change on screen without saving it (e.g. while a slider is dragged). */
export function usePreviewSettings() {
  const qc = useQueryClient()
  return (s: Settings) => qc.setQueryData(settingsKeys.current(), s)
}

/** Remove Google scopes. */
export function useRevokeGoogle() {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: [...settingsKeys.all, 'revoke-google'],
    mutationFn: (scopes: (keyof GoogleGrants)[]) =>
      http.post<{ grants: GoogleGrants }>('/integrations/google/revoke', {
        scopes,
      }),
    onSuccess: ({ grants }) => qc.setQueryData<Session | null>(authKeys.session(), (s) => (s ? { ...s, grants } : s)),
  })
}

/** Delete the account and everything in it; the caller signs the user out. */
export function useDeleteAccount() {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: [...settingsKeys.all, 'delete-account'],
    mutationFn: () => http.delete<void>('/account'),
    onSuccess: () => {
      qc.clear()
      qc.setQueryData(authKeys.session(), null)
    },
  })
}

/** Sends a test email from the user's own Gmail. Defaults to their own address. */
export const useSendTestEmail = () =>
  useMutation({ mutationFn: (to?: string) => http.post<{ id: string; to: string }>('/integrations/google/test-email', to ? { to } : {}) })

/** Puts a 30-minute test event on the user's calendar and emails the invites. */
export const useSendTestInvite = () =>
  useMutation({ mutationFn: (invite?: string) => http.post<{ link: string; startsAt: string; attendees: string[] }>('/integrations/google/test-event', invite ? { invite } : {}) })

export type AIUsage = { enabled: boolean; capCents: number; spentCents: number; resetsAt: string }
export const useAIUsage = () => useQuery({ queryKey: settingsKeys.ai(), queryFn: ({ signal }) => http.get<AIUsage>('/ai/usage', { signal }) })
