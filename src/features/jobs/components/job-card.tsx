import { BookmarkSimple, CalendarBlank, CaretRight, CheckCircle, Clock, MapPin, Money, PaperPlaneTilt, Prohibit, ThumbsDown, ThumbsUp, Warning, XCircle } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { Badge, Button, CompanyLogo } from '@/shared/ui'
import { cn } from '@/shared/lib/cn'
import { fadeUp } from '@/shared/lib/motion'
import { relativeTime, shortDate } from '@/shared/lib/format'
import type { Job } from '../api/types'
import { fitOf } from '../model/fit'
import { applyWay, MODE } from '../model/labels'
import { useJobActions } from '../model/use-job-actions'
import { FitMeter } from './job-parts'
import { JobMenu } from './job-menu'

/** Within three days. Kept outside the component so render stays pure. */
const closesSoon = (deadline: string | null) => !!deadline && new Date(deadline).getTime() - Date.now() < 3 * 86_400_000

/**
 * Summary card: enough to decide whether to open it. The full posting and the
 * company profile live in the details drawer (onOpen).
 */
export function JobCard({ job, onOpen }: { job: Job; onOpen: (id: string) => void }) {
  const a = useJobActions(job)
  const flagged = job.flags.length > 0
  const busy = a.busy
  const saved = job.state === 'saved'

  return (
    <motion.article layout variants={fadeUp} className="group relative rounded-xl bg-surface-1">
      <div className="flex items-start gap-3 p-4 max-sm:pb-3 sm:gap-4 sm:p-6">
        <CompanyLogo name={job.company} src={job.companyLogo} />

        <div className="min-w-0 flex-1 space-y-3 max-sm:space-y-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 max-sm:gap-1.5">
              {/* The title button stretches over the card, so the whole card opens the job. */}
              <h3 className="max-sm:w-full text-base font-semibold leading-snug text-fg">
                <button
                  type="button"
                  onClick={() => onOpen(job.id)}
                  className="text-left outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2 focus-visible:after:outline-focus group-hover:text-primary-ink"
                >
                  {job.title}
                </button>
              </h3>
              {/* Phones: the labels get their own row, running under the icons. */}
              <div className="flex flex-wrap items-center gap-1.5 max-sm:-mr-20 max-sm:w-[calc(100%+5rem)] sm:contents">
                <Badge tone={fitOf(job.score).tone} className="sm:hidden">
                  {fitOf(job.score).label}
                </Badge>
                {job.state === 'new' && !flagged && !job.blocker && <Badge tone="primary">New</Badge>}
                {job.state === 'applied' && (
                  <Badge tone="success">
                    <CheckCircle className="size-3.5" /> Applied
                  </Badge>
                )}
                {flagged && (
                  <Badge tone="danger">
                    <Warning className="size-3.5" /> Possible scam
                  </Badge>
                )}
              </div>
            </div>
            <p className="truncate text-sm text-fg-muted">{job.company}</p>
          </div>

          <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-fg-muted max-sm:-mr-20 max-sm:gap-x-3 max-sm:gap-y-1">
            <Meta icon={<MapPin />} className="min-w-0">
              <span className="truncate">
                {job.location} · {MODE[job.workMode]}
              </span>
            </Meta>
            {job.salary && <Meta icon={<Money />}>{job.salary}</Meta>}
            <Meta icon={<Clock />} className={cn(job.deadline && 'max-sm:hidden')}>{relativeTime(job.postedAt)}</Meta>
            {job.deadline && (
              <Meta icon={<CalendarBlank />} className={cn(closesSoon(job.deadline) && 'text-warning-fg')}>
                Closes {shortDate(job.deadline)}
              </Meta>
            )}
          </ul>
          {job.blocker && (
            <p className="flex items-start gap-1.5 text-sm text-fg max-sm:-mr-20">
              <Prohibit className="mt-0.5 size-4 shrink-0 text-danger" />
              {job.blocker}
            </p>
          )}
        </div>

        <div className="relative z-10 -mr-2 -mt-1 flex shrink-0 items-start gap-2 max-sm:gap-0">
          <FitMeter score={job.score} className="hidden sm:flex" />
          <Button
            size="icon"
            variant="ghost"
            aria-label={saved ? 'Remove from saved' : 'Save job'}
            aria-pressed={saved}
            disabled={busy || job.state === 'applied'}
            className={cn(saved && 'text-primary-ink')}
            onClick={a.toggleSave}
          >
            <BookmarkSimple weight={saved ? 'fill' : 'regular'} className="size-4.5" />
          </Button>
          <JobMenu job={job} />
        </div>
      </div>

      {/* Action bar sits above the stretched link so its buttons stay clickable. */}
      <div className={cn('h-px bg-surface-2', job.state === 'applied' && 'max-sm:hidden')} />
      <div className={cn('relative z-10 flex flex-wrap items-center gap-2 px-4 py-2.5 max-sm:py-1.5 sm:px-6 sm:py-3', job.state === 'applied' && 'max-sm:hidden')}>
        {job.state !== 'applied' && !flagged && (
          <Button size="sm" variant={job.blocker ? 'secondary' : 'primary'} leading={<PaperPlaneTilt />} disabled={busy} onClick={a.apply}>
            Apply
          </Button>
        )}
        {job.state !== 'applied' && job.state !== 'skipped' && (
          <Button size="sm" variant="ghost" leading={<XCircle />} disabled={busy} onClick={a.skip}>
            Skip
          </Button>
        )}
        <Button size="sm" variant="ghost" className="max-sm:hidden" trailing={<CaretRight weight="bold" className="size-3.5" />} onClick={() => onOpen(job.id)}>
          Details
        </Button>

        <div className="ml-auto flex items-center gap-3">
          <span className="hidden items-center gap-1.5 text-xs text-fg-muted sm:flex">
            <span className="text-sm">{applyWay(job).icon}</span>
            {applyWay(job).label}
          </span>
          <span className="hidden h-5 w-px bg-surface-3 sm:block" />
          <div className="flex" role="group" aria-label="Rate this match">
            <Button size="icon" variant="ghost" aria-label="Good match" aria-pressed={job.feedback === 'up'} className={cn(job.feedback === 'up' && 'text-primary-ink')} onClick={() => a.rate('up')}>
              <ThumbsUp weight={job.feedback === 'up' ? 'fill' : 'regular'} className="size-4.5" />
            </Button>
            <Button size="icon" variant="ghost" aria-label="Bad match" aria-pressed={job.feedback === 'down'} className={cn(job.feedback === 'down' && 'text-primary-ink')} onClick={() => a.rate('down')}>
              <ThumbsDown weight={job.feedback === 'down' ? 'fill' : 'regular'} className="size-4.5" />
            </Button>
          </div>
        </div>
      </div>
    </motion.article>
  )
}

function Meta({ icon, children, className }: { icon: ReactNode; children: ReactNode; className?: string }) {
  return (
    <li className={cn('flex items-center gap-1.5', className)}>
      <span className="shrink-0 text-base text-fg-subtle">{icon}</span>
      {children}
    </li>
  )
}
