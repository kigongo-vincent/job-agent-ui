import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { env } from '@/config/env'
import { http } from '@/lib/api'
import { authKeys } from './keys'
import type { Session } from './types'

export type RegisterInput = { name: string; email: string; password: string }
export type CredentialsInput = { email: string; password: string }

/** A sign-in form's 401 is a wrong password, not an expired session: keep the global handler out of it. */
const quiet = { ignoreUnauthorized: true }

/** Create an unactivated account; the API emails an activation link. */
export const useRegister = () =>
  useMutation({
    mutationKey: [...authKeys.all, 'register'],
    mutationFn: (input: RegisterInput) => http.post<{ email: string }>('/auth/register', input, quiet),
  })

export function useEmailSignIn() {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: [...authKeys.all, 'email-sign-in'],
    mutationFn: (input: CredentialsInput) => http.post<Session>('/auth/login', input, quiet),
    onSuccess: (session) => qc.setQueryData(authKeys.session(), session),
  })
}

/** Spend the emailed token: activates the account and signs the user in. */
export function useActivate() {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: [...authKeys.all, 'activate'],
    mutationFn: (token: string) => http.post<Session>('/auth/activate', { token }, quiet),
    onSuccess: (session) => qc.setQueryData(authKeys.session(), session),
  })
}

export const useResendActivation = () =>
  useMutation({
    mutationKey: [...authKeys.all, 'resend'],
    mutationFn: (email: string) => http.post<void>('/auth/resend-activation', { email }, quiet),
  })

export const useForgotPassword = () =>
  useMutation({
    mutationKey: [...authKeys.all, 'forgot'],
    mutationFn: (email: string) => http.post<void>('/auth/forgot-password', { email }, quiet),
  })

export const useResetPassword = () =>
  useMutation({
    mutationKey: [...authKeys.all, 'reset'],
    mutationFn: (input: { token: string; password: string }) => http.post<void>('/auth/reset-password', input, quiet),
  })

export type MockEmail = { id: string; to: string; subject: string; kind: 'activate' | 'reset'; link: string; sentAt: number }

/** MOCK ONLY: what the fake backend "sent" to this address. Disabled against the real API. */
export const mockMailboxQuery = (email: string) =>
  queryOptions({
    queryKey: [...authKeys.all, 'mailbox', email],
    queryFn: ({ signal }) => http.get<MockEmail[]>('/dev/mailbox', { query: { email }, signal, ignoreUnauthorized: true }),
    enabled: env.mockApi && !!email,
    staleTime: 0,
  })

export const useMockMailbox = (email: string) => useQuery(mockMailboxQuery(email))
