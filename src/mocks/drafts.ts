/**
 * Mock draft details: what each held application still needs. The real API derives these
 * from the job post and the employer's form; here they come from a couple of fixed templates.
 */
import type { Application, Draft } from '@/features/pipeline'

import type { read } from './db'
import { logoFor } from './workspace'
import { liveDocs } from './handlers/profile'

type D = ReturnType<typeof read>

const mtnDraft = (a: Application): Draft => ({
  applicationId: a.id,
  reason: 'The form asks two things your profile doesn’t cover, plus a transcript and ID you haven’t added.',
  channel: 'form',
  to: null,
  subject: null,
  message: null,
  questions: [
    { id: 'notice', label: 'What is your notice period?', kind: 'choice', options: ['Available now', '2 weeks', '1 month', '2 months or more'], required: true, answer: '' },
    { id: 'salary', label: 'Expected monthly salary (UGX)', hint: 'Your preferences say UGX 4,500,000 or more.', kind: 'text', required: true, answer: '' },
    { id: 'relocate', label: 'Would you work from the Kampala office 3 days a week?', kind: 'choice', options: ['Yes', 'No', 'Open to discuss'], required: false, answer: '' },
  ],
  documents: [
    { id: 'r_cv', kind: 'cv', label: 'CV', required: true, docId: null },
    { id: 'r_tr', kind: 'transcript', label: 'Academic transcript', required: true, docId: null },
    { id: 'r_id', kind: 'id', label: 'National ID', required: true, docId: null },
    { id: 'r_cl', kind: 'cover_letter', label: 'Cover letter', required: false, docId: null },
  ],
})

const emailDraft = (a: Application, name: string): Draft => ({
  applicationId: a.id,
  reason: `${a.company} asks for a reference letter and a short answer the agent can’t write for you.`,
  channel: 'email',
  to: `Hiring team at ${a.company} (address from the job post)`,
  subject: `Application: ${a.title} · ${name}`,
  message: `Hello ${a.company} team,\n\nI'd like to apply for the ${a.title} role. I've spent the last four years building Go services for payments and logistics, and the work your team describes is close to what I enjoy most.\n\nMy CV and a reference letter are attached. I'd be glad to talk whenever suits you.\n\nKind regards,\n${name}`,
  questions: [{ id: 'why', label: `Why do you want to work at ${a.company}?`, hint: 'Two or three sentences. It goes in the email above your sign-off.', kind: 'long', required: true, answer: '' }],
  documents: [
    { id: 'r_cv', kind: 'cv', label: 'CV', required: true, docId: null },
    { id: 'r_ref', kind: 'reference', label: 'Reference letter', required: true, docId: null },
  ],
})

/** Seed draft details for every draft application, plus one extra email draft the first time. */
export function ensureDrafts(d: D) {
  const w = d.workspace!
  if (!d.drafts) {
    d.drafts = {}
    if (!w.applications.some((a) => a.id === 'app_13'))
      w.applications.unshift({
        id: 'app_13',
        title: 'Senior Go Engineer',
        company: 'Andela',
        companyLogo: logoFor('Andela'),
        stage: 'draft',
        detail: null,
        channel: 'email',
        missing: 0,
        updatedAt: new Date(Date.now() - 3 * 3600_000).toISOString(),
        updatedBy: 'system',
      })
  }
  for (const a of w.applications) if (a.stage === 'draft' && a.channel !== 'manual' && !d.drafts[a.id]) d.drafts[a.id] = a.channel === 'form' ? mtnDraft(a) : emailDraft(a, d.session.user.name)
  for (const a of w.applications) if (d.drafts[a.id]) refresh(d, a)
}

/**
 * Fill empty document slots from the library (auto-attach documents only: that's the
 * "next time it uses those documents" promise), then recount what's missing.
 */
export function refresh(d: D, a: Application) {
  const draft = d.drafts?.[a.id]
  if (!draft) return
  const docs = liveDocs(d)
  for (const r of draft.documents) {
    if (r.docId && !docs.some((x) => x.id === r.docId)) r.docId = null // the file was deleted
    if (!r.docId) r.docId = docs.find((x) => x.kind === r.kind && x.autoAttach && !x.hidden)?.id ?? null
  }
  const qs = draft.questions.filter((q) => q.required && !q.answer.trim()).length
  const missingDocs = draft.documents.filter((r) => r.required && !r.docId)
  a.missing = qs + missingDocs.length
  const parts = [qs ? `${qs} question${qs === 1 ? '' : 's'}` : '', missingDocs.map((r) => r.label).join(', ')].filter(Boolean)
  a.needs = parts.length ? parts.join(' · ') : 'Ready to send'
}
