import { useMutation, useQueryClient } from '@tanstack/react-query'
import { authKeys, type GoogleGrants, type Session } from '@/features/auth'
import { pickFromDrive } from '@/features/profile'
import { http } from '@/lib/api'
import { onboardingKeys } from './keys'
import type { AutonomySettings, ManualProfileInput, MarketChoice, OnboardingState, OnboardingStep, Profile, SearchProfileDraft } from './types'

/**
 * Every onboarding write returns the full OnboardingState. We write it straight
 * into the cache, so there's no refetch and the wizard moves on immediately.
 */
function useStateMutation<TVars>(name: string, fn: (vars: TVars) => Promise<OnboardingState>) {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: [...onboardingKeys.all, name],
    mutationFn: fn,
    onSuccess: (state) => qc.setQueryData(onboardingKeys.state(), state),
  })
}

export const useUploadCv = () =>
  useStateMutation('upload-cv', (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return http.post<OnboardingState>('/onboarding/cv', form, {
      timeoutMs: 90_000,
    })
  })

/** Picks a CV in Drive and reads it. Resolves with null when the picker is closed without choosing. */
export function useCvFromDrive() {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: [...onboardingKeys.all, 'drive-cv'],
    mutationFn: async (onPicked: () => void) => {
      const [fileId] = await pickFromDrive({ title: 'Pick your CV', only: 'cv' })
      if (!fileId) return null
      onPicked()
      return http.post<OnboardingState>('/onboarding/cv/drive', { fileId }, { timeoutMs: 120_000 })
    },
    onSuccess: (state) => state && qc.setQueryData(onboardingKeys.state(), state),
  })
}

export const useStartWithoutCv = () => useStateMutation('manual-profile', (input: ManualProfileInput) => http.post<OnboardingState>('/onboarding/manual-profile', input))

export const useSaveProfile = () => useStateMutation('profile', (profile: Profile) => http.put<OnboardingState>('/onboarding/profile', profile))

export const useSaveMarket = () => useStateMutation('market', (market: MarketChoice) => http.put<OnboardingState>('/onboarding/market', market))

export const useSaveSearchProfile = () => useStateMutation('search-profile', (sp: SearchProfileDraft) => http.put<OnboardingState>('/onboarding/search-profile', sp))

export const useSaveAutonomy = () => useStateMutation('autonomy', (a: AutonomySettings) => http.put<OnboardingState>('/onboarding/autonomy', a))

export const useGoToStep = () => useStateMutation('go-to', (step: OnboardingStep) => http.patch<OnboardingState>('/onboarding', { step }))

/**
 * Asks for Google access that sign-in didn't already grant, coming back to
 * `step`. Answers at once, without a trip to Google, when it's all granted.
 */
export function useConnectGoogle(step: OnboardingStep = 'connect') {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: [...onboardingKeys.all, 'connect-google'],
    mutationFn: (scopes: (keyof GoogleGrants)[]) =>
      http.post<{
        redirectUrl: string | null
        grants: GoogleGrants
        state: OnboardingState
      }>('/integrations/google/authorize', {
        scopes,
        returnTo: `${window.location.origin}/onboarding?step=${step}`,
      }),
    onSuccess: ({ redirectUrl, grants, state }) => {
      if (redirectUrl) return window.location.assign(redirectUrl)
      qc.setQueryData(onboardingKeys.state(), state)
      qc.setQueryData<Session | null>(authKeys.session(), (s) => (s ? { ...s, grants } : s))
    },
  })
}

export function useCompleteOnboarding() {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: [...onboardingKeys.all, 'complete'],
    mutationFn: () => http.post<Session>('/onboarding/complete'),
    onSuccess: (session) => {
      qc.setQueryData(authKeys.session(), session)
      qc.removeQueries({ queryKey: onboardingKeys.all })
    },
  })
}
