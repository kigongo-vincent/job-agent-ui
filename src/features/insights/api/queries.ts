import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query'
import { http } from '@/lib/api'
import type { Insights, Period } from './types'

export const insightsKeys = {
  all: ['insights'] as const,
  period: (p: Period) => [...insightsKeys.all, p] as const,
}

export const insightsQuery = (period: Period) =>
  queryOptions({
    queryKey: insightsKeys.period(period),
    queryFn: ({ signal }) => http.get<Insights>('/insights', { query: { period }, signal }),
    // Keep the last period on screen while the next one loads.
    placeholderData: keepPreviousData,
    meta: { persist: true },
  })

export const useInsights = (period: Period) => useQuery(insightsQuery(period))
