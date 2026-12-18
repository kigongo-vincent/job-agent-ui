import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query'
import { http } from '@/lib/api'
import { onboardingKeys } from './keys'
import type { Country, MarketDetection, OnboardingState, RoleSuggestions } from './types'

export const onboardingStateQuery = () =>
  queryOptions({
    queryKey: onboardingKeys.state(),
    queryFn: ({ signal }) => http.get<OnboardingState>('/onboarding', { signal }),
    meta: { persist: true },
  })

export const useOnboardingState = () => useQuery(onboardingStateQuery())

export const useMarketDetection = () =>
  useQuery({
    queryKey: onboardingKeys.marketDetect(),
    queryFn: ({ signal }) =>
      http.get<MarketDetection>('/markets/detect', {
        signal,
        query: {
          tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
          locale: navigator.language,
        },
      }),
    staleTime: Infinity,
  })

export const useCountries = () =>
  useQuery({
    queryKey: onboardingKeys.countries(),
    queryFn: ({ signal }) => http.get<Country[]>('/markets', { signal }),
    staleTime: 60 * 60_000,
    meta: { persist: true },
  })

export const useRoleSuggestions = (q: string) =>
  useQuery({
    queryKey: onboardingKeys.roleSuggestions(q),
    queryFn: ({ signal }) => http.get<RoleSuggestions>('/roles/suggest', { signal, query: { q } }),
    enabled: q.trim().length > 1,
    placeholderData: keepPreviousData,
    staleTime: 10 * 60_000,
  })
