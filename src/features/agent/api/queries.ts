import { queryOptions, useQuery, type QueryClient } from '@tanstack/react-query'
import { http } from '@/lib/api/http'
import type { AgentActivity } from './types'

export const agentKeys = {
  all: ['agent'] as const,
  activities: () => [...agentKeys.all, 'activities'] as const,
}

/** Filled by the live stream; the fetch is only the first paint and a fallback. */
export const activitiesQuery = () =>
  queryOptions({
    queryKey: agentKeys.activities(),
    queryFn: ({ signal }) => http.get<AgentActivity[]>('/agent/activities', { signal }),
    staleTime: Infinity,
  })

export const useActivities = () => useQuery(activitiesQuery())

/** Newest first, one entry per activity. */
export function upsertActivity(qc: QueryClient, next: AgentActivity) {
  qc.setQueryData<AgentActivity[]>(agentKeys.activities(), (list = []) => {
    const rest = list.filter((a) => a.id !== next.id)
    return [next, ...rest].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 30)
  })
}
