import type { GoogleGrants } from '@/features/auth'

/** One page of an admin list. */
export type Page<T> = { items: T[]; total: number; page: number; pageSize: number }

export type UserStatus = 'active' | 'pending' | 'suspended'

export type AdminUser = {
  id: string
  name: string
  email: string
  avatarUrl: string | null
  role: 'user' | 'admin'
  status: UserStatus
  provider: 'email' | 'google'
  onboarded: boolean
  grants: GoogleGrants
  applications: number
  createdAt: string
  lastSeenAt: string | null
}

export type AdminUserDetail = AdminUser & {
  headline: string
  location: string
  skills: string[]
  roles: string[]
  autonomy: string
  documents: number
  stages: Record<string, number>
  recentApplications: AdminApplication[]
}

export type UserChange = Partial<{ name: string; role: 'user' | 'admin'; suspended: boolean; activated: boolean }>

export type AdminJob = {
  id: string
  title: string
  companyId: string
  companyName: string
  location: string
  workMode: 'onsite' | 'hybrid' | 'remote'
  salary: string | null
  source: string
  channel: 'email' | 'form' | 'ats'
  applyEmail: string | null
  applyUrl: string | null
  postedAt: string
  deadline: string | null
  summary: string
  skills: string[]
  requirements: string[]
  responsibilities: string[]
  benefits: string[]
  applications: number
  matches: number
}

export type JobInput = Omit<AdminJob, 'id' | 'companyName' | 'postedAt' | 'applications' | 'matches'>

export type AdminCompany = {
  id: string
  name: string
  logo: string | null
  tagline: string
  about: string
  industry: string
  size: string
  founded: number | null
  headquarters: string
  website: string | null
  verified: boolean
  jobs: number
  applications: number
  createdAt: string
}

export type CompanyInput = Omit<AdminCompany, 'id' | 'jobs' | 'applications' | 'createdAt'>

export type AdminApplication = {
  id: string
  title: string
  company: string
  stage: string
  channel: string
  userId: string
  userName: string
  userEmail: string
  createdAt: string
  updatedAt: string
}

export type AdminFeedback = {
  id: string
  kind: string
  message: string
  page: string | null
  userId: string | null
  userName: string | null
  userEmail: string | null
  createdAt: string
}

export type DayCount = { day: string; count: number }
export type LabelCount = { label: string; count: number }

export type AdminOverview = {
  totals: {
    users: number
    newUsers7d: number
    activeUsers7d: number
    onboarded: number
    pending: number
    suspended: number
    googleConnected: number
    jobs: number
    openJobs: number
    companies: number
    applications: number
    applicationsSent: number
    interviews: number
    offers: number
    feedback: number
    feedbackThisWeek: number
  }
  signups: DayCount[]
  applications: DayCount[]
  stages: LabelCount[]
  channels: LabelCount[]
  topCompanies: LabelCount[]
  recentUsers: AdminUser[]
  recentFeedback: AdminFeedback[]
}

export type SystemStatus = {
  version: string
  environment: string
  frontendUrl: string
  storage: string
  google: boolean
  cvParsing: boolean
  queue: { pending: number; failed: number }
  database: { sizeBytes: number; migrations: number }
  checkedAt: string
}

export type UserFilters = { q: string; status: '' | 'active' | 'pending' | 'suspended' | 'admins'; page: number }
export type JobFilters = { q: string; status: '' | 'open' | 'closed'; page: number }
export type ApplicationFilters = { q: string; stage: string; page: number }
export type SearchFilters = { q: string; page: number }

export type CrawlStatus = 'queued' | 'running' | 'cancelling' | 'succeeded' | 'failed' | 'cancelled'

export type CrawlRunSummary = {
  id: string
  source: string
  trigger: 'admin' | 'schedule' | 'command'
  status: CrawlStatus
  found: number
  imported: number
  error: string | null
  lastLine: string
  startedAt: string | null
  finishedAt: string | null
  createdAt: string
}

export type CrawlLogLine = { at: string; text: string; kind?: 'warn' | 'error' | 'success' }

export type CrawlRun = Omit<CrawlRunSummary, 'lastLine'> & { log: CrawlLogLine[] }

export type CrawlSource = {
  name: string
  enabled: boolean
  everyHours: number
  nextRunAt: string | null
  postings: number
  lastRun: CrawlRunSummary | null
}

export type CrawlerState = {
  paused: boolean
  extraTitles: string[]
  searchedTitles: string[]
  sources: CrawlSource[]
  runs: CrawlRunSummary[]
  active: number
  postings: number
  newToday: number
}

export type CrawlerChange = {
  paused?: boolean
  extraTitles?: string[]
  sources?: Record<string, { enabled: boolean; everyHours: number }>
}

export type AIFeatureState = { key: string; label: string; detail: string; enabled: boolean; calls: number; spentMicros: number }

export type AIProviderName = 'anthropic' | 'openai'

export type AIProvider = {
  name: AIProviderName
  baseUrl: string
  model: string
  /** US dollars per million tokens; only used for OpenAI-compatible links. */
  priceInput: number
  priceOutput: number
  keyHint: string
  /** Where the key comes from: saved here, the server's .env, or nowhere. */
  keySource: '' | 'app' | 'env'
  ready: boolean
}

export type AIState = {
  settings: { provider: AIProvider; enabled: boolean; defaultCapCents: number; budgetCents: number; features: AIFeatureState[] }
  month: { spentMicros: number; calls: number; inputTokens: number; outputTokens: number; since: string }
  days: { date: string; spentMicros: number; calls: number }[]
  users: { id: number; name: string; email: string; capCents: number; customCap: boolean; spentMicros: number; calls: number; lastUsedAt: string | null }[]
  calls: { id: string; userName: string | null; feature: string; model: string; inputTokens: number; outputTokens: number; costMicros: number; createdAt: string }[]
}

export type AIChange = {
  provider?: AIProviderName
  baseUrl?: string
  model?: string
  priceInput?: number
  priceOutput?: number
  apiKey?: string
  enabled?: boolean
  defaultCapCents?: number
  budgetCents?: number
  features?: Record<string, boolean>
}

export type AITestResult = { ok: boolean; model: string; latencyMs: number; error?: string }

export type SecretState = {
  name: string
  label: string
  detail: string
  source: '' | 'app' | 'env'
  /** The last characters only; the value itself never leaves the server. */
  hint: string
  custom: boolean
  updatedAt: string | null
}

export type AIModelList = { models: { id: string; name: string }[]; error?: string }
