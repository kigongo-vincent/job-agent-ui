import { keepPreviousData, queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { http } from '@/lib/api'
import type {
  AIModelList,
  AIProviderName,
  AdminApplication,
  AdminCompany,
  AdminFeedback,
  AdminJob,
  AdminOverview,
  AdminUser,
  AdminUserDetail,
  ApplicationFilters,
  AIChange,
  AIState,
  AITestResult,
  CompanyInput,
  CrawlerChange,
  CrawlerState,
  CrawlRun,
  CrawlRunSummary,
  JobFilters,
  JobInput,
  Page,
  SearchFilters,
  SecretState,
  SystemStatus,
  UserChange,
  UserFilters,
} from './types'

/** Every admin cache entry lives under ['admin', ...], apart from the user's own data. */
export const adminKeys = {
  all: ['admin'] as const,
  overview: (days: number) => [...adminKeys.all, 'overview', days] as const,
  system: () => [...adminKeys.all, 'system'] as const,
  users: () => [...adminKeys.all, 'users'] as const,
  userList: (f: UserFilters) => [...adminKeys.users(), 'list', f] as const,
  user: (id: string) => [...adminKeys.users(), 'detail', id] as const,
  jobs: () => [...adminKeys.all, 'jobs'] as const,
  jobList: (f: JobFilters) => [...adminKeys.jobs(), f] as const,
  companies: () => [...adminKeys.all, 'companies'] as const,
  companyList: (f: SearchFilters) => [...adminKeys.companies(), f] as const,
  applications: (f: ApplicationFilters) => [...adminKeys.all, 'applications', f] as const,
  feedback: () => [...adminKeys.all, 'feedback'] as const,
  feedbackList: (f: SearchFilters) => [...adminKeys.feedback(), f] as const,
  crawler: () => [...adminKeys.all, 'crawler'] as const,
  ai: () => [...adminKeys.all, 'ai'] as const,
  aiModels: (provider: string, baseUrl: string, keyTag: string) => [...adminKeys.ai(), 'models', provider, baseUrl, keyTag] as const,
  secrets: () => [...adminKeys.all, 'secrets'] as const,
  crawlRun: (id: string) => [...adminKeys.crawler(), 'run', id] as const,
}

export const overviewQuery = (days = 30) =>
  queryOptions({ queryKey: adminKeys.overview(days), queryFn: ({ signal }) => http.get<AdminOverview>('/admin/overview', { signal, query: { days } }), placeholderData: keepPreviousData })
export const systemQuery = () => queryOptions({ queryKey: adminKeys.system(), queryFn: ({ signal }) => http.get<SystemStatus>('/admin/system', { signal }) })
export const usersQuery = (f: UserFilters) =>
  queryOptions({ queryKey: adminKeys.userList(f), queryFn: ({ signal }) => http.get<Page<AdminUser>>('/admin/users', { signal, query: f }), placeholderData: keepPreviousData })
export const userQuery = (id: string) => queryOptions({ queryKey: adminKeys.user(id), queryFn: ({ signal }) => http.get<AdminUserDetail>(`/admin/users/${id}`, { signal }) })
export const jobsQuery = (f: JobFilters) =>
  queryOptions({ queryKey: adminKeys.jobList(f), queryFn: ({ signal }) => http.get<Page<AdminJob>>('/admin/jobs', { signal, query: f }), placeholderData: keepPreviousData })
export const companiesQuery = (f: SearchFilters) =>
  queryOptions({ queryKey: adminKeys.companyList(f), queryFn: ({ signal }) => http.get<Page<AdminCompany>>('/admin/companies', { signal, query: f }), placeholderData: keepPreviousData })
export const applicationsQuery = (f: ApplicationFilters) =>
  queryOptions({ queryKey: adminKeys.applications(f), queryFn: ({ signal }) => http.get<Page<AdminApplication>>('/admin/applications', { signal, query: f }), placeholderData: keepPreviousData })
export const feedbackQuery = (f: SearchFilters) =>
  queryOptions({ queryKey: adminKeys.feedbackList(f), queryFn: ({ signal }) => http.get<Page<AdminFeedback>>('/admin/feedback', { signal, query: f }), placeholderData: keepPreviousData })

export const useOverview = (days: number) => useQuery(overviewQuery(days))
export const useSystem = () => useQuery(systemQuery())
export const useUsers = (f: UserFilters) => useQuery(usersQuery(f))
export const useUser = (id: string | null) => useQuery({ ...userQuery(id ?? ''), enabled: !!id })
export const useJobs = (f: JobFilters) => useQuery(jobsQuery(f))
export const useCompanies = (f: SearchFilters) => useQuery(companiesQuery(f))
export const useApplications = (f: ApplicationFilters) => useQuery(applicationsQuery(f))
export const useFeedback = (f: SearchFilters) => useQuery(feedbackQuery(f))

/** Mutations refresh the lists they touch and the overview counts. */
function useAdminMutation<V, R>(fn: (v: V) => Promise<R>, touches: readonly unknown[][]) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () =>
      Promise.all([...touches, [...adminKeys.all, 'overview']].map((queryKey) => qc.invalidateQueries({ queryKey }))),
  })
}

export const useUpdateUser = () => useAdminMutation(({ id, ...change }: UserChange & { id: string }) => http.patch<AdminUser>(`/admin/users/${id}`, change), [[...adminKeys.users()]])
export const useDeleteUser = () => useAdminMutation((id: string) => http.delete<void>(`/admin/users/${id}`), [[...adminKeys.users()]])
export const useSendAccountEmail = () =>
  useMutation({ mutationFn: ({ id, kind }: { id: string; kind: 'activation' | 'reset' }) => http.post<{ email: string }>(`/admin/users/${id}/emails`, { kind }) })

export const useSaveJob = () =>
  useAdminMutation(({ id, ...job }: JobInput & { id?: string }) => (id ? http.put<AdminJob>(`/admin/jobs/${id}`, job) : http.post<AdminJob>('/admin/jobs', job)), [[...adminKeys.jobs()], [...adminKeys.companies()]])
export const useDeleteJob = () => useAdminMutation((id: string) => http.delete<void>(`/admin/jobs/${id}`), [[...adminKeys.jobs()], [...adminKeys.companies()]])

export const useSaveCompany = () =>
  useAdminMutation(
    ({ id, ...company }: CompanyInput & { id?: string }) => (id ? http.put<AdminCompany>(`/admin/companies/${id}`, company) : http.post<AdminCompany>('/admin/companies', company)),
    [[...adminKeys.companies()], [...adminKeys.jobs()]],
  )
export const useDeleteCompany = () => useAdminMutation((id: string) => http.delete<void>(`/admin/companies/${id}`), [[...adminKeys.companies()]])

export const useDeleteFeedback = () => useAdminMutation((id: string) => http.delete<void>(`/admin/feedback/${id}`), [[...adminKeys.feedback()]])

const isActive = (status: string) => status === 'queued' || status === 'running' || status === 'cancelling'

/** Polls fast while a run is going, so the console follows it live. */
export const crawlerQuery = () =>
  queryOptions({
    queryKey: adminKeys.crawler(),
    queryFn: ({ signal }) => http.get<CrawlerState>('/admin/crawler', { signal }),
    refetchInterval: (q) => (q.state.data?.active ? 1500 : 15_000),
  })
export const useCrawler = () => useQuery(crawlerQuery())
export const useCrawlRun = (id: string | null) =>
  useQuery({
    queryKey: adminKeys.crawlRun(id ?? ''),
    queryFn: ({ signal }) => http.get<CrawlRun>(`/admin/crawler/runs/${id}`, { signal }),
    enabled: !!id,
    refetchInterval: (q) => (q.state.data && isActive(q.state.data.status) ? 1000 : false),
  })

function useCrawlerMutation<V, R>(fn: (v: V) => Promise<R>) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSettled: () => qc.invalidateQueries({ queryKey: adminKeys.crawler() }) })
}
export const useUpdateCrawler = () => useCrawlerMutation((change: CrawlerChange) => http.patch<CrawlerState>('/admin/crawler', change))
export const useStartCrawl = () => useCrawlerMutation((source: string) => http.post<CrawlRunSummary[]>('/admin/crawler/runs', { source }))
export const useStopCrawl = () => useCrawlerMutation((id: string) => http.delete<CrawlRun>(`/admin/crawler/runs/${id}`))

export const aiQuery = () => queryOptions({ queryKey: adminKeys.ai(), queryFn: ({ signal }) => http.get<AIState>('/admin/ai', { signal }), refetchInterval: 30_000 })
export const useAI = () => useQuery(aiQuery())
export const useUpdateAI = () => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (change: AIChange) => http.patch<AIState>('/admin/ai', change), onSuccess: (state) => qc.setQueryData(adminKeys.ai(), state) })
}
/**
 * Models a provider link offers. The typed key goes in the request body only; the cache key
 * carries a tag for it so a new key refetches without the key itself sitting in the cache.
 */
export const useAIModels = ({ provider, baseUrl, apiKey, enabled }: { provider: AIProviderName; baseUrl: string; apiKey: string; enabled: boolean }) =>
  useQuery({
    queryKey: adminKeys.aiModels(provider, baseUrl, apiKey ? `typed:${apiKey.length}:${apiKey.slice(-4)}` : 'saved'),
    queryFn: ({ signal }) => http.post<AIModelList>('/admin/ai/models', { provider, baseUrl, ...(apiKey ? { apiKey } : {}) }, { signal }),
    enabled,
    staleTime: 5 * 60_000,
    retry: false,
  })

export const useTestAI = () => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: () => http.post<AITestResult>('/admin/ai/test'), onSettled: () => qc.invalidateQueries({ queryKey: adminKeys.ai() }) })
}

export const secretsQuery = () => queryOptions({ queryKey: adminKeys.secrets(), queryFn: ({ signal }) => http.get<SecretState[]>('/admin/secrets', { signal }) })
export const useSecrets = () => useQuery(secretsQuery())
const useSecretMutation = <V,>(fn: (v: V) => Promise<SecretState[]>) => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (list) => {
      qc.setQueryData(adminKeys.secrets(), list)
      qc.invalidateQueries({ queryKey: adminKeys.ai() })
    },
  })
}
export const useSaveSecret = () => useSecretMutation(({ name, value }: { name: string; value: string }) => http.put<SecretState[]>(`/admin/secrets/${encodeURIComponent(name)}`, { value }))
export const useForgetSecret = () => useSecretMutation((name: string) => http.delete<SecretState[]>(`/admin/secrets/${encodeURIComponent(name)}`))

export const useSetAICap = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, capCents }: { id: number; capCents: number | null }) => http.patch<{ capCents: number | null }>(`/admin/ai/users/${id}`, { capCents }),
    onSettled: () => qc.invalidateQueries({ queryKey: adminKeys.ai() }),
  })
}
