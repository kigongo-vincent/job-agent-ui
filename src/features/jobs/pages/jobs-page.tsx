import { BookmarkSimple, Briefcase, CaretUpDown, CircleNotch, GlobeHemisphereEast, MagnifyingGlass, Sparkle, SquaresFour, Warning, X } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { usePhone } from '@/shared/hooks/use-phone'
import { useTab } from '@/shared/hooks/use-tab'
import { useDebouncedValue } from '@/shared/hooks/use-debounced-value'
import { useOnVisible } from '@/shared/hooks/use-on-visible'
import { Button, Chip, EmptyState, Input, Segmented, Skeleton, WAYS } from '@/shared/ui'
import { cn } from '@/shared/lib/cn'
import { toast } from '@/shared/lib/toast'
import { stagger } from '@/shared/lib/motion'
import { useJobs, useWebSearch } from '../api/queries'
import { EMPTY_SEARCH, type Job, type JobSearch, type JobsFilter, type JobSort } from '../api/types'
import { FilterDrawer } from '../components/filter-drawer'
import { activeFilterCount } from '../model/search'
import { JobCard } from '../components/job-card'
import { JobDetailDrawer } from '../components/job-detail-drawer'

const EMPTY: Record<JobsFilter, string> = {
  all: 'The agent is still searching. Matches appear here as they are found.',
  new: "You're all caught up.",
  saved: 'Save a job to keep it here.',
  flagged: 'No suspicious jobs found.',
}

const SORTS: { value: JobSort; label: string }[] = [
  { value: 'fit', label: 'Best fit' },
  { value: 'newest', label: 'Newest first' },
  { value: 'closing', label: 'Closing soonest' },
  { value: 'company', label: 'Company A to Z' },
]

export function JobsPage() {
  const [filter, setFilter] = useTab<JobsFilter>(['all', 'new', 'saved', 'flagged'], 'all')
  const phone = usePhone()
  const [q, setQ] = useState('')
  const [filters, setFilters] = useState<JobSearch>(EMPTY_SEARCH)
  // Typing waits 300 ms before searching, so each keystroke doesn't hit the API.
  const search = { ...filters, q: useDebouncedValue(q, 300) }
  const { data, isPending, isError, error, isPlaceholderData, hasNextPage, fetchNextPage, isFetchingNextPage } = useJobs(filter, search)
  // A shared link (/jobs?job=…) opens that job's details straight away.
  const [openId, setOpenId] = useState<string | null>(() => new URLSearchParams(window.location.search).get('job'))
  const items = data?.pages.flatMap((p) => p.items) ?? []
  const searching = q.trim() !== '' || activeFilterCount(filters) > 0
  // Counts come from the first page; the server counts the whole result set.
  const count = (f: JobsFilter) => data?.pages[0]?.counts[f]
  const sentinel = useOnVisible<HTMLDivElement>(() => void fetchNextPage(), {
    enabled: !!hasNextPage && !isFetchingNextPage,
  })

  return (
    <div className="space-y-8 max-sm:space-y-5">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-fg">Jobs</h1>
          <p className="text-[0.9375rem] text-fg-muted max-sm:hidden">Open a job to see the full posting and the company.</p>
        </div>
        <Segmented
          label="Filter jobs"
          value={filter}
          onChange={setFilter}
          options={[
            {
              value: 'all',
              label: 'All',
              icon: <SquaresFour />,
              count: count('all'),
            },
            {
              value: 'new',
              label: 'New',
              icon: <Sparkle />,
              count: count('new'),
            },
            {
              value: 'saved',
              label: 'Saved',
              icon: <BookmarkSimple />,
              count: count('saved'),
            },
            {
              value: 'flagged',
              label: 'Flagged',
              icon: <Warning />,
              count: count('flagged'),
            },
          ]}
        />
      </header>

      <div className="space-y-3">
        <div className="flex items-center gap-3 max-sm:gap-2">
          <div className="min-w-0 flex-1">
            <Input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={phone ? 'Search jobs' : 'Search by role, company, skill or place'}
              enterKeyHint="search"
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              aria-label="Search jobs"
              leading={<MagnifyingGlass className="size-4.5" />}
              trailing={
                q && (
                  <button type="button" aria-label="Clear search" onClick={() => setQ('')} className="pointer-events-auto grid size-6 place-items-center rounded-sm hover:bg-surface-3 hover:text-fg">
                    <X weight="bold" className="size-3.5" />
                  </button>
                )
              }
              className="h-11"
            />
          </div>
          <FilterDrawer value={filters} onApply={setFilters} />
          <WebSearchButton />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <SortBy value={filters.sort} onChange={(sort) => setFilters((f) => ({ ...f, sort }))} />
          <ActiveFilters value={filters} onChange={setFilters} />
        </div>
      </div>

      {isPending ? (
        <div className="grid gap-4">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-44 rounded-xl" />
          ))}
        </div>
      ) : isError ? (
        <p className="rounded-md bg-danger-soft p-4 text-sm text-danger-fg">{error.message}</p>
      ) : items.length === 0 ? (
        <EmptyState
          icon={searching ? <MagnifyingGlass /> : <Briefcase />}
          title={searching ? 'No jobs match' : 'No jobs here'}
          body={searching ? 'Try fewer filters or a different word.' : EMPTY[filter]}
          action={
            searching && (
              <Button
                variant="secondary"
                onClick={() => {
                  setQ('')
                  setFilters((f) => ({ ...EMPTY_SEARCH, sort: f.sort }))
                }}
              >
                Clear search and filters
              </Button>
            )
          }
        />
      ) : (
        <div key={filter} className={cn('space-y-10 transition-opacity', isPlaceholderData && 'opacity-60')}>
          {(filters.sort === 'fit' ? groupJobs(items) : [{ id: 'sorted', ...SORTED[filters.sort], jobs: items }]).map((g) => (
            <section key={g.id} aria-labelledby={`group-${g.id}`} className="space-y-4">
              <div className="space-y-0.5">
                <h2 id={`group-${g.id}`} className="flex items-center gap-2 text-base font-semibold text-fg">
                  {g.title}
                </h2>
                <p className="text-sm text-fg-muted">{g.body}</p>
              </div>
              <motion.div variants={stagger(0.04)} initial="initial" animate="animate" className="grid gap-4">
                {g.jobs.map((job) => (
                  <JobCard key={job.id} job={job} onOpen={setOpenId} />
                ))}
              </motion.div>
            </section>
          ))}

          {/* Infinite scroll: reaching this loads the next page. */}
          <div ref={sentinel} aria-live="polite" className="flex justify-center py-4 text-sm text-fg-muted">
            {isFetchingNextPage ? (
              <span className="flex items-center gap-2">
                <CircleNotch className="size-4 animate-spin" /> Loading more jobs…
              </span>
            ) : hasNextPage ? (
              <Button variant="ghost" size="sm" onClick={() => void fetchNextPage()}>
                Load more
              </Button>
            ) : (
              items.length > 10 && <span>That's every job for now.</span>
            )}
          </div>
        </div>
      )}

      <JobDetailDrawer id={openId} onClose={() => setOpenId(null)} />
    </div>
  )
}

const SORTED: Record<Exclude<JobSort, 'fit'>, { title: string; body: string }> = {
  newest: { title: 'Newest first', body: 'By the day they were posted.' },
  closing: { title: 'Closing soonest', body: 'Jobs without a closing date come last.' },
  company: { title: 'By company', body: 'From A to Z.' },
}

function SortBy({ value, onChange }: { value: JobSort; onChange: (s: JobSort) => void }) {
  return (
    <div className="relative">
      <select
        aria-label="Sort jobs"
        value={value}
        onChange={(e) => onChange(e.target.value as JobSort)}
        className="h-9 appearance-none rounded-md bg-surface-2 pr-9 pl-3 text-sm font-medium text-fg outline-offset-0 focus-visible:outline-2 focus-visible:outline-focus max-sm:h-11"
      >
        {SORTS.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
      <CaretUpDown aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-fg-muted" />
    </div>
  )
}

/** Sections in reading order; empty ones are left out. */
function groupJobs(jobs: Job[]) {
  const groups = {
    great: { id: 'great', title: 'Great fits', body: 'Apply to these first.', jobs: [] as Job[] },
    good: { id: 'good', title: 'Good fits', body: 'Worth applying; a skill or two may be missing.', jobs: [] as Job[] },
    partial: { id: 'partial', title: 'Worth a look', body: 'Partial matches. Check before applying.', jobs: [] as Job[] },
    weak: { id: 'weak', title: 'Weak fits', body: 'You could apply, but a lot is missing.', jobs: [] as Job[] },
    blocked: { id: 'blocked', title: 'Ruled out', body: 'Something in each of these rules you out. The agent skips them.', jobs: [] as Job[] },
    flagged: { id: 'flagged', title: 'Possible scams', body: 'The agent will not apply to these.', jobs: [] as Job[] },
  }
  for (const j of jobs) {
    const id = j.flags.length ? 'flagged' : j.blocker ? 'blocked' : j.score >= 85 ? 'great' : j.score >= 70 ? 'good' : j.score >= 55 ? 'partial' : 'weak'
    groups[id].jobs.push(j)
  }
  return Object.values(groups).filter((g) => g.jobs.length)
}

const MODE_LABEL = {
  remote: 'Remote',
  hybrid: 'Hybrid',
  onsite: 'On-site',
} as const
const FIT_LABEL: Record<number, string> = {
  55: 'Partial fit or better',
  70: 'Good fit or better',
  85: 'Great fits only',
}
const POSTED_LABEL = {
  '1d': 'Last 24 hours',
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
} as const

/** Applied filters as removable chips under the search bar. */
function ActiveFilters({ value: v, onChange }: { value: JobSearch; onChange: (s: JobSearch) => void }) {
  const chips: { key: string; label: string; remove: () => void }[] = [
    ...v.workModes.map((m) => ({
      key: `m-${m}`,
      label: MODE_LABEL[m],
      remove: () => onChange({ ...v, workModes: v.workModes.filter((x) => x !== m) }),
    })),
    ...WAYS.filter((w) => v.ways.includes(w.value)).map((w) => ({
      key: `w-${w.value}`,
      label: w.label,
      remove: () => onChange({ ...v, ways: v.ways.filter((x) => x !== w.value) }),
    })),
    ...(v.minScore
      ? [
          {
            key: 'fit',
            label: FIT_LABEL[v.minScore] ?? 'Fit',
            remove: () => onChange({ ...v, minScore: 0 }),
          },
        ]
      : []),
    ...(v.posted !== 'any'
      ? [
          {
            key: 'posted',
            label: POSTED_LABEL[v.posted],
            remove: () => onChange({ ...v, posted: 'any' }),
          },
        ]
      : []),
    ...(v.salaryListed
      ? [
          {
            key: 'salary',
            label: 'Salary listed',
            remove: () => onChange({ ...v, salaryListed: false }),
          },
        ]
      : []),
    ...(v.closingSoon
      ? [
          {
            key: 'closing',
            label: 'Closes within a week',
            remove: () => onChange({ ...v, closingSoon: false }),
          },
        ]
      : []),
    ...(v.showApplied ? [{ key: 'applied', label: 'Applied jobs shown', remove: () => onChange({ ...v, showApplied: false }) }] : []),
  ]
  if (!chips.length) return null
  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((c) => (
        <Chip key={c.key} onRemove={c.remove}>
          {c.label}
        </Chip>
      ))}
      <button type="button" onClick={() => onChange({ ...EMPTY_SEARCH, q: v.q, sort: v.sort })} className="px-1 text-sm font-medium text-fg-muted hover:text-fg hover:underline">
        Clear all
      </button>
    </div>
  )
}

/** Has the agent search the web for jobs that fit, on top of the job boards it crawls. */
function WebSearchButton() {
  const search = useWebSearch()
  return (
    <Button
      variant="secondary"
      className="h-11"
      aria-label="Search the web for jobs"
      leading={<GlobeHemisphereEast />}
      loading={search.isPending}
      onClick={() =>
        search.mutate(undefined, {
          onSuccess: () => toast.success('Searching the web for you', { body: 'Follow along in the corner. New jobs land in your list as they’re found.' }),
          onError: (e) => toast.error(e.message),
        })
      }
    >
      <span className="hidden sm:inline">Search the web</span>
    </Button>
  )
}
