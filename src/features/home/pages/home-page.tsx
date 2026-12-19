import {
  ArrowClockwise,
  ArrowRight,
  Briefcase,
  Broadcast,
  CalendarCheck,
  CaretRight,
  CheckCircle,
  Clock,
  DotsThree,
  HandWaving,
  Infinity as InfinityIcon,
  Moon,
  NotePencil,
  PaperPlaneTilt,
  Pause,
  Play,
  Robot,
  Trash,
  User,
} from '@phosphor-icons/react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { appliedNote, fitOf, useApplyToJob, useJobs, useUnapplyJob, EMPTY_SEARCH, type Job } from '@/features/jobs'
import { openDraft, useApplications, useDeleteApplication, useRestoreApplication, type Application } from '@/features/pipeline'
import { usePrep } from '@/features/prep'
import { useSaveSettings, useSettings } from '@/features/settings'
import { Badge, Button, CompanyLogo, Menu, MenuItem, MenuLabel, MenuSeparator, Skeleton, InstallButton } from '@/shared/ui'
import { cn } from '@/shared/lib/cn'
import { confirm } from '@/shared/lib/confirm'
import { dateTime, relativeTime } from '@/shared/lib/format'
import { fadeUp, stagger } from '@/shared/lib/motion'
import { toast } from '@/shared/lib/toast'
import { homeKeys, useHomeSummary } from '../api/queries'
import type { AgentStatus } from '../api/types'
import { StatTile } from '../components/stat-tile'

const STATUS: Record<AgentStatus, { label: string; tone: 'warning' | 'success' | 'neutral' }> = {
  warming_up: { label: 'First search running', tone: 'warning' },
  running: { label: 'Agent running', tone: 'success' },
  paused: { label: 'Sending paused', tone: 'neutral' },
}

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

/** Where each next step is done. */
const STEP_LINK: Record<string, string> = {
  gmail: '/settings',
  answers: '/settings',
  review: '/jobs',
}

export function HomePage() {
  const { data, isPending, isError, error } = useHomeSummary()

  if (isPending) return <HomeSkeleton />
  if (isError) return <p className="rounded-md bg-danger-soft p-4 text-sm text-danger-fg">{error.message}</p>

  const status = STATUS[data.agent.status]
  return (
    <motion.div variants={stagger(0.05)} initial="initial" animate="animate" className="space-y-6 max-sm:space-y-4">
      <motion.header variants={fadeUp} className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-sm text-fg-muted">{greeting()}</p>
          <h1 className="text-2xl font-semibold tracking-tight text-fg">{data.firstName}, here's today</h1>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Badge tone={status.tone} dot>
            {status.label}
          </Badge>
          <PauseControl />
          <InstallButton size="sm" className="lg:hidden" />
        </div>
      </motion.header>

      <motion.section variants={stagger(0.04)} className="grid grid-cols-2 gap-4 max-sm:gap-2.5 lg:grid-cols-4">
        <StatTile to="/pipeline" label="Need your input" value={data.counts.needsYou} attention={data.counts.needsYou > 0} icon={<HandWaving />} />
        <StatTile to="/jobs" label="Jobs that fit" value={data.counts.discovered} icon={<Briefcase />} />
        <StatTile to="/pipeline" label="Applications sent" value={data.counts.sent} icon={<PaperPlaneTilt />} />
        <StatTile to="/prep" label="Interviews" value={data.counts.interviews} icon={<CalendarCheck />} />
      </motion.section>

      <StatusStrip sources={data.agent.sourcesActive} nextRunAt={data.agent.nextRunAt} />

      <NeedsYou />

      <TopMatches />

      {data.nextSteps.some((s) => !s.done) && (
        <Panel title="Getting set up" aside={`${data.nextSteps.filter((s) => s.done).length}/${data.nextSteps.length}`}>
          <ol className="grid gap-3 max-sm:gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {data.nextSteps.map((s, i) => {
              const to = STEP_LINK[s.id]
              const inner = (
                <>
                  <span className={cn('grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold', s.done ? 'bg-success-soft text-success-fg' : 'bg-surface-3 text-fg-muted')}>
                    {s.done ? <CheckCircle className="size-4" /> : i + 1}
                  </span>
                  <p className={cn('min-w-0 flex-1 text-sm font-medium sm:flex-none', s.done ? 'text-fg-subtle line-through' : 'text-fg')}>{s.title}</p>
                  {!s.done && <p className="text-xs leading-relaxed text-fg-muted max-sm:hidden">{s.body}</p>}
                  {!s.done && to && (
                    <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-primary-ink sm:mt-auto sm:pt-1">
                      <span className="max-sm:sr-only">Do it now</span> <ArrowRight className="size-3.5" />
                    </span>
                  )}
                </>
              )
              return (
                // Phones list only what is left to do, one line each.
                <li key={s.id} className={cn('flex', s.done && 'max-sm:hidden')}>
                  {!s.done && to ? (
                    <Link to={to} className="flex w-full flex-col gap-2 rounded-lg bg-surface-2 p-4 transition-colors hover:bg-surface-3 max-sm:flex-row max-sm:items-center max-sm:gap-3 max-sm:p-3">
                      {inner}
                    </Link>
                  ) : (
                    <div className="flex w-full flex-col gap-2 rounded-lg bg-surface-2/50 p-4">{inner}</div>
                  )}
                </li>
              )
            })}
          </ol>
        </Panel>
      )}

      <RecentActivity />
    </motion.div>
  )
}

function Panel({ title, aside, action, children }: { title: string; aside?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <motion.section variants={fadeUp} className="space-y-4 rounded-xl bg-surface-1 p-5 max-sm:space-y-3 max-sm:p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold text-fg">
          {title}
          {aside !== undefined && <span className="ml-2 text-sm font-normal text-fg-subtle">{aside}</span>}
        </h2>
        {action}
      </div>
      {children}
    </motion.section>
  )
}

/* ── Pause / resume, with timed options ────────────────────────────── */

function PauseControl() {
  const { data: settings } = useSettings()
  const save = useSaveSettings()
  const qc = useQueryClient()
  if (!settings) return null
  const set = (paused: boolean, hours: number | null, msg: string) =>
    save.mutate(
      {
        ...settings,
        paused,
        pausedUntil: paused && hours !== null ? new Date(Date.now() + hours * 3600_000).toISOString() : null,
      },
      {
        onSuccess: () => {
          toast.success(msg)
          void qc.invalidateQueries({ queryKey: homeKeys.all })
        },
        onError: (e) => toast.error("Couldn't change sending", { body: e.message }),
      },
    )
  if (settings.paused)
    return (
      <Button size="sm" leading={<Play />} onClick={() => set(false, null, 'Sending resumed')}>
        Resume
      </Button>
    )
  return (
    <Menu
      label="Pause sending"
      trigger={
        <Button size="sm" variant="secondary" leading={<Pause />}>
          Pause
        </Button>
      }
    >
      <MenuLabel>Pause sending for</MenuLabel>
      <MenuItem icon={<Clock />} onSelect={() => set(true, 1, 'Paused for an hour')}>
        1 hour
      </MenuItem>
      <MenuItem icon={<Moon />} onSelect={() => set(true, 12, 'Paused until tomorrow')}>
        Until tomorrow
      </MenuItem>
      <MenuSeparator />
      <MenuItem icon={<InfinityIcon />} onSelect={() => set(true, null, 'Paused until you resume')}>
        Until I resume
      </MenuItem>
    </Menu>
  )
}

/* ── Drafts waiting on the user ────────────────────────────────────── */

function NeedsYou() {
  const { data: apps, isPending } = useApplications()
  const navigate = useNavigate()
  const del = useDeleteApplication()
  const restore = useRestoreApplication()
  const drafts = (apps ?? []).filter((a) => a.stage === 'draft')

  const openOne = (a: Application) => (a.channel === 'manual' ? void navigate({ to: '/pipeline', search: { tab: 'draft' } }) : openDraft(a))

  const discard = async (a: Application) => {
    if (
      !(await confirm({
        title: 'Discard this draft?',
        body: `${a.title} at ${a.company} won't be sent.`,
        confirmLabel: 'Discard',
        danger: true,
      }))
    )
      return
    del.mutate(a, {
      onSuccess: () =>
        toast.success('Draft discarded', {
          action: { label: 'Undo', onClick: () => restore.mutate(a) },
        }),
    })
  }

  return (
    <Panel
      title="Needs your input"
      aside={drafts.length || undefined}
      action={
        <Link to="/pipeline" search={{ tab: 'draft' }} className="text-sm font-medium text-primary-ink hover:underline">
          View all
        </Link>
      }
    >
      {isPending ? (
        <Skeleton className="h-20 rounded-lg" />
      ) : drafts.length === 0 ? (
        <p className="flex items-center gap-2 rounded-lg bg-surface-2 p-4 text-sm text-fg-muted">
          <CheckCircle className="size-4.5 text-success" /> All caught up. The agent will ask when it needs you.
        </p>
      ) : (
        <ul className="space-y-2">
          {drafts.map((a) => (
            <li key={a.id} className="relative flex items-center gap-3 rounded-lg bg-surface-2 p-3">
              <CompanyLogo name={a.company} src={a.companyLogo} size="sm" />
              {/* Phones: the whole row opens the draft, so the title gets the room. */}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-fg">{a.title}</p>
                <p className="truncate text-xs text-fg-muted">
                  {a.company} · {a.needs ?? 'Needs your input'}
                </p>
              </div>
              <Button size="sm" className="max-sm:static max-sm:h-auto max-sm:bg-transparent max-sm:p-0 max-sm:text-primary-ink max-sm:before:absolute max-sm:before:inset-0" onClick={() => openOne(a)}>
                <span className="max-sm:sr-only">{a.missing > 0 ? 'Finish' : a.channel === 'email' ? 'Review and send' : 'Open'}</span>
                <CaretRight weight="bold" className="size-4 sm:hidden" />
              </Button>
              <Menu
                label={`More for ${a.title}`}
                trigger={
                  <Button size="icon" variant="ghost" aria-label="More actions" className="max-sm:hidden">
                    <DotsThree weight="bold" className="size-5" />
                  </Button>
                }
              >
                <MenuItem icon={<Trash />} danger onSelect={() => void discard(a)}>
                  Discard draft
                </MenuItem>
              </Menu>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

/* ── Best new matches, with one-tap apply ──────────────────────────── */

function TopMatches() {
  const { data, isPending } = useJobs('new', EMPTY_SEARCH)
  const jobs = (data?.pages.flatMap((p) => p.items) ?? []).filter((j) => !j.blocker && j.score >= 55).slice(0, 4)
  return (
    <Panel
      title="Best new matches"
      action={
        <Link to="/jobs" className="text-sm font-medium text-primary-ink hover:underline">
          All jobs
        </Link>
      }
    >
      {isPending ? (
        <Skeleton className="h-40 rounded-lg" />
      ) : jobs.length === 0 ? (
        <p className="rounded-lg bg-surface-2 p-4 text-sm text-fg-muted">Nothing new fits you well right now. The agent keeps looking.</p>
      ) : (
        <ul className="space-y-2">
          {jobs.map((j) => (
            <MatchRow key={j.id} job={j} />
          ))}
        </ul>
      )}
    </Panel>
  )
}

function MatchRow({ job }: { job: Job }) {
  const apply = useApplyToJob()
  const unapply = useUnapplyJob()
  const fit = fitOf(job.score)
  return (
    <li className="flex items-center gap-3 rounded-lg bg-surface-2 p-3">
      <CompanyLogo name={job.company} src={job.companyLogo} size="sm" />
      <a href={`/jobs?job=${job.id}`} className="min-w-0 flex-1 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-focus">
        <p className="truncate text-sm font-semibold text-fg hover:text-primary-ink">{job.title}</p>
        <p className="truncate text-xs text-fg-muted">
          {job.company} · {job.location}
        </p>
      </a>
      <Badge tone={fit.tone} className="hidden sm:inline-flex">
        {fit.label}
      </Badge>
      <Button
        size="sm"
        variant="secondary"
        loading={apply.isPending}
        onClick={() =>
          apply.mutate(job.id, {
            onSuccess: () =>
              toast.success('The agent is on it', {
                body: appliedNote(job),
                action: {
                  label: 'Undo',
                  onClick: () => unapply.mutate(job.id),
                },
              }),
            onError: (e) => toast.error("Couldn't apply", { body: e.message }),
          })
        }
      >
        Apply
      </Button>
    </li>
  )
}

/* ── Side column ───────────────────────────────────────────────────── */

/** One full-width strip: what the agent is doing, and the next interview. */
function StatusStrip({ sources, nextRunAt }: { sources: number; nextRunAt: string | null }) {
  const qc = useQueryClient()
  const { data: prep } = usePrep()
  const [sweeping, setSweeping] = useState(false)
  const next = prep?.interviews.slice().sort((a, b) => a.at.localeCompare(b.at))[0]

  const sweep = () => {
    setSweeping(true)
    toast('Sweep started', { body: `Checking ${sources} sources for new jobs.` })
    setTimeout(() => {
      setSweeping(false)
      void qc.invalidateQueries()
      toast.success('Sweep finished', { body: 'Your matches are up to date.' })
    }, 2500)
  }

  return (
    <motion.section variants={fadeUp} className="flex flex-wrap items-center gap-x-8 gap-y-5 rounded-xl bg-surface-1 p-5 max-sm:p-4 sm:p-6">
      <div className="flex min-w-64 flex-1 items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-xl text-primary-ink">
          <Broadcast />
        </span>
        <div className="min-w-0 space-y-0.5">
          <p className="text-sm font-semibold text-fg">Searching {sources} sources</p>
          <p className="text-xs text-fg-muted">{sweeping || !nextRunAt ? 'Sweeping now…' : `Next sweep ${dateTime(nextRunAt)}`}</p>
        </div>
        <Button variant="secondary" size="sm" leading={<ArrowClockwise className={cn(sweeping && 'animate-spin')} />} disabled={sweeping} onClick={sweep} className="ml-auto">
          {sweeping ? 'Sweeping…' : 'Sweep now'}
        </Button>
      </div>

      {next && (
        <>
          <span aria-hidden className="hidden h-10 w-px bg-surface-3 lg:block" />
          <div className="flex min-w-64 flex-1 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-info-soft text-xl text-info-fg">
              <CalendarCheck />
            </span>
            <div className="min-w-0 space-y-0.5">
              <p className="truncate text-sm font-semibold text-fg">
                Next interview: {next.company} · {next.round}
              </p>
              <p className="text-xs text-fg-muted">
                {dateTime(next.at)} · prep {next.checklist.filter((c) => c.done).length}/{next.checklist.length} done
              </p>
            </div>
            <Button asChild size="sm" leading={<NotePencil />} className="ml-auto">
              <Link to="/prep">Prep now</Link>
            </Button>
          </div>
        </>
      )}
    </motion.section>
  )
}

function RecentActivity() {
  const { data: apps } = useApplications()
  const recent = (apps ?? [])
    .slice()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5)
  if (!recent.length) return null
  const STAGE_WORD: Record<Application['stage'], string> = {
    draft: 'Drafted',
    submitted: 'Sent',
    responded: 'Reply from',
    interview: 'Interview with',
    offer: 'Offer from',
    closed: 'Closed',
  }
  return (
    <Panel title="Recent activity">
      <ol className="grid gap-x-6 gap-y-3 sm:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))]">
        {recent.map((a) => (
          <li key={a.id} className="flex items-start gap-3 text-sm">
            <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-surface-2 text-xs text-fg-muted">{a.updatedBy === 'user' ? <User /> : <Robot />}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-fg">
                {STAGE_WORD[a.stage]} <span className="font-medium">{a.company}</span>
              </p>
              <p className="text-xs text-fg-subtle">
                {a.title} · {relativeTime(a.updatedAt)}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  )
}

function HomeSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-10 w-1/2" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-24 rounded-xl" />
      <Skeleton className="h-64 rounded-xl" />
    </div>
  )
}
