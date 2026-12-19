import { CaretDown, ChatCircleText, EnvelopeSimple, MagnifyingGlass } from '@phosphor-icons/react'
import { useState } from 'react'
import { env } from '@/config/env'
import { Button, Drawer, Input } from '@/shared/ui'

const FAQ: { q: string; a: string; topic: string }[] = [
  {
    topic: 'The agent',
    q: 'What does the agent do on its own?',
    a: 'It searches job sites every few hours, scores each job against your profile and checks it for scams. Depending on your autonomy setting in Settings → Agent, it either asks you first or applies on its own within your daily and weekly limits.',
  },
  {
    topic: 'The agent',
    q: 'How do I stop it sending anything?',
    a: 'Use “Pause sending” on Today or in Settings → Agent. You can pause for an hour, until tomorrow, or until you turn it back on. Nothing is sent while paused.',
  },
  {
    topic: 'The agent',
    q: 'Can I cancel an application after it goes?',
    a: 'Every application waits for the cancel window you set in Settings → Agent (a few minutes by default) before it’s actually sent. Use Undo on the message that appears, or move it back to drafts in Applications.',
  },
  {
    topic: 'Drafts',
    q: 'Why is an application waiting in drafts?',
    a: 'The job asked for something the agent couldn’t supply: an answer it can’t know (like your notice period) or a document you haven’t added. Open it from Today or Applications, fill in what’s missing and send.',
  },
  {
    topic: 'Documents',
    q: 'How do I stop drafts for missing documents?',
    a: 'Add the documents jobs ask for most in Profile → Documents: CV, cover letter, certificates, transcripts, ID and references. With “Auto-attach” on, the agent uses them next time without asking.',
  },
  {
    topic: 'Documents',
    q: 'Who sees my ID or passport?',
    a: 'Only an employer whose job explicitly asks for it, and only when you’ve turned on Auto-attach for it or attached it yourself. It’s never sent with ordinary applications.',
  },
  {
    topic: 'Gmail',
    q: 'Why does Njia need my Gmail?',
    a: 'So applications come from your own address and replies land in your own inbox. The agent reads only replies to applications it sent, to update their status. You can disconnect in Settings → Connections at any time.',
  },
  {
    topic: 'Matches',
    q: 'What do “Great fit” and “Good fit” mean?',
    a: 'They summarise how well your skills, level, location and pay match the job. Open a job and choose “See matching skills” to see exactly which skills matched and which are missing.',
  },
  {
    topic: 'Matches',
    q: 'Why was a job marked as a possible scam?',
    a: 'It showed warning signs such as asking for a fee, asking for bank details up front, or a recruiter address that doesn’t match the company. The agent never applies to these.',
  },
  {
    topic: 'Account',
    q: 'How do I download or delete my data?',
    a: 'Settings → Account has “Export your data” (a JSON file) and “Delete account”, which removes your profile, documents and applications and revokes Google access.',
  },
]

export function HelpDrawer({ open, onOpenChange, onFeedback }: { open: boolean; onOpenChange: (v: boolean) => void; onFeedback: () => void }) {
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const hits = FAQ.filter((f) => !needle || `${f.q} ${f.a} ${f.topic}`.toLowerCase().includes(needle))
  const topics = [...new Set(hits.map((h) => h.topic))]

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title="Help"
      description="Answers to common questions."
      headerExtra={<Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search help" aria-label="Search help" leading={<MagnifyingGlass className="size-4" weight="regular" />} />}
      footer={
        <div className="flex w-full flex-wrap gap-2">
          <Button variant="secondary" leading={<ChatCircleText weight="regular" />} onClick={onFeedback} className="flex-1">
            Send feedback
          </Button>
          {env.supportEmail && (
            <Button variant="secondary" leading={<EnvelopeSimple weight="regular" />} className="flex-1" asChild>
              <a href={`mailto:${env.supportEmail}?subject=Njia%20support`}>Email support</a>
            </Button>
          )}
        </div>
      }
    >
      {hits.length === 0 ? (
        <p className="py-8 text-center text-sm text-fg-muted">No answers match “{q}”. Try other words, or send feedback.</p>
      ) : (
        <div className="space-y-6">
          {topics.map((t) => (
            <section key={t} className="space-y-2">
              <h3 className="text-xs font-semibold tracking-wide text-fg-subtle uppercase">{t}</h3>
              <ul className="grid gap-2">
                {hits
                  .filter((h) => h.topic === t)
                  .map((h) => (
                    <li key={h.q}>
                      <details className="group rounded-lg bg-surface-2 open:bg-surface-2">
                        <summary className="flex cursor-pointer list-none items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-fg hover:bg-surface-3 [&::-webkit-details-marker]:hidden">
                          <span className="flex-1">{h.q}</span>
                          <CaretDown className="size-4 shrink-0 text-fg-subtle transition-transform group-open:rotate-180" weight="regular" />
                        </summary>
                        <p className="px-4 pb-4 text-sm leading-relaxed text-fg-muted">{h.a}</p>
                      </details>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Drawer>
  )
}
