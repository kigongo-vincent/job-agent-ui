import { queryOptions, useQuery } from '@tanstack/react-query'
import { http } from '@/lib/api'
import type { HomeSummary } from './types'

export const homeKeys = {
  all: ['home'] as const,
  summary: () => [...homeKeys.all, 'summary'] as const,
}

export const homeSummaryQuery = () =>
  queryOptions({
    queryKey: homeKeys.summary(),
    queryFn: ({ signal }) => http.get<HomeSummary>('/home/summary', { signal }),
    refetchInterval: (q) => (q.state.data?.agent.status === 'warming_up' ? 5_000 : 60_000),
    meta: { persist: true },
  })

export const useHomeSummary = () => useQuery(homeSummaryQuery())
