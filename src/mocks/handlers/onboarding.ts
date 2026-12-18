import { http, HttpResponse } from 'msw'
import { ONBOARDING_STEPS, type AutonomySettings, type ManualProfileInput, type MarketChoice, type OnboardingState, type OnboardingStep, type Profile, type SearchProfileDraft } from '@/features/onboarding'
import type { GoogleGrants } from '@/features/auth'
import { read, write } from '../db'
import { CAPITALS, COUNTRIES, TZ_TO_COUNTRY, suggestRoles } from '../fixtures'
import { api, latency, unauthorized } from '../utils'

const idx = (s: OnboardingStep) => ONBOARDING_STEPS.indexOf(s)

/** Mark `from` done and move forward. Never moves the reached step backwards. */
const advance = (o: OnboardingState, from: OnboardingStep) => {
  if (!o.completed.includes(from)) o.completed.push(from)
  const next = ONBOARDING_STEPS[idx(from) + 1] ?? 'done'
  if (idx(next) > idx(o.step)) o.step = next
}

const guard = () => (read().signedIn ? null : unauthorized())

const sampleProfile = (): Profile => {
  const { user } = read().session
  return {
    fullName: user.name,
    headline: 'Software Developer',
    email: user.email,
    phone: '+256 772 000 000',
    city: 'Kampala',
    countryCode: 'UG',
    summary: 'Developer who enjoys building reliable backends and clean interfaces. Comfortable across Go, TypeScript and PostgreSQL.',
    links: [{ label: 'GitHub', url: 'https://github.com/' }],
    skills: ['Go', 'TypeScript', 'React', 'PostgreSQL', 'Docker', 'REST APIs'].map((name, i) => ({ name, years: i < 3 ? 3 : 1 })),
    experience: [
      {
        id: 'exp_1',
        title: 'Backend Developer',
        company: 'Kampala Fintech Ltd',
        start: '2023-02',
        end: null,
        highlights: ['Built payment reconciliation service handling 40k tx/day'],
      },
      {
        id: 'exp_2',
        title: 'Software Developer Intern',
        company: 'Outbox Hub',
        start: '2022-06',
        end: '2022-12',
        highlights: ['Shipped an inventory PWA used by 30 shops'],
      },
    ],
    education: [
      {
        id: 'edu_1',
        school: 'Makerere University',
        degree: 'BSc Computer Science',
        start: '2019-08',
        end: '2023-01',
      },
    ],
    source: 'cv',
  }
}

export const onboardingHandlers = [
  http.get(api('/onboarding'), async () => {
    await latency()
    return guard() ?? HttpResponse.json(read().onboarding)
  }),

  http.patch(api('/onboarding'), async ({ request }) => {
    await latency()
    const { step } = (await request.json()) as { step: OnboardingStep }
    const d = write((d) => {
      if (step === 'done' && d.onboarding.step === 'connect') advance(d.onboarding, 'connect')
    })
    return guard() ?? HttpResponse.json(d.onboarding)
  }),

  http.post(api('/onboarding/cv'), async ({ request }) => {
    await latency()
    await new Promise((r) => setTimeout(r, 1400)) // "parsing"
    const form = await request.formData()
    if (!(form.get('file') instanceof File)) return HttpResponse.json({ error: { code: 'invalid_file', message: 'No file received.' } }, { status: 422 })
    const d = write((d) => {
      d.onboarding.profile = sampleProfile()
      advance(d.onboarding, 'cv')
    })
    return HttpResponse.json(d.onboarding)
  }),

  http.post(api('/onboarding/manual-profile'), async ({ request }) => {
    await latency()
    const input = (await request.json()) as ManualProfileInput
    const d = write((d) => {
      d.onboarding.profile = {
        fullName: input.fullName,
        headline: input.headline,
        email: d.session.user.email,
        phone: input.phone,
        city: input.city,
        countryCode: 'UG',
        summary: input.story.slice(0, 280),
        links: [],
        skills: input.skills.map((name) => ({ name, years: null })),
        experience: [],
        education: [],
        source: 'manual',
      }
      advance(d.onboarding, 'cv')
    })
    return HttpResponse.json(d.onboarding)
  }),

  http.put(api('/onboarding/profile'), async ({ request }) => {
    await latency()
    const profile = (await request.json()) as Profile
    const d = write((d) => {
      d.onboarding.profile = profile
      advance(d.onboarding, 'profile')
    })
    return HttpResponse.json(d.onboarding)
  }),

  http.get(api('/markets'), async () => {
    await latency()
    return HttpResponse.json(COUNTRIES)
  }),

  http.get(api('/markets/detect'), async ({ request }) => {
    await latency()
    const url = new URL(request.url)
    const tz = url.searchParams.get('tz') ?? ''
    const code = TZ_TO_COUNTRY[tz] ?? read().onboarding.profile?.countryCode ?? 'UG'
    const country = COUNTRIES.find((c) => c.code === code) ?? COUNTRIES[0]!
    const city = read().onboarding.profile?.city || CAPITALS[code] || ''
    return HttpResponse.json({
      country,
      city,
      confidence: 0.92,
      signals: [
        { label: 'CV location', value: city || 'n/a' },
        {
          label: 'Phone',
          value: read().onboarding.profile?.phone.slice(0, 4) ?? 'n/a',
        },
        { label: 'Timezone', value: tz || 'unknown' },
      ],
    })
  }),

  http.put(api('/onboarding/market'), async ({ request }) => {
    await latency()
    const market = (await request.json()) as MarketChoice
    const d = write((d) => {
      d.onboarding.market = market
      advance(d.onboarding, 'market')
    })
    return HttpResponse.json(d.onboarding)
  }),

  http.get(api('/roles/suggest'), async ({ request }) => {
    await latency()
    return HttpResponse.json(suggestRoles(new URL(request.url).searchParams.get('q') ?? ''))
  }),

  http.put(api('/onboarding/search-profile'), async ({ request }) => {
    await latency()
    const sp = (await request.json()) as SearchProfileDraft
    const d = write((d) => {
      d.onboarding.searchProfile = sp
      advance(d.onboarding, 'roles')
    })
    return HttpResponse.json(d.onboarding)
  }),

  http.put(api('/onboarding/autonomy'), async ({ request }) => {
    await latency()
    const a = (await request.json()) as AutonomySettings
    const d = write((d) => {
      d.onboarding.autonomy = a
      advance(d.onboarding, 'autonomy')
    })
    return HttpResponse.json(d.onboarding)
  }),

  http.post(api('/integrations/google/authorize'), async ({ request }) => {
    await latency()
    const { scopes } = (await request.json()) as {
      scopes: (keyof GoogleGrants)[]
    }
    const d = write((d) => {
      for (const s of scopes) d.session.grants[s] = true
      advance(d.onboarding, 'connect')
    })
    // Real API: { redirectUrl: "https://accounts.google.com/o/oauth2/v2/auth?..." }
    return HttpResponse.json({
      redirectUrl: null,
      grants: d.session.grants,
      state: d.onboarding,
    })
  }),

  http.post(api('/onboarding/complete'), async () => {
    await latency()
    const d = write((d) => {
      advance(d.onboarding, 'done')
      d.session.onboarding.completed = true
      d.onboardedAt = Date.now()
    })
    return HttpResponse.json(d.session)
  }),
]
