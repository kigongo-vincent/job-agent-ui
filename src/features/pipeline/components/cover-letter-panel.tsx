import { ArrowsClockwise, DownloadSimple, PencilSimple, Sparkle, Trash } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { env } from '@/config/env'
import { useProfile } from '@/features/profile'
import { confirm } from '@/shared/lib/confirm'
import { toast } from '@/shared/lib/toast'
import { Badge, Button, Segmented, Skeleton, Textarea } from '@/shared/ui'
import { useEditCoverLetter, useRemoveCoverLetter, useWriteCoverLetter } from '../api/queries'
import type { Application, CoverLetter, CoverLetterTone, Draft } from '../api/types'

const TONES: { value: CoverLetterTone; label: string }[] = [
  { value: 'warm', label: 'Warm' },
  { value: 'formal', label: 'Formal' },
  { value: 'brief', label: 'Brief' },
]

const SOURCE = {
  ai: { label: 'Written by AI', tone: 'primary' },
  template: { label: 'Formal template', tone: 'neutral' },
  edited: { label: 'Edited by you', tone: 'success' },
} as const

/**
 * Writes a cover letter for this job on demand and shows it as the page the employer gets.
 * The server typesets the same text as a PDF and attaches it, so what you see is what's sent.
 */
export function CoverLetterPanel({ app, draft, onChange }: { app: Application; draft: Draft; onChange: (d: Draft) => void }) {
  const letter = draft.coverLetter
  const write = useWriteCoverLetter()
  const edit = useEditCoverLetter()
  const remove = useRemoveCoverLetter()
  const [tone, setTone] = useState<CoverLetterTone>(letter?.tone ?? 'formal')
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(letter?.text ?? '')

  const attach = (d: Draft) => {
    setText(d.coverLetter?.text ?? '')
    onChange(d)
  }
  const generate = async () => {
    if (letter?.source === 'edited' && !(await confirm({ title: 'Write a new letter?', body: 'Your edits to this one will be replaced.', confirmLabel: 'Write new' }))) return
    write.mutate(
      { id: app.id, tone },
      {
        onSuccess: (d) => {
          attach(d)
          setEditing(false)
          toast.success(letter ? 'New cover letter written' : 'Cover letter written and attached')
        },
        onError: (e) => toast.error('Couldn’t write it', { body: e.message }),
      },
    )
  }
  const saveEdit = () =>
    edit.mutate(
      { id: app.id, text },
      {
        onSuccess: (d) => {
          attach(d)
          setEditing(false)
          toast.success('Cover letter updated')
        },
        onError: (e) => toast.error('Couldn’t save it', { body: e.message }),
      },
    )
  const drop = () =>
    remove.mutate(app.id, {
      onSuccess: (d) => {
        attach(d)
        toast('Cover letter removed')
      },
      onError: (e) => toast.error('Couldn’t remove it', { body: e.message }),
    })

  return (
    <section className="space-y-4" id="need-cover-letter">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-0.5">
          <h3 className="flex items-center gap-2 font-semibold text-fg">
            Cover letter
            {letter && (
              <Badge tone={SOURCE[letter.source].tone} dot>
                {SOURCE[letter.source].label}
              </Badge>
            )}
          </h3>
          <p className="text-sm text-fg-muted">{letter ? 'Attached as a PDF. This is the page they’ll open.' : `Written for ${app.title} at ${app.company} from your profile — nothing invented.`}</p>
        </div>
        <Segmented label="Letter tone" options={TONES} value={tone} onChange={setTone} className="max-sm:flex max-sm:w-full" />
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {write.isPending ? (
          <motion.div key="writing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Paper>
              <div className="space-y-3" aria-label="Writing your letter">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-3 w-64" />
                <div className="h-4" />
                {['w-11/12', 'w-full', 'w-5/6', '', 'w-11/12', 'w-full', 'w-2/3', '', 'w-5/6', 'w-3/5'].map((w, i) => (w ? <Skeleton key={i} className={`h-3 ${w}`} /> : <div key={i} className="h-2" />))}
              </div>
            </Paper>
          </motion.div>
        ) : letter ? (
          <motion.div key={letter.docId} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-3">
            {editing ? (
              <Textarea aria-label="Cover letter text" value={text} onChange={(e) => setText(e.target.value)} rows={16} className="text-sm leading-relaxed" />
            ) : (
              <button type="button" onClick={() => setEditing(true)} className="block w-full text-left" aria-label="Edit the cover letter">
                <LetterPage letter={letter} company={app.company} />
              </button>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {editing ? (
                <>
                  <Button size="sm" loading={edit.isPending} disabled={!text.trim() || text === letter.text} onClick={saveEdit}>
                    Save changes
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => (setText(letter.text), setEditing(false))}>
                    Cancel
                  </Button>
                </>
              ) : (
                <>
                  <Button size="sm" variant="secondary" leading={<ArrowsClockwise />} onClick={generate}>
                    {tone === letter.tone ? 'Rewrite' : `Rewrite ${TONES.find((t) => t.value === tone)?.label.toLowerCase()}`}
                  </Button>
                  <Button size="sm" variant="ghost" leading={<PencilSimple />} onClick={() => setEditing(true)}>
                    Edit
                  </Button>
                  <a
                    href={`${env.apiBase}/applications/${app.id}/cover-letter/pdf`}
                    download={letter.fileName}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
                  >
                    <DownloadSimple className="size-4" /> PDF
                  </a>
                  <Button size="sm" variant="ghost" leading={<Trash />} loading={remove.isPending} onClick={drop} className="ml-auto">
                    Remove
                  </Button>
                </>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="flex flex-col items-start gap-3 rounded-lg bg-surface-2 p-4 sm:flex-row sm:items-center">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-soft-fg">
                <Sparkle className="size-5" />
              </span>
              <p className="flex-1 text-sm text-fg-muted">A letter that links your experience to what this job asks for. You can preview, edit and rewrite it before anything is sent.</p>
              <Button leading={<Sparkle />} onClick={generate}>
                Write cover letter
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

function Paper({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto w-full max-w-2xl rounded-md bg-surface-1 px-5 py-6 sm:px-10 sm:py-10">{children}</div>
}

/** Mirrors the PDF's layout: name, headline, contact, date, recipient, body. */
function LetterPage({ letter, company }: { letter: CoverLetter; company: string }) {
  const profile = useProfile()
  const p = profile.data
  const contact = [p?.email, p?.phone, p?.city].filter(Boolean).join('  ·  ')
  const paragraphs = letter.text.split(/\n\s*\n/).filter((x) => x.trim())

  return (
    <Paper>
      <div className="transition-opacity hover:opacity-90">
        {profile.isPending ? (
          <Skeleton className="h-6 w-48" />
        ) : (
          <>
            <p className="text-xl font-bold tracking-tight text-fg">{p?.fullName}</p>
            {p?.headline && <p className="text-sm text-fg-muted">{p.headline}</p>}
            {contact && <p className="mt-0.5 text-xs text-fg-subtle">{contact}</p>}
          </>
        )}
        <div className="mt-8 space-y-4 text-[0.8125rem] leading-relaxed text-fg">
          <p>{new Date(letter.generatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
          <p>
            Hiring team
            <br />
            {company}
          </p>
          {paragraphs.map((para, i) => (
            <p key={i} className="whitespace-pre-line">
              {para}
            </p>
          ))}
        </div>
        <p className="mt-6 flex items-center gap-1.5 text-xs text-fg-subtle">
          <PencilSimple className="size-3.5" /> <span className="pointer-coarse:hidden">Click</span>
          <span className="hidden pointer-coarse:inline">Tap</span> the letter to edit it
        </p>
      </div>
    </Paper>
  )
}
