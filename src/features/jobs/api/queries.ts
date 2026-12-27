import { infiniteQueryOptions, keepPreviousData, queryOptions, useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query'
import { pipelineKeys } from '@/features/pipeline'
import { http } from '@/lib/api'
import type { Job, JobDetail, JobPatch, JobSearch, JobsFilter, JobsPage } from './types'
import { EMPTY_SEARCH } from './types'

export const jobsKeys = {
  all: ['jobs'] as const,
  list: (filter: JobsFilter, search: JobSearch) => [...jobsKeys.all, 'list', filter, search] as const,
  detail: (id: string) => [...jobsKeys.all, 'detail', id] as const,
}

const PAGE_SIZE = 10

export const jobsQuery = (filter: JobsFilter, search: JobSearch = EMPTY_SEARCH) =>
  infiniteQueryOptions({
    queryKey: jobsKeys.list(filter, search),
    queryFn: ({ signal, pageParam }) =>
      http.get<JobsPage>('/jobs', {
        query: {
          filter,
          cursor: pageParam,
          limit: PAGE_SIZE,
          q: search.q.trim(),
          workModes: search.workModes.join(','),
          ways: search.ways.join(','),
          minScore: search.minScore || undefined,
          posted: search.posted === 'any' ? undefined : search.posted,
          salaryListed: search.salaryListed || undefined,
          closingSoon: search.closingSoon || undefined,
          showApplied: search.showApplied || undefined,
          sort: search.sort === 'fit' ? undefined : search.sort,
        },
        signal,
      }),
    initialPageParam: '',
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    // Keep the current results on screen while a new search loads.
    placeholderData: keepPreviousData,
    meta: { persist: true },
  })

/** Infinite list: pages load as the user scrolls (see the sentinel on the Jobs page). */
export const useJobs = (filter: JobsFilter, search: JobSearch) => useInfiniteQuery(jobsQuery(filter, search))

export const jobDetailQuery = (id: string) =>
  queryOptions({
    queryKey: jobsKeys.detail(id),
    queryFn: ({ signal }) => http.get<JobDetail>(`/jobs/${id}`, { signal }),
    staleTime: 5 * 60_000,
  })

export const useJobDetail = (id: string | null) => useQuery({ ...jobDetailQuery(id ?? ''), enabled: !!id })

/** Writes the updated job into every cached list, so the change shows at once. */
function useWriteJob() {
  const qc = useQueryClient()
  return (job: Job) => {
    qc.setQueriesData<InfiniteData<JobsPage>>({ queryKey: [...jobsKeys.all, 'list'] }, (data) =>
      data
        ? {
            ...data,
            pages: data.pages.map((p) => ({
              ...p,
              items: p.items.map((j) => (j.id === job.id ? job : j)),
            })),
          }
        : data,
    )
    qc.setQueryData<JobDetail>(jobsKeys.detail(job.id), (d) => (d ? { ...d, ...job } : d))
    // Counts and filters (e.g. "New") may have changed.
    void qc.invalidateQueries({ queryKey: jobsKeys.all })
  }
}

export function useUpdateJob() {
  const writeJob = useWriteJob()
  return useMutation({
    mutationKey: [...jobsKeys.all, 'update'],
    mutationFn: ({ id, patch }: { id: string; patch: JobPatch }) => http.patch<Job>(`/jobs/${id}`, patch),
    onSuccess: writeJob,
  })
}

/** Hand the job to the agent: it becomes an application (sent, or a draft if anything is missing). */
export function useApplyToJob() {
  const qc = useQueryClient()
  const writeJob = useWriteJob()
  return useMutation({
    mutationKey: [...jobsKeys.all, 'apply'],
    mutationFn: (id: string) => http.post<Job>(`/jobs/${id}/apply`),
    onSuccess: (job) => {
      writeJob(job)
      void qc.invalidateQueries({ queryKey: pipelineKeys.all })
    },
  })
}

/** Undo an apply (from the toast): the job returns to the list, its application is removed. */
export function useUnapplyJob() {
  const qc = useQueryClient()
  const writeJob = useWriteJob()
  return useMutation({
    mutationKey: [...jobsKeys.all, 'unapply'],
    mutationFn: (id: string) => http.delete<Job>(`/jobs/${id}/apply`),
    onSuccess: (job) => {
      writeJob(job)
      void qc.invalidateQueries({ queryKey: pipelineKeys.all })
    },
  })
}

/** Ask the agent to search the web for jobs now. It runs in the background; progress streams to the agent dock. */
export function useWebSearch() {
  return useMutation({
    mutationKey: [...jobsKeys.all, 'web-search'],
    mutationFn: () => http.post<{ queued: boolean }>('/jobs/web-search'),
  })
}
