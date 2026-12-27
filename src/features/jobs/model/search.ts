import type { JobSearch } from '../api/types'

/** How many drawer filters are on (search text is counted separately). */
export const activeFilterCount = (s: JobSearch) => s.workModes.length + s.ways.length + (s.minScore ? 1 : 0) + (s.posted !== 'any' ? 1 : 0) + (s.salaryListed ? 1 : 0) + (s.closingSoon ? 1 : 0) + (s.showApplied ? 1 : 0)
