// Public API of the jobs feature (data layer). Route components live in ./pages.ts (lazy-loaded).
export { EMPTY_SEARCH, type Company, type Job, type JobDetail, type JobSearch, type JobsFilter } from './api/types'
export { jobsKeys, jobsQuery, jobDetailQuery } from './api/queries'
export { fitOf } from './model/fit'
export { useJobs, useApplyToJob, useUnapplyJob } from './api/queries'
export { appliedNote } from './model/use-job-actions'
