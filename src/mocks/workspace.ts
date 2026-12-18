/**
 * Fake workspace data for the Jobs, Pipeline, Prep, Insights and Settings screens.
 * Every company, person and job here is invented.
 */
import type { Company, Job, JobDetail } from '@/features/jobs'
import type { OnboardingState } from '@/features/onboarding'
import type { Application } from '@/features/pipeline'
import type { PrepOverview } from '@/features/prep'
import type { Settings } from '@/features/settings'

export type Workspace = {
  version?: number
  jobs: Job[]
  applications: Application[]
  prep: PrepOverview
  settings: Settings
}

const DAY = 86_400_000
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString()
const ahead = (days: number, hour = 10) => {
  const d = new Date(Date.now() + days * DAY)
  d.setHours(hour, 0, 0, 0)
  return d.toISOString()
}

type Seed = Omit<Job, 'id' | 'title' | 'state' | 'feedback' | 'postedAt' | 'deadline' | 'companyLogo'> & { titleIdx: number; posted: number; closes: number | null }

const SEEDS: Seed[] = [
  {
    titleIdx: 0,
    company: 'Flutterwave',
    location: 'Kampala',
    workMode: 'hybrid',
    salary: 'UGX 4.5M–6M / month',
    source: 'Company careers page',
    channel: 'email',
    posted: 0.2,
    closes: 9,
    score: 92,
    matched: ['Go', 'PostgreSQL', 'Docker', 'REST APIs'],
    missing: ['Kafka'],
    rationale: 'Strong fit: your Go and Postgres work matches 4 of 5 core skills, and the salary is above your floor.',
    flags: [],
  },
  {
    titleIdx: 1,
    company: 'GitLab',
    location: 'Remote, Africa',
    workMode: 'remote',
    salary: 'USD 2,000–2,800 / month',
    source: 'Remote board',
    channel: 'ats',
    posted: 1,
    closes: 14,
    score: 87,
    matched: ['TypeScript', 'React', 'PostgreSQL'],
    missing: ['GraphQL', 'AWS'],
    rationale: 'Good fit for a remote role open to your time zone. Two nice-to-have skills are missing.',
    flags: [],
  },
  {
    titleIdx: 0,
    company: 'Andela',
    location: 'Kampala',
    workMode: 'onsite',
    salary: null,
    source: 'Local job board',
    channel: 'form',
    posted: 2,
    closes: 5,
    score: 81,
    matched: ['Go', 'Docker', 'Linux'],
    missing: ['Kubernetes'],
    rationale: 'Solid match on the backend stack. Salary is not listed.',
    flags: [],
  },
  {
    titleIdx: 2,
    company: 'SafeBoda',
    location: 'Entebbe',
    workMode: 'hybrid',
    salary: 'UGX 3M–4M / month',
    source: 'LinkedIn',
    channel: 'email',
    posted: 3,
    closes: null,
    score: 74,
    matched: ['React', 'TypeScript'],
    missing: ['React Native', 'Figma'],
    rationale: 'Partial fit: strong on web, but the role leans towards mobile.',
    flags: [],
  },
  {
    titleIdx: 1,
    company: 'Safaricom',
    location: 'Remote, worldwide',
    workMode: 'remote',
    salary: 'USD 1,500 / month',
    source: 'Remote board',
    channel: 'ats',
    posted: 4,
    closes: 20,
    score: 69,
    matched: ['Python', 'PostgreSQL'],
    missing: ['Airflow', 'dbt'],
    rationale: 'Some overlap, but the role is closer to data engineering.',
    flags: [],
  },
  {
    titleIdx: 3,
    company: 'Global Placements Agency',
    location: 'Kampala',
    workMode: 'onsite',
    salary: 'USD 5,000 / month',
    source: 'WhatsApp forward',
    channel: 'email',
    posted: 1,
    closes: 3,
    score: 64,
    matched: ['Go'],
    missing: [],
    rationale: 'Looks like a match on paper, but the posting has several scam signals.',
    flags: ['Asks for a training fee', 'Contact is WhatsApp only', 'Salary far above market'],
  },
  {
    titleIdx: 2,
    company: 'Jumia',
    location: 'Kampala',
    workMode: 'onsite',
    salary: 'UGX 2.5M / month',
    source: 'Local job board',
    channel: 'email',
    posted: 6,
    closes: 2,
    score: 58,
    matched: ['React'],
    missing: ['Vue', 'PHP', 'Laravel'],
    rationale: 'Weak fit: the stack is mostly PHP and Vue.',
    flags: [],
  },
  {
    titleIdx: 0,
    company: 'Absa Bank',
    location: 'Kampala',
    workMode: 'onsite',
    salary: null,
    source: 'Company careers page',
    channel: 'form',
    posted: 8,
    closes: 6,
    score: 77,
    matched: ['Go', 'PostgreSQL', 'Linux'],
    missing: ['Java', 'Oracle'],
    rationale: 'Good backend overlap; the bank also uses Java, which you have not listed.',
    flags: [],
  },
]

/** Self-hosted logos for the invented sample companies (public/logos). */
/** Logos kept as vector files (the rest are PNG). */
const SVG_LOGOS = ['global-placements-agency', 'mtn-uganda']

export const logoFor = (company: string) => {
  const slug = company.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  return `/logos/${slug}.${SVG_LOGOS.includes(slug) ? 'svg' : 'png'}`
}

/** Bump when the sample data changes shape or content; older saved mock data is reseeded. */
export const WORKSPACE_VERSION = 2

const DEFAULT_TITLES = ['Backend Developer', 'Full-stack Developer', 'Frontend Developer', 'Software Engineer']

export function seedWorkspace(onboarding: OnboardingState): Workspace {
  const titles = [...(onboarding.searchProfile?.titles ?? []), ...DEFAULT_TITLES]
  const jobs: Job[] = SEEDS.map(({ titleIdx, posted, closes, ...s }, i) => ({
    ...s,
    id: `job_${i + 1}`,
    title: titles[titleIdx % titles.length] ?? DEFAULT_TITLES[0]!,
    postedAt: ago(posted),
    deadline: closes === null ? null : ahead(closes),
    companyLogo: logoFor(s.company),
    state: i === 7 ? 'applied' : i > 4 ? 'new' : i < 2 ? 'new' : 'saved',
    feedback: null,
  }))

  const app = (id: string, title: string, company: string, stage: Application['stage'], detail: string | null, days: number, extra: Partial<Application> = {}): Application => ({
    id,
    title,
    company,
    companyLogo: logoFor(company),
    stage,
    detail,
    channel: 'email',
    missing: 0,
    updatedAt: ago(days),
    updatedBy: 'inbox_ai',
    ...extra,
  })

  const applications: Application[] = [
    app('app_1', 'Backend Developer', 'MTN Uganda', 'draft', null, 0.1, {
      missing: 2,
      updatedBy: 'system',
      channel: 'form',
    }),
    app('app_2', 'Software Engineer', 'Absa Bank', 'submitted', 'Sent by the agent', 0.5, { updatedBy: 'system', channel: 'form' }),
    app('app_3', 'Full-stack Developer', 'M-KOPA', 'submitted', 'Sent by the agent', 3, { updatedBy: 'system' }),
    app('app_4', 'Go Engineer', 'Airtel Uganda', 'responded', 'Acknowledged', 2),
    app('app_5', 'Backend Developer', 'Chipper Cash', 'responded', 'Take-home assessment', 4, { channel: 'ats' }),
    app('app_6', 'Software Engineer', 'Paystack', 'interview', 'Round 1 booked', 1),
    app('app_7', 'Platform Engineer', 'Shopify', 'interview', 'Final round', 2, { channel: 'ats' }),
    app('app_8', 'Junior Developer', 'Stripe', 'closed', 'Not selected', 10),
    app('app_9', 'Frontend Developer', 'Canonical', 'closed', 'Ghosted', 24, {
      updatedBy: 'system',
    }),
  ]

  const checklist = (done: number) => ['Research the company', 'Pick 3 stories', 'Check the route or link', 'Prepare questions to ask', 'Send a thank-you note'].map((label, i) => ({ id: `c${i}`, label, done: i < done }))

  const prep: PrepOverview = {
    interviews: [
      {
        id: 'iv_1',
        title: 'Software Engineer',
        company: 'Paystack',
        round: 'Round 1, technical',
        at: ahead(1, 10),
        location: 'Google Meet',
        checklist: checklist(2),
        likelyQuestions: ['Walk us through an API you designed.', 'How do you handle a failing background job?', 'Tell us about a bug that took you days to find.'],
      },
      {
        id: 'iv_2',
        title: 'Platform Engineer',
        company: 'Shopify',
        round: 'Final, with the CTO',
        at: ahead(4, 14),
        location: 'Plot 12, Kololo, Kampala',
        checklist: checklist(0),
        likelyQuestions: ['Why do you want to join a small team?', 'How would you cut our cloud bill?', 'Where do you see yourself in two years?'],
      },
    ],
    stories: [
      {
        id: 'st_1',
        title: 'Rebuilt a slow report in a week',
        competency: 'impact',
        situation: 'Month-end reports took 40 minutes and timed out.',
        action: 'Profiled the queries, added two indexes and moved the work to a background job.',
        result: 'Reports ran in under a minute; support tickets about them stopped.',
      },
      {
        id: 'st_2',
        title: 'Disagreed about a release date',
        competency: 'conflict',
        situation: 'A manager wanted to ship with known data-loss bugs.',
        action: 'Showed the risk with a quick demo and proposed a smaller release.',
        result: 'We shipped the smaller release on time and the rest a week later.',
      },
      {
        id: 'st_3',
        title: 'Mentored a new intern',
        competency: 'leadership',
        situation: 'An intern joined with no Git experience.',
        action: 'Paired daily for two weeks and wrote a short onboarding guide.',
        result: 'They shipped their first feature in week three; the guide is still used.',
      },
    ],
    topics: [
      { id: 't1', label: 'Go concurrency: channels and context', done: true },
      { id: 't2', label: 'SQL indexes and query plans', done: true },
      { id: 't3', label: 'System design: a URL shortener', done: false },
      { id: 't4', label: 'HTTP caching and CDNs', done: false },
      { id: 't5', label: 'Behavioural: "Tell me about yourself"', done: false },
    ],
  }

  const settings: Settings = {
    autonomy: onboarding.autonomy ?? {
      level: 'review',
      threshold: 80,
      channels: { email: true, forms: false },
      dailyCap: 10,
    },
    paused: false,
    weeklyCap: 40,
    undoMinutes: 10,
    blocklist: [],
    hideBlocked: true,
    notifications: {
      drafts: true,
      sent: false,
      replies: true,
      interviews: true,
      dailyDigest: true,
    },
  }

  return {
    version: WORKSPACE_VERSION,
    jobs: [...jobs, ...moreJobs(titles, jobs.length)],
    applications,
    prep,
    settings,
  }
}

/* ── Company profiles and full postings (invented) ───────────────── */

const COMPANIES: Record<string, Omit<Company, 'name' | 'logo' | 'openRoles'>> = {
  // Real brands, used only as local demo data. Profiles are kept general; reply times are made up.
  Flutterwave: {
    tagline: 'Payments infrastructure for Africa',
    about: 'Flutterwave helps businesses accept and send payments across Africa and around the world.',
    industry: 'Fintech',
    size: '500+ people',
    founded: 2016,
    headquarters: 'Lagos, Nigeria',
    website: 'https://flutterwave.com',
    verified: true,
    replyDays: 4,
  },
  GitLab: {
    tagline: 'The DevSecOps platform',
    about: 'GitLab builds a single application for planning, building, securing and shipping software. The company is fully remote.',
    industry: 'Software',
    size: '1,000+ people',
    founded: 2014,
    headquarters: 'Remote',
    website: 'https://about.gitlab.com',
    verified: true,
    replyDays: 6,
  },
  Andela: {
    tagline: 'Global technical talent',
    about: 'Andela connects companies with experienced software engineers and technologists, many of them across Africa.',
    industry: 'Tech talent',
    size: '500+ people',
    founded: 2014,
    headquarters: 'New York, USA',
    website: 'https://andela.com',
    verified: true,
    replyDays: 9,
  },
  SafeBoda: {
    tagline: 'Rides, delivery and payments',
    about: 'SafeBoda is a ride-hailing and delivery app that started with motorcycle taxis in Kampala.',
    industry: 'Mobility',
    size: '200+ people',
    founded: 2014,
    headquarters: 'Kampala, Uganda',
    website: 'https://safeboda.com',
    verified: true,
    replyDays: null,
  },
  Safaricom: {
    tagline: 'Mobile network and M-PESA',
    about: 'Safaricom is a Kenyan telecom company and the home of M-PESA mobile money.',
    industry: 'Telecoms',
    size: '1,000+ people',
    founded: 1997,
    headquarters: 'Nairobi, Kenya',
    website: 'https://www.safaricom.co.ke',
    verified: true,
    replyDays: 12,
  },
  Jumia: {
    tagline: 'Online shopping in Africa',
    about: 'Jumia is an e-commerce platform with a marketplace, logistics and payments across several African countries.',
    industry: 'E-commerce',
    size: '1,000+ people',
    founded: 2012,
    headquarters: 'Lagos, Nigeria',
    website: 'https://www.jumia.ug',
    verified: true,
    replyDays: 7,
  },
  'Absa Bank': {
    tagline: 'Banking in Uganda',
    about: 'Absa Bank Uganda offers personal, business and corporate banking.',
    industry: 'Banking',
    size: '1,000+ people',
    founded: null,
    headquarters: 'Kampala, Uganda',
    website: 'https://www.absa.co.ug',
    verified: true,
    replyDays: 14,
  },
  'Global Placements Agency': {
    tagline: 'Overseas job placements',
    about: 'No company registration, website or verified address could be found for this agency.',
    industry: 'Recruitment agency',
    size: 'Unknown',
    founded: null,
    headquarters: 'Unknown',
    website: null,
    verified: false,
    replyDays: null,
  },
}

export function jobDetail(job: Job, jobs: Job[]): JobDetail {
  const c = COMPANIES[job.company] ?? {
    tagline: '',
    about: 'No profile yet.',
    industry: 'Unknown',
    size: 'Unknown',
    founded: null,
    headquarters: job.location,
    website: null,
    verified: false,
    replyDays: null,
  }
  const scam = job.flags.length > 0
  return {
    ...job,
    summary: scam
      ? 'We are hiring developers for well-paid roles. A training and processing fee is required before placement. Contact us on WhatsApp to begin.'
      : `${job.company} is looking for a ${job.title.toLowerCase()} to build and run the systems behind its products, working closely with product and design.`,
    responsibilities: scam
      ? ['Pay the training fee', 'Send your ID and bank details']
      : ['Build and maintain APIs and background jobs', 'Review code and help keep quality high', 'Work with product to plan and ship features', 'Monitor and improve performance in production'],
    requirements: scam ? ['Any experience'] : [...job.matched.map((m) => `Experience with ${m}`), ...job.missing.map((m) => `${m} is a plus`), '2+ years building production software'],
    benefits: scam ? [] : ['Health insurance', 'Learning budget', 'Flexible hours', ...(job.workMode !== 'onsite' ? ['Work from home'] : [])],
    profile: {
      ...c,
      name: job.company,
      logo: job.companyLogo,
      openRoles: jobs.filter((j) => j.company === job.company).length,
    },
  }
}

/* ── Extra generated jobs so the list is long enough to scroll ─────── */

const MORE_COMPANIES = ['MTN Uganda', 'M-KOPA', 'Chipper Cash', 'Paystack', 'Shopify', 'Airtel Uganda', 'Stripe', 'Canonical', 'Microsoft', 'Google', 'Wave', 'Vercel']
const SOURCES = ['Local job board', 'Remote board', 'Company careers page', 'LinkedIn']
const SKILLS = ['Go', 'TypeScript', 'React', 'PostgreSQL', 'Docker', 'Kubernetes', 'AWS', 'GraphQL', 'Python', 'Redis']

/** Deterministic, so the list is the same on every reload. */
export function moreJobs(titles: string[], start: number, count = 32): Job[] {
  return Array.from({ length: count }, (_, k) => {
    const i = start + k
    const r = (n: number) => Math.abs(Math.sin(i * 9.17 + n * 3.3)) % 1
    const score = Math.round(48 + r(1) * 46)
    const matched = SKILLS.filter((_, s) => r(s + 2) > 0.55).slice(0, 4)
    const missing = SKILLS.filter((x, s) => !matched.includes(x) && r(s + 9) > 0.75).slice(0, 2)
    const mode = (['remote', 'hybrid', 'onsite'] as const)[Math.floor(r(4) * 3)]!
    return {
      id: `job_${i + 1}`,
      title: titles[i % titles.length] ?? 'Software Engineer',
      company: MORE_COMPANIES[i % MORE_COMPANIES.length]!,
      companyLogo: logoFor(MORE_COMPANIES[i % MORE_COMPANIES.length]!),
      location: mode === 'remote' ? 'Remote, Africa' : ['Kampala', 'Entebbe', 'Jinja', 'Nairobi'][Math.floor(r(5) * 4)]!,
      workMode: mode,
      salary: r(6) > 0.4 ? `UGX ${(2 + Math.round(r(7) * 50) / 10).toFixed(1)}M / month` : null,
      source: SOURCES[Math.floor(r(8) * SOURCES.length)]!,
      channel: (['email', 'form', 'ats'] as const)[Math.floor(r(10) * 3)]!,
      postedAt: ago(Math.round(r(11) * 25)),
      deadline: r(12) > 0.3 ? ahead(Math.round(2 + r(13) * 25)) : null,
      score,
      matched: matched.length ? matched : ['Git'],
      missing,
      rationale: score >= 85 ? 'Strong fit: most of the core skills match.' : score >= 70 ? 'Good fit, with a couple of gaps.' : 'Partial fit: the stack only partly overlaps with yours.',
      flags: [],
      state: 'new',
      feedback: null,
    }
  })
}
