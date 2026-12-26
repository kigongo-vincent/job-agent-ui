import {
  ArrowSquareOut,
  BookmarkSimple,
  Briefcase,
  Buildings,
  CalendarBlank,
  CheckCircle,
  ChatCircleText,
  Clock,
  Gift,
  Globe,
  Laptop,
  ListChecks,
  MapPin,
  Money,
  PaperPlaneTilt,
  SealCheck,
  Target,
  Users,
  Warning,
} from '@phosphor-icons/react'
import { useState } from 'react'
import { Advert, ApplyHint, Badge, Bullets, Button, CompanyLogo, Drawer, Segmented, Skeleton } from '@/shared/ui'
import { cn } from '@/shared/lib/cn'
import { relativeTime, shortDate } from '@/shared/lib/format'
import { useJobDetail } from '../api/queries'
import { useJobActions } from '../model/use-job-actions'
import { JobMenu } from './job-menu'
import type { JobDetail } from '../api/types'
import { applyWay, MODE } from '../model/labels'
import { CheckList, DetailSection, Fact, FitMeter, SkillList } from './job-parts'

type Tab = 'job' | 'company'

/** Full posting and company profile, opened from a job card. Two tabs keep them apart. */
export function JobDetailDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { data, isPending, isError, error } = useJobDetail(id)
  const [tab, setTab] = useState<Tab>('job')

  return (
    <Drawer
      open={!!id}
      onOpenChange={(o) => {
        if (!o) {
          onClose()
          setTab('job')
        }
      }}
      size="lg"
      title={data?.title ?? 'Loading…'}
      description={data ? `${data.company} · ${data.location}` : undefined}
      media={data && <CompanyLogo name={data.company} src={data.companyLogo} size="lg" />}
      headerExtra={
        data && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Segmented
              label="Show"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'job', label: 'The job', icon: <Briefcase /> },
                { value: 'company', label: 'Company', icon: <Buildings /> },
              ]}
            />
            <FitMeter score={data.score} />
          </div>
        )
      }
      footer={data && <Actions job={data} />}
    >
      {isPending ? (
        <div className="space-y-4">
          <Skeleton className="h-24 rounded-lg" />
          <Skeleton className="h-40 rounded-lg" />
        </div>
      ) : isError ? (
        <p className="rounded-md bg-danger-soft p-4 text-sm text-danger-fg">{error.message}</p>
      ) : tab === 'job' ? (
        <JobTab job={data} />
      ) : (
        <CompanyTab job={data} />
      )}
    </Drawer>
  )
}

function JobTab({ job }: { job: JobDetail }) {
  const flagged = job.flags.length > 0
  return (
    <div className="space-y-8">
      {flagged && (
        <div className="flex gap-3 rounded-lg bg-danger-soft p-4">
          <Warning className="mt-0.5 size-5 shrink-0 text-danger" />
          <div className="space-y-1.5">
            <p className="text-sm font-semibold text-danger-fg">Possible scam. The agent won't apply to this.</p>
            <ul className="list-disc space-y-1 pl-4 text-sm text-fg marker:text-danger">
              {job.flags.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <DetailSection title="At a glance">
        <dl className="grid grid-cols-2 gap-4 rounded-lg bg-surface-2 p-4 sm:grid-cols-3">
          <Fact icon={<MapPin />} label="Location">
            {job.location}
          </Fact>
          <Fact icon={<Laptop />} label="Work style">
            {MODE[job.workMode]}
          </Fact>
          <Fact icon={<Money />} label="Salary">
            {job.salary ?? 'Not listed'}
          </Fact>
          <Fact icon={<Clock />} label="Posted">
            {relativeTime(job.postedAt)}
          </Fact>
          <Fact icon={<CalendarBlank />} label="Closes">
            {job.deadline ? shortDate(job.deadline) : 'No deadline'}
          </Fact>
          <Fact icon={applyWay(job).icon} label="How to apply">
            {applyWay(job).label}
            <ApplyHint ease={job.ease} className="mt-1 text-sm font-normal text-fg-muted" />
          </Fact>
        </dl>
        <p className="flex items-center gap-1.5 text-xs text-fg-subtle">
          <Globe className="size-3.5" /> Found on {job.source}
        </p>
      </DetailSection>

      <DetailSection title="How it fits" icon={<Target />}>
        {job.checks.length > 0 ? <CheckList checks={job.checks} /> : <p className="text-[0.9375rem] leading-relaxed text-fg">{job.rationale}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <SkillList title="Skills you have" skills={job.matched} tone="success" />
          <SkillList title="Skills you're missing" skills={job.missing} tone="neutral" />
        </div>
      </DetailSection>

      {job.applyText && (
        <DetailSection title="How they want it" icon={<PaperPlaneTilt />}>
          <p className="rounded-lg bg-surface-2 p-4 text-sm leading-relaxed break-words whitespace-pre-line text-fg">{job.applyText}</p>
        </DetailSection>
      )}

      {job.sections.length > 0 ? (
        <DetailSection title="The full posting" icon={<Briefcase />}>
          <Advert sections={job.sections} />
        </DetailSection>
      ) : (
        <>
          {job.summary && (
            <DetailSection title="About the role" icon={<Briefcase />}>
              <p className="text-[0.9375rem] leading-relaxed whitespace-pre-line text-fg">{job.summary}</p>
            </DetailSection>
          )}
          {job.responsibilities.length > 0 && (
            <DetailSection title="What you'll do" icon={<ListChecks />}>
              <Bullets items={job.responsibilities} />
            </DetailSection>
          )}
          {job.requirements.length > 0 && (
            <DetailSection title="What they ask for" icon={<Target />}>
              <Bullets items={job.requirements} />
            </DetailSection>
          )}
          {job.benefits.length > 0 && (
            <DetailSection title="Benefits" icon={<Gift />}>
              <div className="flex flex-wrap gap-2">
                {job.benefits.map((b) => (
                  <Badge key={b}>{b}</Badge>
                ))}
              </div>
            </DetailSection>
          )}
        </>
      )}

      {job.url && (
        <a href={job.url} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-primary-ink">
          See it on {job.source} <ArrowSquareOut className="size-4" />
        </a>
      )}
    </div>
  )
}

function CompanyTab({ job }: { job: JobDetail }) {
  const c = job.profile
  return (
    <div className="space-y-8">
      <div className="flex items-center gap-4 rounded-lg bg-surface-2 p-4">
        <CompanyLogo name={c.name} src={c.logo} size="lg" />
        <div className="min-w-0 space-y-1">
          <p className="flex items-center gap-1.5 font-semibold text-fg">
            {c.name}
            {c.verified && <SealCheck className="size-4.5 text-success" aria-label="Verified company" />}
          </p>
          {c.tagline && <p className="text-sm text-fg-muted">{c.tagline}</p>}
          {!c.verified && (
            <Badge tone="warning">
              <Warning className="size-3.5" /> Not verified
            </Badge>
          )}
        </div>
      </div>

      <DetailSection title="About" icon={<Buildings />}>
        <p className="text-[0.9375rem] leading-relaxed text-fg">{c.about}</p>
      </DetailSection>

      <DetailSection title="Company facts">
        <dl className="grid grid-cols-2 gap-4 rounded-lg bg-surface-2 p-4 sm:grid-cols-3">
          <Fact icon={<Briefcase />} label="Industry">
            {c.industry}
          </Fact>
          <Fact icon={<Users />} label="Size">
            {c.size}
          </Fact>
          <Fact icon={<CalendarBlank />} label="Founded">
            {c.founded ?? 'Unknown'}
          </Fact>
          <Fact icon={<MapPin />} label="Headquarters">
            {c.headquarters}
          </Fact>
          <Fact icon={<ChatCircleText />} label="Usually replies in">
            {c.replyDays ? `${c.replyDays} days` : 'Not known yet'}
          </Fact>
          <Fact icon={<CheckCircle />} label="Open roles found">
            {c.openRoles}
          </Fact>
        </dl>
      </DetailSection>

      {c.website && (
        <Button asChild variant="secondary">
          <a href={c.website} target="_blank" rel="noreferrer">
            <Globe /> Visit website <ArrowSquareOut weight="bold" className="size-3.5" />
          </a>
        </Button>
      )}
    </div>
  )
}

function Actions({ job }: { job: JobDetail }) {
  const a = useJobActions(job)
  const flagged = job.flags.length > 0
  const saved = job.state === 'saved'
  return (
    <>
      {job.state === 'applied' ? (
        <Badge tone="success">
          <CheckCircle className="size-3.5" /> Applied
        </Badge>
      ) : (
        !flagged && (
          <Button leading={<PaperPlaneTilt />} disabled={a.busy} onClick={a.apply}>
            Apply
          </Button>
        )
      )}
      <Button variant="secondary" leading={<BookmarkSimple weight={saved ? 'fill' : 'regular'} />} disabled={a.busy || job.state === 'applied'} className={cn(saved && 'text-primary-ink')} onClick={a.toggleSave}>
        {saved ? 'Saved' : 'Save'}
      </Button>
      <div className="ml-auto">
        <JobMenu job={job} website={job.profile.website} />
      </div>
    </>
  )
}
