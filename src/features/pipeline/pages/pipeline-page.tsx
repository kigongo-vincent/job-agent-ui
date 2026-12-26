import {
  ArrowsLeftRight,
  Copy,
  DotsThree,
  NotePencil,
  PencilSimple,
  Trash,
  CheckCircle,
  Columns,
  SquaresFour,
  HandWaving,
  Plus,
  Robot,
  User,
} from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { useCompact } from '@/shared/hooks/use-phone'
import { useTab } from '@/shared/hooks/use-tab'
import { ApplyHint, Badge, Button, Chip, CompanyLogo, EmptyState, Field, Input, Menu, MenuItem, MenuSeparator, MenuSub, Modal, Segmented, Skeleton, WAYS, type Way } from '@/shared/ui'
import { cn } from '@/shared/lib/cn'
import { relativeTime } from '@/shared/lib/format'
import { toneText } from '@/shared/lib/tone'
import { useAddApplication, useApplications } from '../api/queries'
import { AgentLine } from '@/features/agent'
import { openDetails } from '../model/details-store'
import { openDraft } from '../model/draft-store'
import { STAGE_NAME, useAppActions } from '../model/use-app-actions'
import { toast } from '@/shared/lib/toast'
import { useNavigate } from '@tanstack/react-router'
import { STAGES, type Application, type Stage } from '../api/types'
import { PlayApplications } from '../components/play-applications'
import { SendCountdown } from '../components/send-countdown'
import { STAGE } from '../model/stage-meta'


export function PipelinePage() {
  const { data, isPending, isError, error } = useApplications()
  const [adding, setAdding] = useState(false)
  const [tab, setTab] = useTab<Stage | 'all'>(['all', ...STAGES], 'all')
  const count = (st: Stage) => data?.filter((a) => a.stage === st).length ?? 0

  return (
    // On desktop the page is exactly one screen tall, so the board fills what's left.
    <div className="flex flex-col gap-6 max-sm:gap-5 lg:h-[calc(100dvh-5rem)]">
      <header className="flex shrink-0 items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-fg">Applications</h1>
          <p className="text-[0.9375rem] text-fg-muted max-sm:hidden">Every job you've applied to, from draft to offer.</p>
        </div>
        <div className="flex shrink-0 gap-2">
        <PlayApplications apps={data ?? []} />
        <Modal
          open={adding}
          onOpenChange={setAdding}
          title="Add an application"
          description="For jobs you applied to yourself, so your pipeline is complete."
          trigger={
            <Button variant="secondary" leading={<Plus />} aria-label="Add application" className="shrink-0">
              Add<span className="max-sm:hidden"> application</span>
            </Button>
          }
        >
          <AddForm onDone={() => setAdding(false)} />
        </Modal>
        </div>
      </header>

      {/* Same tab bar as Jobs; a stage tab narrows the board to that column. */}
      <Segmented
        label="Show stage"
        value={tab}
        onChange={setTab}
        options={[
          {
            value: 'all',
            label: 'All',
            icon: <SquaresFour />,
            count: data?.length,
          },
          ...STAGES.map((st) => ({
            value: st,
            label: STAGE[st].label,
            icon: STAGE[st].icon,
            count: data ? count(st) : undefined,
          })),
        ]}
        className="shrink-0 self-start"
      />

      {isError ? (
        <p className="rounded-md bg-danger-soft p-4 text-sm text-danger-fg">{error.message}</p>
      ) : !isPending && data.length === 0 ? (
        <EmptyState icon={<Columns />} title="No applications yet" body="Apply to a job, or add one you sent yourself." />
      ) : (
        <Board>
          {(tab === 'all' ? STAGES : [tab]).map((stage) =>
            isPending ? <Skeleton key={stage} className="h-80 w-full shrink-0 sm:w-80 rounded-xl bg-surface-2" /> : <Column key={stage} stage={stage} items={data.filter((a) => a.stage === stage)} wide={tab !== 'all'} />,
          )}
        </Board>
      )}
    </div>
  )
}

/**
 * Columns sit straight on the page as panels, like the rest of the app. They scroll
 * sideways inside the content area, so nothing slides under the sidebar. On phones they
 * stack into one list that scrolls with the page.
 */
function Board({ children }: { children: ReactNode }) {
  return <div className="flex flex-1 gap-4 max-sm:flex-col sm:min-h-[28rem] sm:snap-x sm:snap-mandatory sm:overflow-x-auto sm:pb-2 lg:min-h-80">{children}</div>
}

/** Drag payload type, so only our cards can be dropped on a column. */
const DRAG_TYPE = 'application/x-njia-application'

function Column({ stage, items, wide }: { stage: Stage; items: Application[]; wide?: boolean }) {
  const { label, tone, icon } = STAGE[stage]
  const { moveTo } = useAppActions()
  const { data: apps } = useApplications()
  const [over, setOver] = useState(false)
  const [way, setWay] = useState<Way | null>(null)
  // Only drafts say what sending them takes. One kind alone needs no filter.
  const ways = WAYS.filter((w) => items.some((a) => w.eases.includes(a.ease ?? '')))
  const picked = ways.length > 1 ? ways.find((w) => w.value === way) : undefined
  const shown = picked ? items.filter((a) => picked.eases.includes(a.ease ?? '')) : items
  return (
    <section
      aria-label={label}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes(DRAG_TYPE)) return
        e.preventDefault() // allow the drop
        e.dataTransfer.dropEffect = 'move'
        setOver(true)
      }}
      onDragLeave={(e) => {
        // Only clear when the pointer actually leaves the column, not when it crosses a child.
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        const [id, from] = e.dataTransfer.getData(DRAG_TYPE).split('|')
        if (id && from !== stage) {
          const app = apps?.find((a) => a.id === id)
          if (app) moveTo(app, stage)
        }
      }}
      className={cn(
        'flex max-h-full shrink-0 snap-start flex-col rounded-xl bg-surface-1 transition-[box-shadow] duration-150',
        wide ? 'w-full' : 'w-full sm:w-76 2xl:w-auto 2xl:min-w-72 2xl:flex-1',
        // Stacked on phones, an empty stage is only noise.
        !wide && items.length === 0 && 'max-sm:hidden',
        // The gold ring only appears as a drop target.
        over && 'ring-2 ring-inset ring-primary',
      )}
    >
      <h2 className="flex items-center gap-2.5 px-5 pb-4 pt-5 font-semibold text-fg">
        <span className={cn('text-lg', toneText[tone])}>{icon}</span>
        {label}
        <span className="text-sm font-normal tabular-nums text-fg-subtle">{items.length}</span>
      </h2>
      {ways.length > 1 && (
        <div role="group" aria-label="How they're sent" className="flex flex-wrap gap-1.5 px-3 pb-3">
          {ways.map((w) => (
            <Chip key={w.value} selected={picked === w} onToggle={() => setWay(picked === w ? null : w.value)} className="h-7 px-2.5 text-xs">
              {w.label} {items.filter((a) => w.eases.includes(a.ease ?? '')).length}
            </Chip>
          ))}
        </div>
      )}
      {/* Each column scrolls on its own when it gets long. */}
      <ul className={cn('min-h-0 flex-1 gap-2 overflow-x-hidden px-3 pb-3 sm:overflow-y-auto', wide ? 'grid content-start lg:grid-cols-3 2xl:grid-cols-4' : 'flex flex-col')}>
        <AnimatePresence initial={false}>
          {shown.map((a) => (
            <Card key={a.id} app={a} />
          ))}
        </AnimatePresence>
        {items.length > 0 && shown.length === 0 && <li className="px-3 py-6 text-center text-sm text-fg-muted">None of these</li>}
        {items.length === 0 && <li className="rounded-lg bg-surface-2/50 px-3 py-10 text-center text-sm text-fg-muted">{over ? 'Drop here' : 'Nothing here yet'}</li>}
      </ul>
    </section>
  )
}

function Card({ app }: { app: Application }) {
  const needsYou = app.missing > 0
  const [dragging, setDragging] = useState(false)
  const touch = useCompact()
  return (
    <motion.li className="min-w-0" layout layoutId={app.id} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }}>
      <div
        // Touch has no drag and drop here; the card's menu moves it.
        draggable={!touch}
        onDragStart={(e) => {
          e.dataTransfer.setData(DRAG_TYPE, `${app.id}|${app.stage}`)
          e.dataTransfer.effectAllowed = 'move'
          setDragging(true)
        }}
        onDragEnd={() => setDragging(false)}
        role="button"
        tabIndex={0}
        onClick={(e) => !(e.target as HTMLElement).closest('button, a, [role=menuitem]') && openDetails(app)}
        onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && openDetails(app)}
        aria-label={`${app.title} at ${app.company}: open details`}
        aria-roledescription="Draggable card. Use the actions menu to move it with a keyboard."
        className={cn('group cursor-pointer space-y-3 rounded-lg bg-surface-2 p-3.5 transition-[opacity,background-color] hover:bg-surface-3 active:cursor-grabbing', dragging && 'opacity-40')}
      >
        <div className="flex items-start gap-3">
          <CompanyLogo name={app.company} src={app.companyLogo} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-fg">{app.title}</p>
            <p className="truncate text-sm text-fg-muted">{app.company}</p>
          </div>
          <CardMenu app={app} />
        </div>
        <AgentLine applicationId={app.id} />
        <ApplyHint ease={app.ease} className="text-xs text-fg-muted" />

        <div className="flex items-center justify-between gap-2">
          {app.stage === 'draft' && app.channel !== 'manual' ? (
            <Badge tone={needsYou ? 'warning' : 'success'} className="min-w-0 shrink">
              <HandWaving className="size-3.5 shrink-0" />
              <span className="truncate">{needsYou ? `${app.missing} left` : app.channel === 'email' ? 'Ready to send' : 'Ready for you'}</span>
            </Badge>
          ) : app.detail && !app.sendsAt ? (
            <Badge tone={app.detail === 'Sent from Gmail' ? 'success' : 'neutral'} className="min-w-0 shrink">
              <span className="truncate" title={app.detail}>{app.detail}</span>
            </Badge>
          ) : (
            <span />
          )}
          <span className="flex shrink-0 items-center gap-1 whitespace-nowrap text-xs text-fg-subtle" title={app.updatedBy === 'user' ? 'Updated by you' : 'Updated by the agent'}>
            {app.updatedBy === 'user' ? <User className="size-3.5" /> : <Robot className="size-3.5" />}
            {relativeTime(app.updatedAt)}
          </span>
        </div>
        {app.stage === 'submitted' && app.sendsAt && <SendCountdown app={{ ...app, sendsAt: app.sendsAt }} />}
        {app.stage === 'draft' && app.channel !== 'manual' && (
          <div className="flex items-center gap-2 rounded-md bg-surface-1 py-1.5 pr-1.5 pl-3">
            <p className="min-w-0 flex-1 truncate text-xs text-fg-muted" title={app.needs ?? undefined}>
              {app.needs ?? 'Needs your input'}
            </p>
            <Button size="sm" onClick={() => openDraft(app)} onPointerDown={(e) => e.stopPropagation()}>
              {needsYou ? 'Finish' : 'Open'}
            </Button>
          </div>
        )}
      </div>
    </motion.li>
  )
}

const CLOSE_REASONS = ['Rejected', 'Withdrawn', 'Ghosted', 'Declined offer']

/** Everything else you can do with an application. */
function CardMenu({ app }: { app: Application }) {
  const { remove, moveTo } = useAppActions()
  const navigate = useNavigate()
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${app.title} at ${app.company} · ${STAGE_NAME[app.stage]}${app.detail ? ` (${app.detail})` : ''}`)
      toast.success('Details copied')
    } catch {
      toast.error("Couldn't copy")
    }
  }
  return (
    <Menu
      label={`More actions for ${app.title}`}
      trigger={
        <button
          type="button"
          aria-label={`Actions for ${app.title} at ${app.company}`}
          className="-mr-1.5 -mt-1 grid size-8 shrink-0 place-items-center rounded-md text-fg-subtle transition-colors hover:bg-surface-1 hover:text-fg data-[state=open]:bg-surface-1 data-[state=open]:text-fg"
        >
          <DotsThree weight="bold" className="size-5" />
        </button>
      }
    >
      <MenuSub icon={<ArrowsLeftRight />} label="Move to">
        {STAGES.filter((st) => st !== 'closed').map((st) => (
          <MenuItem
            key={st}
            disabled={st === app.stage}
            icon={<span className={cn('text-base', toneText[STAGE[st].tone])}>{STAGE[st].icon}</span>}
            onSelect={() => moveTo(app, st)}
            hint={st === app.stage ? 'Here' : undefined}
          >
            {STAGE[st].label}
          </MenuItem>
        ))}
      </MenuSub>
      <MenuSub icon={<span className={cn('grid place-items-center text-base max-sm:w-5', toneText[STAGE.closed.tone])}>{STAGE.closed.icon}</span>} label="Close as">
        {CLOSE_REASONS.map((r) => (
          <MenuItem key={r} onSelect={() => moveTo(app, 'closed', r)} hint={app.detail === r ? 'Now' : undefined}>
            {r}
          </MenuItem>
        ))}
      </MenuSub>
      <MenuSeparator />
      {app.stage === 'draft' && app.channel !== 'manual' && (
        <MenuItem icon={<PencilSimple />} onSelect={() => openDraft(app)}>
          Finish the draft
        </MenuItem>
      )}
      {app.stage === 'interview' && (
        <MenuItem icon={<NotePencil />} onSelect={() => void navigate({ to: '/prep' })}>
          Prep for the interview
        </MenuItem>
      )}
      <MenuItem icon={<Copy />} onSelect={() => void copy()}>
        Copy details
      </MenuItem>
      <MenuSeparator />
      <MenuItem icon={<Trash />} danger onSelect={() => void remove(app)}>
        Delete
      </MenuItem>
    </Menu>
  )
}

function AddForm({ onDone }: { onDone: () => void }) {
  const add = useAddApplication()
  const [title, setTitle] = useState('')
  const [company, setCompany] = useState('')
  const [stage, setStage] = useState<Stage>('submitted')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !company.trim()) return
    add.mutate(
      { title: title.trim(), company: company.trim(), stage },
      {
        onSuccess: (app) => {
          toast.success('Application added', {
            body: `${app.title} · ${app.company} is in ${STAGE_NAME[app.stage]}.`,
          })
          onDone()
        },
      },
    )
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Role">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Backend Developer" autoFocus required />
        </Field>
        <Field label="Company">
          <Input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Company name" required />
        </Field>
      </div>
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium text-fg">Stage</legend>
        <div className="flex flex-wrap gap-2">
          {STAGES.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={stage === s}
              onClick={() => setStage(s)}
              className={cn(
                'flex h-9 items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors',
                stage === s ? 'bg-primary-soft text-primary-soft-fg' : 'bg-surface-2 text-fg-muted hover:bg-surface-3 hover:text-fg',
              )}
            >
              {stage === s ? <CheckCircle className="size-4" /> : <span className="text-base">{STAGE[s].icon}</span>}
              {STAGE[s].label}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="form-actions">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={add.isPending}>
          Add to pipeline
        </Button>
        {add.isError && <p className="text-sm text-danger-fg">{add.error.message}</p>}
      </div>
    </form>
  )
}
