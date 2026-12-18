import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarBlank,
  CalendarCheck,
  CalendarPlus,
  CheckSquare,
  Copy,
  CopySimple,
  DotsThree,
  DownloadSimple,
  GoogleLogo,
  MapPin,
  PencilSimple,
  Plus,
  Square,
  Trash,
  X,
  Lightning,
  ListChecks,
} from '@phosphor-icons/react'
import { motion } from 'motion/react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Badge, Button, Chip, EmptyState, Field, Input, Menu, MenuItem, MenuSeparator, MenuSub, Modal, Segmented, Skeleton, Textarea } from '@/shared/ui'
import { useTab } from '@/shared/hooks/use-tab'
import { cn } from '@/shared/lib/cn'
import { confirm } from '@/shared/lib/confirm'
import { dateTime, relativeTime } from '@/shared/lib/format'
import { fadeUp, stagger } from '@/shared/lib/motion'
import { toast } from '@/shared/lib/toast'
import { useAddStory, useAddTopic, useDeleteInterview, useDeleteStory, useDeleteTopic, usePrep, useToggleChecklist, useToggleTopic, useUpdateStory } from '../api/queries'
import { COMPETENCIES, type Competency, type NewStory, type PrepOverview, type Story, type Topic, type UpcomingInterview } from '../api/types'

const label = (c: Competency) => c[0]!.toUpperCase() + c.slice(1)

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(`${what} copied`)
  } catch {
    toast.error(`Couldn't copy the ${what.toLowerCase()}`)
  }
}

type PrepTab = 'upcoming' | 'answers' | 'revision'

const TABS: { value: PrepTab; label: string; icon: ReactNode; intro: string; stat: (d: PrepOverview) => number; statLabel: string }[] = [
  {
    value: 'upcoming',
    label: 'Upcoming interviews',
    icon: <CalendarCheck />,
    intro: 'Each interview gets a prep pack: a checklist and the questions you are likely to be asked.',
    stat: (d) => d.interviews.length,
    statLabel: 'scheduled',
  },
  {
    value: 'answers',
    label: 'Answer bank',
    icon: <BookOpen />,
    intro: 'Short stories about your work: the situation, what you did, and the result. Write them once, reuse them in every interview.',
    stat: (d) => d.stories.length,
    statLabel: 'answers',
  },
  {
    value: 'revision',
    label: 'Revision',
    icon: <ListChecks />,
    intro: 'Topics to brush up on before your interviews. Tick them off as you go.',
    stat: (d) => d.topics.filter((t) => !t.done).length,
    statLabel: 'to revise',
  },
]

export function PrepPage() {
  const { data, isPending, isError, error } = usePrep()
  const [tab, setTab] = useTab<PrepTab>(['upcoming', 'answers', 'revision'], 'upcoming')
  const [editing, setEditing] = useState<Story | 'new' | null>(null)
  const current = TABS.find((t) => t.value === tab)!

  return (
    <motion.div variants={stagger(0.05)} initial="initial" animate="animate" className="space-y-6">
      <motion.header variants={fadeUp} className="page-header flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-fg">Interview prep</h1>
          <p className="text-[0.9375rem] text-fg-muted">Get ready for interviews the agent has lined up.</p>
        </div>
        {tab === 'answers' && (
          <Button leading={<Plus />} onClick={() => setEditing('new')} className="self-start sm:self-auto">
            Add answer
          </Button>
        )}
      </motion.header>

      {/* Phones only: on desktop the sidebar sub-menu picks the section. */}
      <motion.div variants={fadeUp} className="lg:hidden">
        <Segmented
          label="Prep section"
          value={tab}
          onChange={setTab}
          options={TABS.map((t) => ({
            value: t.value,
            label: t.value === 'upcoming' ? 'Upcoming' : t.label,
            icon: t.icon,
            count: data ? (t.value === 'upcoming' ? data.interviews.length : t.value === 'answers' ? data.stories.length : data.topics.filter((x) => !x.done).length) : undefined,
          }))}
        />
      </motion.div>

      {/* Section banner: same build for every section, so they read as one family. */}
      <motion.section variants={fadeUp} className="flex flex-wrap items-center gap-x-5 gap-y-4 rounded-xl bg-surface-1 p-5 sm:p-6">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-xl text-primary-ink">{current.icon}</span>
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="text-lg font-semibold tracking-tight text-fg">{current.label}</h2>
          <p className="text-sm leading-relaxed text-fg-muted">{current.intro}</p>
        </div>
        {data && (
          <div className="shrink-0 text-right">
            <p className="text-2xl font-semibold tabular-nums tracking-tight text-fg">{current.stat(data)}</p>
            <p className="text-xs text-fg-subtle">{current.statLabel}</p>
          </div>
        )}
      </motion.section>

      {isPending ? (
        <div className="grid gap-4">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      ) : isError ? (
        <p className="rounded-md bg-danger-soft p-4 text-sm text-danger-fg">{error.message}</p>
      ) : tab === 'upcoming' ? (
        data.interviews.length === 0 ? (
          <EmptyState icon={<CalendarCheck />} title="No interviews yet" body="When an invite arrives, the agent builds a prep pack here." />
        ) : (
          <div className="grid items-start gap-4 xl:grid-cols-2">
            {data.interviews.map((iv) => (
              <InterviewCard key={iv.id} interview={iv} />
            ))}
          </div>
        )
      ) : tab === 'answers' ? (
        <StoryBank stories={data.stories} onEdit={setEditing} />
      ) : (
        <div>
          <Revision topics={data.topics} />
        </div>
      )}

      <Modal open={editing !== null} onOpenChange={(o) => !o && setEditing(null)} title={editing === 'new' ? 'Add an answer' : 'Edit answer'} description="The situation, what you did, and the result.">
        {editing !== null && <StoryForm key={editing === 'new' ? 'new' : editing.id} story={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Modal>
    </motion.div>
  )
}

function Check({ done, onToggle, children, trailing }: { done: boolean; onToggle: () => void; children: ReactNode; trailing?: ReactNode }) {
  return (
    <div className="group flex items-center rounded-md hover:bg-surface-2">
      <button type="button" role="checkbox" aria-checked={done} onClick={onToggle} className="flex min-w-0 flex-1 items-center gap-2.5 px-2 py-1.5 text-left text-sm">
        {done ? <CheckSquare weight="fill" className="size-4.5 shrink-0 text-primary-ink" /> : <Square weight="regular" className="size-4.5 shrink-0 text-fg-subtle" />}
        <span className={cn(done ? 'text-fg-subtle line-through' : 'text-fg')}>{children}</span>
      </button>
      {trailing}
    </div>
  )
}

/* ── Interviews ────────────────────────────────────────────────────── */

const pad = (n: number) => String(n).padStart(2, '0')
const icsDate = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`

function calendarLinks(iv: UpcomingInterview) {
  const start = new Date(iv.at)
  const end = new Date(start.getTime() + 60 * 60_000)
  const title = `${iv.round}: ${iv.title} at ${iv.company}`
  const google = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${icsDate(start)}/${icsDate(end)}&location=${encodeURIComponent(iv.location)}`
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', `DTSTART:${icsDate(start)}`, `DTEND:${icsDate(end)}`, `SUMMARY:${title}`, `LOCATION:${iv.location}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
  return { google, ics, title }
}

function downloadIcs(iv: UpcomingInterview) {
  const { ics } = calendarLinks(iv)
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${iv.company}-interview.ics`.replace(/\s+/g, '-').toLowerCase()
  a.click()
  URL.revokeObjectURL(url)
  toast.success('Calendar file downloaded')
}

function InterviewCard({ interview: iv }: { interview: UpcomingInterview }) {
  const toggle = useToggleChecklist()
  const del = useDeleteInterview()
  const [practising, setPractising] = useState(false)
  const done = iv.checklist.filter((c) => c.done).length

  const remove = async () => {
    const ok = await confirm({
      title: 'Remove this interview?',
      body: `${iv.round} with ${iv.company}, and its prep pack.`,
      confirmLabel: 'Remove',
      danger: true,
    })
    if (ok)
      del.mutate(iv.id, {
        onSuccess: () => toast.success('Interview removed'),
        onError: (e) => toast.error("Couldn't remove it", { body: e.message }),
      })
  }

  return (
    <article className="flex flex-col gap-5 rounded-xl bg-surface-1 p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <h3 className="font-semibold text-fg">{iv.title}</h3>
          <p className="text-sm text-fg-muted">
            {iv.company} · {iv.round}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Badge tone="primary">{relativeTime(iv.at)}</Badge>
          <Menu
            label={`Actions for ${iv.company} interview`}
            trigger={
              <Button size="icon" variant="ghost" aria-label="More actions">
                <DotsThree weight="bold" className="size-5" />
              </Button>
            }
          >
            <MenuSub icon={<CalendarPlus />} label="Add to calendar">
              <MenuItem icon={<GoogleLogo />} onSelect={() => window.open(calendarLinks(iv).google, '_blank', 'noopener,noreferrer')}>
                Google Calendar
              </MenuItem>
              <MenuItem icon={<DownloadSimple />} onSelect={() => downloadIcs(iv)}>
                Apple or Outlook (.ics)
              </MenuItem>
            </MenuSub>
            <MenuItem icon={<Lightning />} onSelect={() => setPractising(true)}>
              Practise questions
            </MenuItem>
            <MenuItem icon={<Copy />} onSelect={() => void copy(iv.likelyQuestions.map((q) => `• ${q}`).join('\n'), 'Questions')}>
              Copy questions
            </MenuItem>
            <MenuSeparator />
            <MenuItem icon={<Trash />} danger onSelect={() => void remove()}>
              Remove interview
            </MenuItem>
          </Menu>
        </div>
      </div>

      <p className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-fg-muted">
        <span className="flex items-center gap-1.5">
          <CalendarBlank className="size-4 text-fg-subtle" /> {dateTime(iv.at)}
        </span>
        <span className="flex items-center gap-1.5">
          <MapPin className="size-4 text-fg-subtle" /> {iv.location}
        </span>
      </p>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium text-fg-muted">Checklist</span>
          <span className="tabular-nums text-fg-subtle">
            {done}/{iv.checklist.length}
          </span>
        </div>
        <Progress value={done} max={iv.checklist.length} label="Checklist progress" />
        <ul>
          {iv.checklist.map((c) => (
            <li key={c.id}>
              <Check
                done={c.done}
                onToggle={() =>
                  toggle.mutate({
                    interviewId: iv.id,
                    itemId: c.id,
                    done: !c.done,
                  })
                }
              >
                {c.label}
              </Check>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-auto flex items-center justify-between gap-3 rounded-lg bg-surface-2 p-3">
        <p className="text-sm text-fg-muted">
          <span className="font-semibold text-fg">{iv.likelyQuestions.length}</span> likely questions
        </p>
        <Button size="sm" variant="secondary" leading={<Lightning />} onClick={() => setPractising(true)}>
          Practise
        </Button>
      </div>

      <Modal open={practising} onOpenChange={setPractising} title={`Practise: ${iv.company}`} description={`${iv.round} · ${iv.title}`}>
        <Practice questions={iv.likelyQuestions} onDone={() => setPractising(false)} />
      </Modal>
    </article>
  )
}

/** One question at a time: say your answer out loud, then move on. */
function Practice({ questions, onDone }: { questions: string[]; onDone: () => void }) {
  const [i, setI] = useState(0)
  const last = i === questions.length - 1
  return (
    <div className="space-y-6">
      <Progress value={i + 1} max={questions.length} label="Question progress" />
      <div className="min-h-28 space-y-2">
        <p className="text-xs font-medium text-fg-subtle">
          Question {i + 1} of {questions.length}
        </p>
        <p className="text-lg font-semibold leading-snug text-fg">{questions[i]}</p>
        <p className="text-sm text-fg-muted">Answer out loud in about two minutes. Use a story from your bank.</p>
      </div>
      <div className="flex justify-between gap-3">
        <Button variant="ghost" leading={<ArrowLeft />} disabled={i === 0} onClick={() => setI((n) => n - 1)}>
          Back
        </Button>
        {last ? (
          <Button
            onClick={() => {
              toast.success('Practice round done', {
                body: 'Nice work. Run it again the day before.',
              })
              onDone()
            }}
          >
            Finish
          </Button>
        ) : (
          <Button trailing={<ArrowRight />} onClick={() => setI((n) => n + 1)}>
            Next
          </Button>
        )}
      </div>
    </div>
  )
}

function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <div className="h-full rounded-full bg-primary transition-[width] duration-500 ease-soft" style={{ width: `${max ? (value / max) * 100 : 0}%` }} />
    </div>
  )
}

/* ── Story bank ────────────────────────────────────────────────────── */

const withoutId = ({ title, competency, situation, action, result }: Story): NewStory => ({ title, competency, situation, action, result })
const storyText = (s: Story) => `${s.title}\n\nSituation: ${s.situation}\nAction: ${s.action}\nResult: ${s.result}`

function StoryBank({ stories, onEdit }: { stories: Story[]; onEdit: (s: Story | 'new') => void }) {
  const [filter, setFilter] = useState<Competency | null>(null)
  const shown = filter ? stories.filter((s) => s.competency === filter) : stories

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {COMPETENCIES.map((c) => (
          <Chip key={c} selected={filter === c} onToggle={() => setFilter((f) => (f === c ? null : c))}>
            {label(c)}
          </Chip>
        ))}
      </div>
      {shown.length === 0 ? (
        <EmptyState
          icon={<BookOpen />}
          title={filter ? `No ${label(filter).toLowerCase()} answers` : 'No answers yet'}
          body="Write a few STAR stories once and reuse them in every interview."
          action={
            <Button size="sm" leading={<Plus />} onClick={() => onEdit('new')}>
              Add answer
            </Button>
          }
        />
      ) : (
        // One panel, answers as rows split by a hairline (a pseudo-element: borders are off).
        <ul className="overflow-hidden rounded-xl bg-surface-1">
          {shown.map((s) => (
            <StoryCard key={s.id} story={s} onEdit={() => onEdit(s)} />
          ))}
        </ul>
      )}
    </div>
  )
}

function StoryCard({ story: s, onEdit }: { story: Story; onEdit: () => void }) {
  const del = useDeleteStory()
  const add = useAddStory()
  const remove = async () => {
    const ok = await confirm({
      title: 'Delete this answer?',
      body: s.title,
      confirmLabel: 'Delete',
      danger: true,
    })
    if (!ok) return
    const rest = withoutId(s)
    del.mutate(s.id, {
      onSuccess: () =>
        toast.success('Answer deleted', {
          action: { label: 'Undo', onClick: () => add.mutate(rest) },
        }),
      onError: (e) => toast.error("Couldn't delete it", { body: e.message }),
    })
  }
  const duplicate = () => {
    const rest = withoutId(s)
    add.mutate({ ...rest, title: `${s.title} (copy)` }, { onSuccess: () => toast.success('Answer duplicated') })
  }

  return (
    <li className="relative space-y-4 p-5 before:absolute before:inset-x-5 before:top-0 before:h-px before:bg-surface-3 first:before:hidden sm:p-6 sm:before:inset-x-6">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-semibold text-fg">{s.title}</h3>
        <div className="-mr-2 -mt-1 flex shrink-0 items-center gap-1">
          <Badge>{label(s.competency)}</Badge>
          <Menu
            label={`Actions for ${s.title}`}
            trigger={
              <Button size="icon" variant="ghost" aria-label="More actions">
                <DotsThree weight="bold" className="size-5" />
              </Button>
            }
          >
            <MenuItem icon={<PencilSimple />} onSelect={onEdit}>
              Edit
            </MenuItem>
            <MenuItem icon={<CopySimple />} onSelect={duplicate}>
              Duplicate
            </MenuItem>
            <MenuItem icon={<Copy />} onSelect={() => void copy(storyText(s), 'Answer')}>
              Copy as text
            </MenuItem>
            <MenuSeparator />
            <MenuItem icon={<Trash />} danger onSelect={() => void remove()}>
              Delete
            </MenuItem>
          </Menu>
        </div>
      </div>
      <dl className="grid gap-3 text-sm sm:grid-cols-3">
        {(
          [
            ['Situation', s.situation],
            ['Action', s.action],
            ['Result', s.result],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="space-y-2 rounded-lg bg-surface-2 p-4">
            <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary-ink">
              <span className="grid size-5 place-items-center rounded-sm bg-primary-soft text-[0.6875rem]">{k[0]}</span>
              {k}
            </dt>
            <dd className="leading-relaxed text-fg">{v}</dd>
          </div>
        ))}
      </dl>
    </li>
  )
}

function StoryForm({ story, onDone }: { story: Story | null; onDone: () => void }) {
  const add = useAddStory()
  const edit = useUpdateStory()
  const [f, setF] = useState<NewStory>(
    story
      ? {
          title: story.title,
          competency: story.competency,
          situation: story.situation,
          action: story.action,
          result: story.result,
        }
      : {
          title: '',
          competency: 'impact',
          situation: '',
          action: '',
          result: '',
        },
  )
  const set = (k: keyof NewStory) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }))
  const pending = add.isPending || edit.isPending
  const error = add.error ?? edit.error

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const done = {
      onSuccess: () => (toast.success(story ? 'Answer updated' : 'Answer added'), onDone()),
    }
    if (story) edit.mutate({ ...f, id: story.id }, done)
    else add.mutate(f, done)
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Title">
        <Input value={f.title} onChange={set('title')} placeholder="Shipped offline sync in two weeks" required autoFocus />
      </Field>
      <div className="space-y-2">
        <p className="text-sm font-medium text-fg">Shows</p>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Competency">
          {COMPETENCIES.map((c) => (
            <Chip key={c} selected={f.competency === c} onToggle={() => setF((s) => ({ ...s, competency: c }))}>
              {label(c)}
            </Chip>
          ))}
        </div>
      </div>
      <Field label="Situation and task">
        <Textarea rows={2} value={f.situation} onChange={set('situation')} required />
      </Field>
      <Field label="What you did">
        <Textarea rows={2} value={f.action} onChange={set('action')} required />
      </Field>
      <Field label="Result">
        <Textarea rows={2} value={f.result} onChange={set('result')} required />
      </Field>
      {error && <p className="text-sm text-danger-fg">{error.message}</p>}
      <div className="flex justify-end gap-3 pt-1">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          {story ? 'Save changes' : 'Add answer'}
        </Button>
      </div>
    </form>
  )
}

/* ── Revision topics ───────────────────────────────────────────────── */

function Revision({ topics }: { topics: Topic[] }) {
  const toggle = useToggleTopic()
  const add = useAddTopic()
  const del = useDeleteTopic()
  const [draft, setDraft] = useState('')
  const done = topics.filter((t) => t.done).length

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const v = draft.trim()
    if (!v) return
    add.mutate(v, {
      onSuccess: () => (setDraft(''), toast.success('Topic added')),
    })
  }
  const remove = (t: Topic) =>
    del.mutate(t.id, {
      onSuccess: () =>
        toast.success('Topic removed', {
          action: { label: 'Undo', onClick: () => add.mutate(t.label) },
        }),
    })

  return (
    <div className="space-y-4 rounded-xl bg-surface-1 p-5 sm:p-6">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-fg">Progress</span>
        <span className="tabular-nums text-fg-muted">
          {done} of {topics.length} done
        </span>
      </div>
      <Progress value={done} max={topics.length} label="Revision progress" />
      {topics.length === 0 ? (
        <p className="py-4 text-center text-sm text-fg-muted">Nothing to revise yet.</p>
      ) : (
        <ul className="space-y-0.5">
          {topics.map((t) => (
            <li key={t.id}>
              <Check
                done={t.done}
                onToggle={() => toggle.mutate({ id: t.id, done: !t.done })}
                trailing={
                  <button
                    type="button"
                    aria-label={`Remove ${t.label}`}
                    onClick={() => remove(t)}
                    className="mr-1 grid size-7 shrink-0 place-items-center rounded-md text-fg-subtle opacity-0 transition-opacity hover:bg-surface-3 hover:text-fg focus-visible:opacity-100 group-hover:opacity-100"
                  >
                    <X weight="regular" className="size-4" />
                  </button>
                }
              >
                {t.label}
              </Check>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} className="flex gap-2">
        <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add a topic, e.g. System design" aria-label="New topic" className="flex-1" />
        <Button type="submit" variant="secondary" size="icon" aria-label="Add topic" loading={add.isPending} disabled={!draft.trim()}>
          <Plus />
        </Button>
      </form>
    </div>
  )
}
