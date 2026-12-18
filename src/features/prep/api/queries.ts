import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { http } from '@/lib/api'
import type { NewStory, PrepOverview } from './types'

export const prepKeys = {
  all: ['prep'] as const,
  overview: () => [...prepKeys.all, 'overview'] as const,
}

export const prepQuery = () =>
  queryOptions({
    queryKey: prepKeys.overview(),
    queryFn: ({ signal }) => http.get<PrepOverview>('/prep', { signal }),
    meta: { persist: true },
  })

export const usePrep = () => useQuery(prepQuery())

/** Every prep write returns the whole overview; it goes straight into the cache. */
function usePrepMutation<T>(name: string, fn: (vars: T) => Promise<PrepOverview>) {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: [...prepKeys.all, name],
    mutationFn: fn,
    onSuccess: (data) => qc.setQueryData(prepKeys.overview(), data),
  })
}

export const useToggleChecklist = () =>
  usePrepMutation('checklist', ({ interviewId, itemId, done }: { interviewId: string; itemId: string; done: boolean }) => http.patch<PrepOverview>(`/prep/interviews/${interviewId}/checklist/${itemId}`, { done }))

export const useToggleTopic = () => usePrepMutation('topic', ({ id, done }: { id: string; done: boolean }) => http.patch<PrepOverview>(`/prep/topics/${id}`, { done }))

export const useAddStory = () => usePrepMutation('add-story', (story: NewStory) => http.post<PrepOverview>('/prep/stories', story))

export const useUpdateStory = () => usePrepMutation('update-story', ({ id, ...story }: NewStory & { id: string }) => http.put<PrepOverview>(`/prep/stories/${id}`, story))

export const useDeleteStory = () => usePrepMutation('delete-story', (id: string) => http.delete<PrepOverview>(`/prep/stories/${id}`))

export const useAddTopic = () => usePrepMutation('add-topic', (label: string) => http.post<PrepOverview>('/prep/topics', { label }))

export const useDeleteTopic = () => usePrepMutation('delete-topic', (id: string) => http.delete<PrepOverview>(`/prep/topics/${id}`))

export const useDeleteInterview = () => usePrepMutation('delete-interview', (id: string) => http.delete<PrepOverview>(`/prep/interviews/${id}`))
