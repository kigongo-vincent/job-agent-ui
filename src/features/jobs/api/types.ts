import type { AdvertSection, Ease, Way } from '@/shared/ui'

export type JobChannel = 'email' | 'form' | 'ats'
export type JobState = 'new' | 'saved' | 'applied' | 'skipped'
export type JobFeedback = 'up' | 'down' | null
export type JobsFilter = 'all' | 'new' | 'saved' | 'flagged'

/** One thing compared between the job and the profile. "unknown" means the advert doesn't say. */
export type JobCheck = { name: string; answer: 'yes' | 'partly' | 'no' | 'unknown'; text: string }

/** A discovered job with its explainable match score (SRS F7, F8). */
export type Job = {
  id: string
  title: string
  company: string
  /** Company logo URL; null shows the company's initials. */
  companyLogo: string | null
  location: string
  workMode: 'onsite' | 'hybrid' | 'remote'
  salary: string | null
  source: string
  channel: JobChannel
  postedAt: string
  deadline: string | null
  /** 0–100 */
  score: number
  matched: string[]
  missing: string[]
  rationale: string
  /** What was compared to reach the score. */
  checks: JobCheck[]
  /** Why the user can't get this job or said they don't want it; null when nothing rules it out. */
  blocker: string | null
  /** How the employer wants applications; empty when the advert doesn't say. */
  applyBy: 'email' | 'site' | 'hand' | ''
  /** What applying takes. */
  ease?: Ease
  /** Scam or quality warnings. A flagged job is never auto-applied to. */
  flags: string[]
  state: JobState
  feedback: JobFeedback
}

/** GET /jobs?cursor=&limit= : one page. nextCursor is null on the last page. */
export type JobsPage = {
  items: Job[]
  counts: Record<JobsFilter, number>
  nextCursor: string | null
}

/** PATCH /jobs/:id */
export type JobPatch = { state?: JobState; feedback?: JobFeedback }

export type PostedWithin = 'any' | '1d' | '7d' | '30d'

export type JobSort = 'fit' | 'newest' | 'closing' | 'company'

/** Search and drawer filters. Sent as query params; empty values are left out. */
export type JobSearch = {
  q: string
  workModes: Job['workMode'][]
  /** How they're applied to. */
  ways: Way[]
  /** Minimum fit score: 0 any, 55 partial, 70 good, 85 great. */
  minScore: number
  posted: PostedWithin
  salaryListed: boolean
  closingSoon: boolean
  /** Jobs already applied to are left out unless this is on. */
  showApplied: boolean
  sort: JobSort
}

export const EMPTY_SEARCH: JobSearch = {
  q: '',
  workModes: [],
  ways: [],
  minScore: 0,
  posted: 'any',
  salaryListed: false,
  closingSoon: false,
  showApplied: false,
  sort: 'fit',
}

/** Company profile shown on the job's Company tab (SRS F43). */
export type Company = {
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
  /** Median days to reply, from this user's history; null when unknown. */
  replyDays: number | null
  openRoles: number
}

/** GET /jobs/:id: the full posting, fetched only when the user opens a job. */
export type JobDetail = Job & {
  summary: string
  /** The whole advert in its own sections; empty for jobs added by hand. */
  sections: AdvertSection[]
  /** The advert on the site it was found on. */
  url: string | null
  /** What the advert itself says about applying; empty when it says nothing. */
  applyText: string
  responsibilities: string[]
  requirements: string[]
  benefits: string[]
  profile: Company
}
