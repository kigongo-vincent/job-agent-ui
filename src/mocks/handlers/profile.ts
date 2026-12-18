import { http, HttpResponse } from 'msw'
import type { MarketChoice, Profile, SearchProfileDraft } from '@/features/onboarding'
import { DOC_META, type DocKind, type DocumentPatch, type Preferences } from '@/features/profile'
import { read, write, type MockDocument } from '../db'
import { api, latency, unauthorized } from '../utils'

const notFound = () => HttpResponse.json({ error: { code: 'not_found', message: 'Not found.' } }, { status: 404 })
const DAY = 86_400_000

/** Share of current matches asking for each kind. Fixed numbers so the page looks the same on every reload. */
const DEMAND: Partial<Record<DocKind, number>> = { cv: 1, cover_letter: 0.62, certificate: 0.41, transcript: 0.34, id: 0.18, reference: 0.27, professional: 0.12, portfolio: 0.09 }

type D = ReturnType<typeof read>

/** Seed a CV and a degree certificate the first time documents are needed. */
export function docsOf(d: D): MockDocument[] {
  if (!d.documents) {
    const who = (d.session.user.name || 'My').replace(/\s+/g, '_')
    d.documents = [
      { id: 'doc_cv', kind: 'cv', label: 'CV', fileName: `${who}_CV.pdf`, mime: 'application/pdf', sizeBytes: 184_320, uploadedAt: new Date(Date.now() - 6 * DAY).toISOString(), autoAttach: true },
      {
        id: 'doc_degree',
        kind: 'certificate',
        label: 'BSc Computer Science certificate',
        fileName: 'BSc_certificate.pdf',
        mime: 'application/pdf',
        sizeBytes: 942_080,
        uploadedAt: new Date(Date.now() - 6 * DAY).toISOString(),
        autoAttach: true,
      },
    ]
  }
  return d.documents
}
export const liveDocs = (d: D) => docsOf(d).filter((x) => !x.deletedAt)

const fallbackProfile = (d: D): Profile => ({
  fullName: d.session.user.name,
  headline: '',
  email: d.session.user.email,
  phone: '',
  city: 'Kampala',
  countryCode: 'UG',
  summary: '',
  links: [],
  skills: [],
  experience: [],
  education: [],
  source: 'manual',
})
const fallbackSearch: SearchProfileDraft = { name: 'My search', titles: ['Software Engineer'], seniority: ['mid'], workModes: ['remote', 'hybrid'], opportunityTypes: ['job'], salaryFloor: null, salaryCurrency: 'UGX' }
const fallbackMarket: MarketChoice = { countryCode: 'UG', city: 'Kampala', includeRemote: true, remoteRegions: ['africa'], timezoneOverlapHours: 4, relocationCountries: [] }

export const profileHandlers = [
  http.get(api('/profile'), async () => {
    await latency()
    const d = read()
    if (!d.signedIn) return unauthorized()
    return HttpResponse.json(d.onboarding.profile ?? fallbackProfile(d))
  }),

  http.put(api('/profile'), async ({ request }) => {
    await latency()
    if (!read().signedIn) return unauthorized()
    const p = (await request.json()) as Profile
    write((d) => {
      d.onboarding.profile = p
      d.session.user.name = p.fullName
    })
    return HttpResponse.json(p)
  }),

  http.get(api('/preferences'), async () => {
    await latency()
    const d = read()
    if (!d.signedIn) return unauthorized()
    return HttpResponse.json({ search: d.onboarding.searchProfile ?? fallbackSearch, market: d.onboarding.market ?? fallbackMarket } satisfies Preferences)
  }),

  http.put(api('/preferences'), async ({ request }) => {
    await latency()
    if (!read().signedIn) return unauthorized()
    const p = (await request.json()) as Preferences
    write((d) => {
      d.onboarding.searchProfile = p.search
      d.onboarding.market = p.market
    })
    return HttpResponse.json(p)
  }),

  http.get(api('/documents'), async () => {
    await latency()
    if (!read().signedIn) return unauthorized()
    const items = liveDocs(write(() => {})).filter((x) => !x.hidden)
    return HttpResponse.json({
      items: items.map((x) => ({ id: x.id, kind: x.kind, label: x.label, fileName: x.fileName, mime: x.mime, sizeBytes: x.sizeBytes, uploadedAt: x.uploadedAt, autoAttach: x.autoAttach })),
      demand: DEMAND,
    })
  }),

  http.post(api('/documents'), async ({ request }) => {
    await latency()
    if (!read().signedIn) return unauthorized()
    const form = await request.formData()
    const file = form.get('file')
    const kind = String(form.get('kind')) as DocKind
    const library = form.get('library') !== 'false'
    if (!(file instanceof File)) return HttpResponse.json({ error: { code: 'invalid', message: 'No file was sent.' } }, { status: 422 })
    if (file.size > 10 * 1024 * 1024) return HttpResponse.json({ error: { code: 'too_large', message: 'Files must be 10 MB or smaller.' } }, { status: 413 })
    const doc: MockDocument = {
      id: `doc_${crypto.randomUUID().slice(0, 8)}`,
      kind,
      label: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '),
      fileName: file.name,
      mime: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      uploadedAt: new Date().toISOString(),
      autoAttach: library,
      hidden: !library,
    }
    write((d) => {
      const docs = docsOf(d)
      // Single-file kinds (CV, cover letter, ID): a new upload replaces the old one, which stays restorable.
      if (library && !DOC_META[kind].multiple) docs.forEach((x) => x.kind === kind && !x.hidden && !x.deletedAt && (x.deletedAt = Date.now()))
      docs.push(doc)
    })
    return HttpResponse.json(doc, { status: 201 })
  }),

  http.patch(api('/documents/:id'), async ({ params, request }) => {
    await latency()
    if (!read().signedIn) return unauthorized()
    const patch = (await request.json()) as DocumentPatch
    const d = write((d) => {
      const doc = docsOf(d).find((x) => x.id === params.id)
      if (doc) Object.assign(doc, patch)
    })
    const doc = docsOf(d).find((x) => x.id === params.id)
    return doc ? HttpResponse.json(doc) : notFound()
  }),

  http.delete(api('/documents/:id'), async ({ params }) => {
    await latency()
    if (!read().signedIn) return unauthorized()
    write((d) => docsOf(d).forEach((x) => x.id === params.id && (x.deletedAt = Date.now())))
    return new HttpResponse(null, { status: 204 })
  }),

  http.post(api('/documents/:id/restore'), async ({ params }) => {
    await latency()
    if (!read().signedIn) return unauthorized()
    const d = write((d) => {
      const doc = docsOf(d).find((x) => x.id === params.id)
      if (!doc) return
      // Restoring a replaced single-file kind swaps it back in.
      if (!DOC_META[doc.kind].multiple) docsOf(d).forEach((x) => x.kind === doc.kind && x.id !== doc.id && !x.hidden && !x.deletedAt && (x.deletedAt = Date.now()))
      delete doc.deletedAt
    })
    const doc = docsOf(d).find((x) => x.id === params.id)
    return doc ? HttpResponse.json(doc) : notFound()
  }),

  http.post(api('/feedback'), async ({ request }) => {
    await latency()
    const body = (await request.json()) as { kind: string; message: string; page: string | null }
    write((d) => {
      d.feedback = [...(d.feedback ?? []), { ...body, sentAt: Date.now() }].slice(-50)
    })
    return new HttpResponse(null, { status: 201 })
  }),
]
