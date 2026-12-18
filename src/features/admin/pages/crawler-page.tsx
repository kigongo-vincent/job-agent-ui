import { ArrowClockwise, Briefcase, Globe, Lightning, Pause, Play, Stop, TrendUp } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import { Badge, Button, Drawer, Skeleton, Switch, TagInput } from '@/shared/ui'
import { cn } from '@/shared/lib/cn'
import { dateTime, relativeTime } from '@/shared/lib/format'
import { toast } from '@/shared/lib/toast'
import type { Tone } from '@/shared/lib/tone'
import { useCrawler, useCrawlRun, useStartCrawl, useStopCrawl, useUpdateCrawler } from '../api/queries'
import type { CrawlRunSummary, CrawlSource, CrawlStatus, CrawlerState } from '../api/types'
import { EmptyRow, PageHeader, Panel, Row, Select, StatTile, Table } from '../components/kit'

const STATUS: Record<CrawlStatus, { label: string; tone: Tone }> = {
  queued: { label: 'Queued', tone: 'neutral' },
  running: { label: 'Running', tone: 'info' },
  cancelling: { label: 'Stopping', tone: 'warning' },
  succeeded: { label: 'Done', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
  cancelled: { label: 'Stopped', tone: 'warning' },
}
const TRIGGER = { admin: 'By an admin', schedule: 'Scheduled', command: 'From the command line' } as const
const EVERY = [1, 3, 6, 12, 24, 48].map((h) => ({ value: String(h), label: h < 24 ? `Every ${h} h` : h === 24 ? 'Daily' : 'Every 2 days' }))
const live = (s: CrawlStatus) => s === 'queued' || s === 'running' || s === 'cancelling'

function duration(run: CrawlRunSummary) {
  if (!run.startedAt) return '—'
  const ms = (run.finishedAt ? new Date(run.finishedAt).getTime() : Date.now()) - new Date(run.startedAt).getTime()
  return ms < 60_000 ? `${Math.max(1, Math.round(ms / 1000))} s` : `${Math.round(ms / 60_000)} min`
}

export function CrawlerPage() {
  const { data, isPending } = useCrawler()
  const update = useUpdateCrawler()
  const start = useStartCrawl()
  const [openRun, setOpenRun] = useState<string | null>(null)

  const run = (source: string) =>
    start.mutate(source, {
      onSuccess: (runs) => {
        const [only] = runs
        toast.success(!runs.length ? 'Every board is already running' : only && runs.length === 1 ? `Started ${only.source}` : `Started ${runs.length} boards`)
        if (only && runs.length === 1) setOpenRun(only.id)
      },
      onError: (e) => toast.error("Couldn't start it", { body: e.message }),
    })
  const togglePause = () =>
    update.mutate({ paused: !data?.paused }, { onSuccess: (s) => toast.success(s.paused ? 'Crawler paused' : 'Crawler resumed'), onError: (e) => toast.error("Couldn't save that", { body: e.message }) })

  return (
    <div className="space-y-6">
      <PageHeader
        title="Crawler"
        sub={data ? summary(data) : 'Finds remote jobs on public boards.'}
        actions={
          data && (
            <>
              <Button variant="secondary" leading={data.paused ? <Play className="size-4" /> : <Pause className="size-4" />} loading={update.isPending && update.variables?.paused !== undefined} onClick={togglePause}>
                {data.paused ? 'Resume schedule' : 'Pause schedule'}
              </Button>
              <Button leading={<Lightning className="size-4" />} loading={start.isPending && start.variables === 'all'} onClick={() => run('all')}>
                Run all now
              </Button>
            </>
          )
        }
      />

      {isPending || !data ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Crawled jobs" icon={<Briefcase />} value={data.postings} hint="Saved from every board" />
            <StatTile label="New today" icon={<TrendUp />} value={data.newToday} hint="In the last 24 hours" />
            <StatTile label="Running now" icon={<ArrowClockwise />} value={data.active} hint={data.active ? 'Updating live' : 'Nothing running'} />
            <StatTile label="Boards on" icon={<Globe />} value={`${data.sources.filter((s) => s.enabled).length} / ${data.sources.length}`} hint={data.paused ? 'Schedule paused' : 'On schedule'} />
          </div>

          <Panel title="Boards" sub="Turn boards on or off, set how often each is crawled, or run one now.">
            <ul className="space-y-2">
              {data.sources.map((s) => (
                <SourceRow key={s.name} source={s} paused={data.paused} onRun={() => run(s.name)} starting={start.isPending && start.variables === s.name} onOpen={setOpenRun} />
              ))}
            </ul>
          </Panel>

          <Searching key={data.extraTitles.join('|')} state={data} />

          <Panel title="Runs" sub="The last 30. Open one to follow its log.">
            <Table columns={[{ label: 'Board' }, { label: 'Status' }, { label: 'Found' }, { label: 'New' }, { label: 'Started', className: 'hidden md:table-cell' }, { label: 'Took', className: 'hidden md:table-cell' }]}>
              {data.runs.length === 0 ? (
                <EmptyRow cols={6} title="No runs yet" body="Run a board now, or wait for the schedule." />
              ) : (
                data.runs.map((r) => (
                  <Row key={r.id} onClick={() => setOpenRun(r.id)}>
                    <td className="px-3 py-2.5">
                      <span className="block text-sm font-medium text-fg">{r.source}</span>
                      <span className="block max-w-72 truncate text-xs text-fg-muted">{r.error ?? r.lastLine}</span>
                    </td>
                    <td className="px-3 py-2.5">
                      <RunBadge status={r.status} />
                    </td>
                    <td className="px-3 py-2.5 text-sm tabular-nums text-fg">{r.found}</td>
                    <td className="px-3 py-2.5 text-sm tabular-nums text-fg">{r.imported}</td>
                    <td className="hidden px-3 py-2.5 text-sm text-fg-muted md:table-cell">
                      {relativeTime(r.createdAt)} · {TRIGGER[r.trigger]}
                    </td>
                    <td className="hidden px-3 py-2.5 text-sm tabular-nums text-fg-muted md:table-cell">{duration(r)}</td>
                  </Row>
                ))
              )}
            </Table>
          </Panel>
        </>
      )}

      <RunDrawer id={openRun} onClose={() => setOpenRun(null)} />
    </div>
  )
}

function summary(s: CrawlerState) {
  if (s.active) return `Crawling ${s.active === 1 ? 'one board' : `${s.active} boards`} now`
  if (s.paused) return 'Schedule paused. Boards only run when you start them.'
  const next = s.sources.map((x) => x.nextRunAt).filter((x): x is string => !!x).sort()[0]
  return next ? `Idle. Next run ${relativeTime(next)}.` : 'Idle. Every board is off.'
}

function RunBadge({ status }: { status: CrawlStatus }) {
  const s = STATUS[status]
  return (
    <Badge tone={s.tone} dot className={cn(live(status) && '[&>span:first-child]:animate-pulse')}>
      {s.label}
    </Badge>
  )
}

function SourceRow({ source: s, paused, onRun, starting, onOpen }: { source: CrawlSource; paused: boolean; onRun: () => void; starting: boolean; onOpen: (id: string) => void }) {
  const update = useUpdateCrawler()
  const stop = useStopCrawl()
  const save = (change: Partial<{ enabled: boolean; everyHours: number }>) =>
    update.mutate({ sources: { [s.name]: { enabled: s.enabled, everyHours: s.everyHours, ...change } } }, { onError: (e) => toast.error("Couldn't save that", { body: e.message }) })
  const last = s.lastRun
  const running = !!last && live(last.status)

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-md bg-surface-2 px-4 py-3.5">
      <button type="button" className="min-w-0 flex-1 text-left" onClick={() => last && onOpen(last.id)} disabled={!last}>
        <span className="flex items-center gap-2">
          <span className="text-sm font-semibold text-fg">{s.name}</span>
          {last && <RunBadge status={last.status} />}
        </span>
        <span className="mt-0.5 block truncate text-xs text-fg-muted">
          {running
            ? last.lastLine
            : [
                `${s.postings} jobs saved`,
                last ? `last run ${relativeTime(last.createdAt)}: ${last.imported} new` : 'never run',
                s.enabled && !paused && s.nextRunAt ? `next ${relativeTime(s.nextRunAt)}` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
        </span>
      </button>
      <div className="w-36">
        <Select id={`every-${s.name}`} aria-describedby={undefined} value={String(s.everyHours)} onChange={(v) => save({ everyHours: Number(v) })} options={EVERY} />
      </div>
      <Switch label={`Crawl ${s.name} on schedule`} checked={s.enabled} onCheckedChange={(enabled) => save({ enabled })} />
      {running ? (
        <Button size="sm" variant="danger" leading={<Stop className="size-4" />} loading={stop.isPending} disabled={last.status === 'cancelling'} onClick={() => stop.mutate(last.id)}>
          Stop
        </Button>
      ) : (
        <Button size="sm" variant="secondary" leading={<Play className="size-4" />} loading={starting} onClick={onRun}>
          Run now
        </Button>
      )}
    </li>
  )
}

function Searching({ state }: { state: CrawlerState }) {
  const [extra, setExtra] = useState(state.extraTitles)
  const update = useUpdateCrawler()
  const dirty = extra.join('|') !== state.extraTitles.join('|')

  return (
    <Panel
      title="What it looks for"
      sub="Roles people search for are crawled automatically. Add more to crawl them for everyone."
      aside={
        dirty && (
          <Button size="sm" loading={update.isPending} onClick={() => update.mutate({ extraTitles: extra }, { onSuccess: () => toast.success('Saved'), onError: (e) => toast.error("Couldn't save that", { body: e.message }) })}>
            Save
          </Button>
        )
      }
    >
      <div className="space-y-4">
        <div>
          <p className="mb-2 text-xs font-medium text-fg-muted">From people’s searches</p>
          {state.searchedTitles.length ? (
            <div className="flex flex-wrap gap-1.5">
              {state.searchedTitles.map((t) => (
                <Badge key={t}>{t}</Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-fg-muted">No one has finished onboarding yet.</p>
          )}
        </div>
        <div>
          <label htmlFor="extra-titles" className="mb-2 block text-xs font-medium text-fg-muted">
            Extra roles
          </label>
          <TagInput id="extra-titles" value={extra} onChange={setExtra} placeholder="Add a role, e.g. Data Analyst" max={50} />
        </div>
      </div>
    </Panel>
  )
}

function RunDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { data: run } = useCrawlRun(id)
  const stop = useStopCrawl()
  const end = useRef<HTMLLIElement>(null)
  const lines = run?.log.length ?? 0

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [lines])

  return (
    <Drawer
      open={!!id}
      onOpenChange={(o) => !o && onClose()}
      size="lg"
      title={run ? `${run.source} run` : 'Run'}
      description={run ? `${TRIGGER[run.trigger]} · ${dateTime(run.createdAt)}` : undefined}
      headerExtra={
        run && (
          <div className="mt-3 flex items-center gap-3 text-sm text-fg-muted">
            <RunBadge status={run.status} />
            <span className="tabular-nums">{run.found} found</span>
            <span className="tabular-nums">{run.imported} new</span>
          </div>
        )
      }
      footer={
        run &&
        (run.status === 'queued' || run.status === 'running') && (
          <Button variant="danger" leading={<Stop className="size-4" />} loading={stop.isPending} onClick={() => stop.mutate(run.id, { onError: (e) => toast.error("Couldn't stop it", { body: e.message }) })}>
            Stop this run
          </Button>
        )
      }
    >
      {!run ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <ol className="space-y-1 rounded-md bg-surface-2 p-3 font-mono text-xs">
          {run.log.map((l, i) => (
            <li key={i} className="flex gap-3">
              <span className="shrink-0 tabular-nums text-fg-subtle">{new Date(l.at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
              <span className={cn('min-w-0 break-words', l.kind === 'success' && 'text-success-fg', l.kind === 'warn' && 'text-warning-fg', l.kind === 'error' && 'text-danger-fg', !l.kind && 'text-fg')}>{l.text}</span>
            </li>
          ))}
          <li ref={end} className={cn('flex items-center gap-2 pt-1 text-fg-muted', !live(run.status) && 'sr-only')}>
            {live(run.status) && (
              <>
                <span className="size-1.5 animate-pulse rounded-full bg-primary" /> Live
              </>
            )}
          </li>
        </ol>
      )}
    </Drawer>
  )
}
