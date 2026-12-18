import { http, HttpResponse } from 'msw'
import type { Job, JobsFilter } from '@/features/jobs'
import type { Insights, Period } from '@/features/insights'
import type { GoogleGrants } from '@/features/auth'
import { STAGES, type Application, type Stage } from '@/features/pipeline'
import type { Story } from '@/features/prep'
import type { Settings } from '@/features/settings'
import { read, write } from '../db'
import { api, latency, unauthorized } from '../utils'
import { ensureDrafts, refresh } from '../drafts'
import type { DraftUpdate } from '@/features/pipeline'
import { jobDetail, logoFor, moreJobs, seedWorkspace, WORKSPACE_VERSION, type Workspace } from '../workspace'

/** The signed-in user's workspace, seeded on first use (older saved mock data has none). */
function ws(): Workspace | null {
  const d = read()
  if (!d.signedIn) return null
  if (!d.workspace || d.workspace.version !== WORKSPACE_VERSION) write((d) => (d.workspace = seedWorkspace(d.onboarding)))
  // Older saved mock data had only 8 jobs: top it up so infinite scroll has something to load.
  if (read().workspace!.jobs.length < 20) write((d) => d.workspace!.jobs.push(...moreJobs(['Software Engineer', 'Backend Developer', 'Frontend Developer'], d.workspace!.jobs.length)))
  // Older saved mock data has no logos: fill them in.
  if (read().workspace!.jobs.some((j) => !j.companyLogo) || read().workspace!.applications.some((a) => a.companyLogo === undefined))
    write((d) => {
      d.workspace!.jobs.forEach((j) => (j.companyLogo ||= logoFor(j.company)))
      d.workspace!.applications.forEach((a) => (a.companyLogo ??= logoFor(a.company)))
    })
  // MTN's logo moved from PNG to SVG: repoint saved mock data.
  if (JSON.stringify(read().workspace).includes('/logos/mtn-uganda.png'))
    write((d) => {
      const fix = (x: { companyLogo: string | null }) => (x.companyLogo = x.companyLogo?.replace('mtn-uganda.png', 'mtn-uganda.svg') ?? null)
      d.workspace!.jobs.forEach(fix)
      d.workspace!.applications.forEach(fix)
    })
  // Draft details (questions + documents) and the "what's missing" line on each draft.
  write((d) => ensureDrafts(d))
  return read().workspace!
}

const update = (fn: (w: Workspace) => void) => write((d) => fn(d.workspace!)).workspace!
const notFound = () => HttpResponse.json({ error: { code: 'not_found', message: 'Not found.' } }, { status: 404 })

const matches = (j: Job, f: JobsFilter) => (f === 'all' ? j.state !== 'skipped' : f === 'new' ? j.state === 'new' && !j.flags.length : f === 'saved' ? j.state === 'saved' : j.flags.length > 0)

/** Deterministic pseudo-random numbers so charts look the same on every reload. */
const wave = (i: number, seed: number) => Math.abs(Math.sin(i * 12.9898 + seed * 78.233)) % 1

export const workspaceHandlers = [
  /* ── Jobs ─────────────────────────────────────────────── */
  http.get(api('/jobs'), async ({ request }) => {
    await latency()
    const w = ws()
    if (!w) return unauthorized()
    const filter = (new URL(request.url).searchParams.get('filter') ?? 'all') as JobsFilter // tab
    const blocked = w.settings.hideBlocked ? w.settings.blocklist.map((b) => b.toLowerCase()) : []
    const p = new URL(request.url).searchParams
    const q = (p.get('q') ?? '').toLowerCase()
    const list = (k: string) => (p.get(k) ?? '').split(',').filter(Boolean)
    const modes = list('workModes')
    const channels = list('channels')
    const minScore = Number(p.get('minScore') ?? 0)
    const postedDays = { '1d': 1, '7d': 7, '30d': 30 }[p.get('posted') ?? ''] ?? null
    const now = Date.now()
    const visible = w.jobs.filter(
      (j) =>
        !blocked.includes(j.company.toLowerCase()) &&
        (!q || [j.title, j.company, j.location, ...j.matched, ...j.missing].some((v) => v.toLowerCase().includes(q))) &&
        (!modes.length || modes.includes(j.workMode)) &&
        (!channels.length || channels.includes(j.channel)) &&
        j.score >= minScore &&
        (postedDays === null || now - new Date(j.postedAt).getTime() <= postedDays * 86_400_000) &&
        (!p.get('salaryListed') || !!j.salary) &&
        (!p.get('closingSoon') || (!!j.deadline && new Date(j.deadline).getTime() - now < 7 * 86_400_000)),
    )
    const filters: JobsFilter[] = ['all', 'new', 'saved', 'flagged']
    const all = visible.filter((j) => matches(j, filter)).sort((a, b) => b.score - a.score)
    // Cursor = index of the next item. A real API would use an opaque cursor.
    const from = Number(p.get('cursor') || 0)
    const limit = Number(p.get('limit') || 10)
    const next = from + limit
    return HttpResponse.json({
      items: all.slice(from, next),
      counts: Object.fromEntries(filters.map((f) => [f, visible.filter((j) => matches(j, f)).length])),
      nextCursor: next < all.length ? String(next) : null,
    })
  }),

  http.get(api('/jobs/:id'), async ({ params }) => {
    await latency()
    const w = ws()
    if (!w) return unauthorized()
    const job = w.jobs.find((j) => j.id === params.id)
    return job ? HttpResponse.json(jobDetail(job, w.jobs)) : notFound()
  }),

  http.patch(api('/jobs/:id'), async ({ params, request }) => {
    await latency()
    if (!ws()) return unauthorized()
    const patch = (await request.json()) as Partial<Pick<Job, 'state' | 'feedback'>>
    const w = update((w) => {
      const j = w.jobs.find((j) => j.id === params.id)
      if (j) Object.assign(j, patch)
    })
    const job = w.jobs.find((j) => j.id === params.id)
    return job ? HttpResponse.json(job) : notFound()
  }),

  http.post(api('/jobs/:id/apply'), async ({ params }) => {
    await latency()
    if (!ws()) return unauthorized()
    const d = read()
    const job = d.workspace!.jobs.find((j) => j.id === params.id)
    if (!job) return notFound()
    if (job.flags.length)
      return HttpResponse.json(
        {
          error: {
            code: 'flagged',
            message: 'This job looks like a scam, so the agent will not apply.',
          },
        },
        { status: 422 },
      )
    // Without Gmail, or with questions the agent cannot answer, it becomes a draft.
    const needsYou = !d.session.grants.gmailSend || job.missing.length > 1
    const w = update((w) => {
      const j = w.jobs.find((j) => j.id === job.id)!
      j.state = 'applied'
      w.applications.unshift({
        id: `app_${Date.now()}`,
        title: j.title,
        company: j.company,
        companyLogo: j.companyLogo,
        stage: needsYou ? 'draft' : 'submitted',
        detail: needsYou ? null : 'Sent by the agent',
        channel: j.channel,
        missing: needsYou ? Math.max(1, j.missing.length) : 0,
        updatedAt: new Date().toISOString(),
        updatedBy: 'system',
      })
    })
    return HttpResponse.json(w.jobs.find((j) => j.id === job.id))
  }),

  /* ── Pipeline ─────────────────────────────────────────── */
  http.get(api('/applications'), async () => {
    await latency()
    const w = ws()
    return w ? HttpResponse.json(w.applications) : unauthorized()
  }),

  http.get(api('/applications/:id/draft'), async ({ params }) => {
    await latency()
    if (!ws()) return unauthorized()
    const d = read()
    const draft = d.drafts?.[String(params.id)]
    return draft ? HttpResponse.json(draft) : notFound()
  }),

  http.put(api('/applications/:id/draft'), async ({ params, request }) => {
    await latency()
    if (!ws()) return unauthorized()
    const body = (await request.json()) as DraftUpdate
    const d = write((d) => applyDraft(d, String(params.id), body))
    const draft = d.drafts?.[String(params.id)]
    return draft ? HttpResponse.json(draft) : notFound()
  }),

  http.post(api('/applications/:id/send'), async ({ params, request }) => {
    await latency()
    if (!ws()) return unauthorized()
    const id = String(params.id)
    const body = (await request.json()) as DraftUpdate
    const d = write((d) => applyDraft(d, id, body))
    const app = d.workspace!.applications.find((a) => a.id === id)
    if (!app || !d.drafts?.[id]) return notFound()
    if (app.missing > 0) return HttpResponse.json({ error: { code: 'incomplete', message: `${app.needs} still needed before it can be sent.` } }, { status: 422 })
    const w = update((w) => {
      const a = w.applications.find((a) => a.id === id)!
      Object.assign(a, { stage: 'submitted', detail: 'Sent by you', missing: 0, needs: null, updatedAt: new Date().toISOString(), updatedBy: 'user' })
    })
    return HttpResponse.json(w.applications.find((a) => a.id === id))
  }),

  http.patch(api('/applications/:id'), async ({ params, request }) => {
    await latency()
    if (!ws()) return unauthorized()
    const { stage, detail = null } = (await request.json()) as {
      stage: Stage
      detail?: string | null
    }
    if (!STAGES.includes(stage)) return HttpResponse.json({ error: { code: 'invalid', message: 'Unknown stage.' } }, { status: 422 })
    const w = update((w) => {
      const a = w.applications.find((a) => a.id === params.id)
      if (a)
        Object.assign(a, {
          stage,
          detail,
          missing: stage === 'draft' ? a.missing : 0,
          updatedAt: new Date().toISOString(),
          updatedBy: 'user',
        })
    })
    const app = w.applications.find((a) => a.id === params.id)
    return app ? HttpResponse.json(app) : notFound()
  }),

  http.post(api('/applications'), async ({ request }) => {
    await latency()
    if (!ws()) return unauthorized()
    const input = (await request.json()) as Pick<Application, 'title' | 'company' | 'stage'> & Partial<Application>
    if (input.id) {
      const restored = input as Application
      update((w) => w.applications.unshift(restored))
      return HttpResponse.json(restored, { status: 201 })
    }
    const app: Application = {
      ...input,
      companyLogo: null,
      id: `app_${Date.now()}`,
      detail: 'Added by you',
      channel: 'manual',
      missing: 0,
      updatedAt: new Date().toISOString(),
      updatedBy: 'user',
    }
    update((w) => w.applications.unshift(app))
    return HttpResponse.json(app, { status: 201 })
  }),

  http.delete(api('/applications/:id'), async ({ params }) => {
    await latency()
    if (!ws()) return unauthorized()
    update((w) => (w.applications = w.applications.filter((a) => a.id !== params.id)))
    return new HttpResponse(null, { status: 204 })
  }),

  /** Clear closed applications (Settings → Data). */
  http.delete(api('/applications'), async ({ request }) => {
    await latency()
    if (!ws()) return unauthorized()
    const onlyClosed = new URL(request.url).searchParams.get('stage') === 'closed'
    update((w) => (w.applications = onlyClosed ? w.applications.filter((a) => a.stage !== 'closed') : []))
    return new HttpResponse(null, { status: 204 })
  }),

  /** Undo an apply: the job goes back to the list and its application is removed. */
  http.delete(api('/jobs/:id/apply'), async ({ params }) => {
    await latency()
    if (!ws()) return unauthorized()
    const w = update((w) => {
      const j = w.jobs.find((j) => j.id === params.id)
      if (!j) return
      j.state = 'new'
      const i = w.applications.findIndex((a) => a.title === j.title && a.company === j.company)
      if (i >= 0) w.applications.splice(i, 1)
    })
    const job = w.jobs.find((j) => j.id === params.id)
    return job ? HttpResponse.json(job) : notFound()
  }),

  http.put(api('/prep/stories/:id'), async ({ params, request }) => {
    await latency()
    if (!ws()) return unauthorized()
    const story = (await request.json()) as Omit<Story, 'id'>
    const w = update((w) => {
      const i = w.prep.stories.findIndex((s) => s.id === params.id)
      if (i >= 0) w.prep.stories[i] = { ...story, id: params.id as string }
    })
    return HttpResponse.json(w.prep)
  }),

  http.delete(api('/prep/stories/:id'), async ({ params }) => {
    await latency()
    if (!ws()) return unauthorized()
    const w = update((w) => (w.prep.stories = w.prep.stories.filter((s) => s.id !== params.id)))
    return HttpResponse.json(w.prep)
  }),

  http.post(api('/prep/topics'), async ({ request }) => {
    await latency()
    if (!ws()) return unauthorized()
    const { label } = (await request.json()) as { label: string }
    const w = update((w) => w.prep.topics.push({ id: `tp_${Date.now()}`, label, done: false }))
    return HttpResponse.json(w.prep, { status: 201 })
  }),

  http.delete(api('/prep/topics/:id'), async ({ params }) => {
    await latency()
    if (!ws()) return unauthorized()
    const w = update((w) => (w.prep.topics = w.prep.topics.filter((t) => t.id !== params.id)))
    return HttpResponse.json(w.prep)
  }),

  http.delete(api('/prep/interviews/:id'), async ({ params }) => {
    await latency()
    if (!ws()) return unauthorized()
    const w = update((w) => (w.prep.interviews = w.prep.interviews.filter((i) => i.id !== params.id)))
    return HttpResponse.json(w.prep)
  }),

  http.post(api('/integrations/google/revoke'), async ({ request }) => {
    await latency()
    if (!ws()) return unauthorized()
    const { scopes } = (await request.json()) as {
      scopes: (keyof GoogleGrants)[]
    }
    const d = write((d) => scopes.forEach((k) => (d.session.grants[k] = false)))
    return HttpResponse.json({ grants: d.session.grants })
  }),

  /** Delete the account: everything goes, and the user is signed out. */
  http.delete(api('/account'), async () => {
    await latency()
    if (!ws()) return unauthorized()
    localStorage.removeItem('ja.mock-db')
    return new HttpResponse(null, { status: 204 })
  }),

  /* ── Prep ─────────────────────────────────────────────── */
  http.get(api('/prep'), async () => {
    await latency()
    const w = ws()
    return w ? HttpResponse.json(w.prep) : unauthorized()
  }),

  http.patch(api('/prep/interviews/:iv/checklist/:item'), async ({ params, request }) => {
    await latency()
    if (!ws()) return unauthorized()
    const { done } = (await request.json()) as { done: boolean }
    const w = update((w) => {
      const item = w.prep.interviews.find((i) => i.id === params.iv)?.checklist.find((c) => c.id === params.item)
      if (item) item.done = done
    })
    return HttpResponse.json(w.prep)
  }),

  http.patch(api('/prep/topics/:id'), async ({ params, request }) => {
    await latency()
    if (!ws()) return unauthorized()
    const { done } = (await request.json()) as { done: boolean }
    const w = update((w) => {
      const t = w.prep.topics.find((t) => t.id === params.id)
      if (t) t.done = done
    })
    return HttpResponse.json(w.prep)
  }),

  http.post(api('/prep/stories'), async ({ request }) => {
    await latency()
    if (!ws()) return unauthorized()
    const story = (await request.json()) as Omit<Story, 'id'>
    const w = update((w) => w.prep.stories.unshift({ ...story, id: `st_${Date.now()}` }))
    return HttpResponse.json(w.prep, { status: 201 })
  }),

  /* ── Insights ─────────────────────────────────────────── */
  http.get(api('/insights'), async ({ request }) => {
    await latency()
    const w = ws()
    if (!w) return unauthorized()
    const period = (new URL(request.url).searchParams.get('period') ?? '30d') as Period
    const scale = period === '7d' ? 0.3 : period === '30d' ? 1 : 2.6
    const seed = period.length + scale
    const r = (i: number, k = 0) => wave(i, seed + k)

    // Seven days, or weekly buckets for 30/90 days.
    const buckets = period === '7d' ? 7 : period === '30d' ? 5 : 13
    const activity = Array.from({ length: buckets }, (_, i) => {
      const daysBack = period === '7d' ? buckets - 1 - i : (buckets - 1 - i) * 7
      const date = new Date(Date.now() - daysBack * 86_400_000)
      // A gentle upward trend, so the chart tells a story.
      const sent = Math.round(2 + (i / buckets) * (period === '7d' ? 2 : 6) + r(i) * (period === '7d' ? 3 : 9))
      const responses = Math.round(sent * (0.15 + r(i, 1) * 0.25))
      return {
        key: date.toISOString().slice(0, 10),
        label:
          period === '7d'
            ? date.toLocaleDateString(undefined, { weekday: 'short' })
            : date.toLocaleDateString(undefined, {
                day: 'numeric',
                month: 'short',
              }),
        sent,
        responses,
        interviews: Math.round(responses * (0.3 + r(i, 2) * 0.3)),
      }
    })

    const sum = (k: 'sent' | 'responses' | 'interviews') => activity.reduce((n, a) => n + a[k], 0)
    const applied = sum('sent')
    const responded = sum('responses')
    const interview = Math.max(1, sum('interviews'))
    const offer = Math.max(period === '7d' ? 0 : 1, Math.round(interview * 0.25))
    const ghosted = Math.round(applied * (0.22 + r(3) * 0.1))
    const rejected = Math.max(0, Math.round((responded - interview) * 0.6))

    const sources = [
      { name: 'Referrals', share: 0.08, rate: 0.55 },
      { name: 'Company sites', share: 0.3, rate: 0.32 },
      { name: 'Local boards', share: 0.32, rate: 0.18 },
      { name: 'Remote boards', share: 0.22, rate: 0.12 },
      { name: 'LinkedIn', share: 0.08, rate: 0.09 },
    ].map((s) => {
      const n = Math.max(1, Math.round(applied * s.share))
      return { name: s.name, applied: n, responses: Math.round(n * s.rate) }
    })

    const byFit = [
      { label: 'Great fit', share: 0.35, rate: 0.38 },
      { label: 'Good fit', share: 0.4, rate: 0.22 },
      { label: 'Partial fit', share: 0.25, rate: 0.07 },
    ].map((f) => {
      const n = Math.max(1, Math.round(applied * f.share))
      return { label: f.label, applied: n, responses: Math.round(n * f.rate) }
    })

    // Tuesday and Wednesday mornings do best; weekend evenings worst.
    const dayBoost = [1.1, 1.35, 1.3, 1, 0.85, 0.5, 0.45]
    const slotBoost = { Morning: 1.3, Afternoon: 1, Evening: 0.6 } as const
    const timing = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, d) => ({
      day,
      slots: (['Morning', 'Afternoon', 'Evening'] as const).map((slot, k) => {
        const n = Math.max(1, Math.round((applied / 14) * (d < 5 ? 1.2 : 0.5) * (0.7 + r(d * 3 + k, 4) * 0.6)))
        const rate = Math.min(0.7, 0.2 * dayBoost[d]! * slotBoost[slot] * (0.8 + r(d * 3 + k, 5) * 0.4))
        return { slot, applied: n, responses: Math.round(n * rate) }
      }),
    }))

    const replyShape = [0.12, 0.26, 0.28, 0.18, 0.1, 0.06]
    const replyTimes = ['Same day', '1–2 days', '3–5 days', '6–10 days', '11–20 days', '21+ days'].map((label, i) => ({
      label,
      replies: Math.round(responded * replyShape[i]!),
    }))

    const salaryShape = [0.06, 0.14, 0.22, 0.24, 0.17, 0.1, 0.07]
    const matched = Math.round(applied * 3.4)
    const salaries = {
      target: 5,
      bands: salaryShape.map((share, i) => ({
        label: `${2 + i}–${3 + i}M`,
        min: 2 + i,
        jobs: Math.round(matched * share),
      })),
    }

    // The period before, so the headline numbers can show a trend.
    const prev = (v: number, k: number) => v * (0.75 + r(k, 6) * 0.4)
    const responseRate = applied ? responded / applied : 0
    const kpis: Insights['kpis'] = {
      applied: { value: applied, previous: Math.round(prev(applied, 1)) },
      responseRate: { value: responseRate, previous: prev(responseRate, 2) },
      interviewRate: {
        value: interview / Math.max(1, applied),
        previous: prev(interview / Math.max(1, applied), 3),
      },
      avgResponseDays: {
        value: Math.round(3 + r(2) * 5),
        previous: Math.round(4 + r(2, 7) * 5),
      },
      ghostRate: {
        value: ghosted / Math.max(1, applied),
        previous: prev(ghosted / Math.max(1, applied), 4),
      },
      offers: { value: offer, previous: Math.round(prev(offer, 5)) },
    }

    const pct = (n: number) => `${Math.round(n * 100)}%`
    const best = [...sources].sort((a, b) => b.responses / b.applied - a.responses / a.applied)[0]!
    const worst = [...sources].sort((a, b) => a.responses / a.applied - b.responses / b.applied)[0]!
    const tips: Insights['tips'] = [
      {
        tone: 'good',
        text: `${best.name} reply ${pct(best.responses / best.applied)} of the time. Ask for more.`,
      },
      {
        tone: 'warn',
        text: `Partial fits rarely reply (${pct(byFit[2]!.responses / byFit[2]!.applied)}). Skip them.`,
      },
      { tone: 'idea', text: 'Send on Tuesday or Wednesday mornings.' },
      {
        tone: 'idea',
        text: `Learn Kubernetes: ${Math.round(18 * scale)} matches ask for it.`,
      },
      ...(worst.responses / worst.applied < 0.1
        ? [
            {
              tone: 'warn' as const,
              text: `${worst.name} rarely replies. Send fewer there.`,
            },
          ]
        : []),
    ]

    const body: Insights = {
      kpis,
      tips,
      funnel: [
        { stage: 'discovered', label: 'Found', value: matched },
        { stage: 'applied', label: 'Applied', value: applied },
        { stage: 'responded', label: 'Replied', value: responded },
        { stage: 'interview', label: 'Interview', value: interview },
        { stage: 'offer', label: 'Offer', value: offer },
      ],
      activity,
      outcomes: [
        {
          key: 'waiting',
          label: 'Waiting',
          value: Math.max(0, applied - responded - ghosted),
        },
        {
          key: 'replied',
          label: 'Replied',
          value: Math.max(0, responded - interview - rejected),
        },
        {
          key: 'interview',
          label: 'Interview',
          value: Math.max(0, interview - offer),
        },
        { key: 'offer', label: 'Offer', value: offer },
        { key: 'rejected', label: 'Rejected', value: rejected },
        { key: 'ghosted', label: 'Ghosted', value: ghosted },
      ],
      sources,
      byFit,
      timing,
      replyTimes,
      salaries,
      skillGaps: [
        { skill: 'Kubernetes', jobs: Math.round(18 * scale) },
        { skill: 'AWS', jobs: Math.round(15 * scale) },
        { skill: 'GraphQL', jobs: Math.round(11 * scale) },
        { skill: 'Kafka', jobs: Math.round(8 * scale) },
        { skill: 'Java', jobs: Math.round(6 * scale) },
      ],
    }
    return HttpResponse.json(body)
  }),

  /* ── Settings ─────────────────────────────────────────── */
  http.get(api('/settings'), async () => {
    await latency()
    let w = ws()
    if (!w) return unauthorized()
    // A timed pause ends on its own.
    if (w.settings.paused && w.settings.pausedUntil && new Date(w.settings.pausedUntil).getTime() < Date.now()) w = update((w) => Object.assign(w.settings, { paused: false, pausedUntil: null }))
    return HttpResponse.json(w.settings)
  }),

  http.put(api('/settings'), async ({ request }) => {
    await latency()
    if (!ws()) return unauthorized()
    const s = (await request.json()) as Settings
    const w = update((w) => (w.settings = s))
    return HttpResponse.json(w.settings)
  }),
]

function applyDraft(d: ReturnType<typeof read>, id: string, u: DraftUpdate) {
  const draft = d.drafts?.[id]
  const app = d.workspace?.applications.find((a) => a.id === id)
  if (!draft || !app) return
  for (const q of draft.questions) if (q.id in u.answers) q.answer = u.answers[q.id] ?? ''
  for (const r of draft.documents) if (r.id in u.documents) r.docId = u.documents[r.id] ?? null
  if (draft.channel === 'email' && u.message !== null) draft.message = u.message
  refresh(d, app)
  app.updatedAt = new Date().toISOString()
  app.updatedBy = 'user'
}
