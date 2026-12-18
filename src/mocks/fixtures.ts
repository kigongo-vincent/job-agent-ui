import type { Country } from '@/features/onboarding'

export const COUNTRIES: Country[] = [
  {
    code: 'UG',
    name: 'Uganda',
    flag: '🇺🇬',
    currency: 'UGX',
    timezone: 'EAT (UTC+3)',
    sources: 14,
  },
  {
    code: 'KE',
    name: 'Kenya',
    flag: '🇰🇪',
    currency: 'KES',
    timezone: 'EAT (UTC+3)',
    sources: 18,
  },
  {
    code: 'TZ',
    name: 'Tanzania',
    flag: '🇹🇿',
    currency: 'TZS',
    timezone: 'EAT (UTC+3)',
    sources: 9,
  },
  {
    code: 'RW',
    name: 'Rwanda',
    flag: '🇷🇼',
    currency: 'RWF',
    timezone: 'CAT (UTC+2)',
    sources: 8,
  },
  {
    code: 'NG',
    name: 'Nigeria',
    flag: '🇳🇬',
    currency: 'NGN',
    timezone: 'WAT (UTC+1)',
    sources: 16,
  },
  {
    code: 'GH',
    name: 'Ghana',
    flag: '🇬🇭',
    currency: 'GHS',
    timezone: 'GMT (UTC+0)',
    sources: 10,
  },
  {
    code: 'ZA',
    name: 'South Africa',
    flag: '🇿🇦',
    currency: 'ZAR',
    timezone: 'SAST (UTC+2)',
    sources: 17,
  },
  {
    code: 'EG',
    name: 'Egypt',
    flag: '🇪🇬',
    currency: 'EGP',
    timezone: 'EET (UTC+2)',
    sources: 11,
  },
  {
    code: 'AE',
    name: 'United Arab Emirates',
    flag: '🇦🇪',
    currency: 'AED',
    timezone: 'GST (UTC+4)',
    sources: 12,
  },
  {
    code: 'GB',
    name: 'United Kingdom',
    flag: '🇬🇧',
    currency: 'GBP',
    timezone: 'GMT (UTC+0)',
    sources: 21,
  },
  {
    code: 'DE',
    name: 'Germany',
    flag: '🇩🇪',
    currency: 'EUR',
    timezone: 'CET (UTC+1)',
    sources: 19,
  },
  {
    code: 'CA',
    name: 'Canada',
    flag: '🇨🇦',
    currency: 'CAD',
    timezone: 'Various',
    sources: 15,
  },
]

export const TZ_TO_COUNTRY: Record<string, string> = {
  'Africa/Kampala': 'UG',
  'Africa/Nairobi': 'KE',
  'Africa/Dar_es_Salaam': 'TZ',
  'Africa/Kigali': 'RW',
  'Africa/Lagos': 'NG',
  'Africa/Accra': 'GH',
  'Africa/Johannesburg': 'ZA',
  'Africa/Cairo': 'EG',
  'Asia/Dubai': 'AE',
  'Europe/London': 'GB',
  'Europe/Berlin': 'DE',
}

export const CAPITALS: Record<string, string> = {
  UG: 'Kampala',
  KE: 'Nairobi',
  TZ: 'Dar es Salaam',
  RW: 'Kigali',
  NG: 'Lagos',
  GH: 'Accra',
  ZA: 'Johannesburg',
  EG: 'Cairo',
  AE: 'Dubai',
  GB: 'London',
  DE: 'Berlin',
  CA: 'Toronto',
}

const ROLE_MAP: { match: RegExp; titles: string[]; skills: string[] }[] = [
  {
    match: /soft|dev|engineer|program|code|backend|frontend|full/i,
    titles: ['Software Engineer', 'Backend Developer', 'Full-stack Developer', 'Golang Engineer', 'Frontend Developer', 'Mobile Developer', 'Software Developer Intern', 'DevOps Engineer'],
    skills: ['Go', 'TypeScript', 'React', 'PostgreSQL', 'Docker'],
  },
  {
    match: /data|analy|scien/i,
    titles: ['Data Analyst', 'Data Scientist', 'BI Analyst', 'Analytics Engineer', 'M&E Officer'],
    skills: ['SQL', 'Python', 'Power BI', 'Excel'],
  },
  {
    match: /design|ui|ux|product/i,
    titles: ['Product Designer', 'UI/UX Designer', 'Graphic Designer', 'Product Manager'],
    skills: ['Figma', 'Prototyping', 'User research'],
  },
  {
    match: /account|financ|audit/i,
    titles: ['Accountant', 'Finance Officer', 'Audit Associate', 'Accounts Assistant'],
    skills: ['QuickBooks', 'IFRS', 'Excel'],
  },
]

export const suggestRoles = (q: string) => {
  const hit = ROLE_MAP.find((r) => r.match.test(q))
  return hit ? { titles: hit.titles, skills: hit.skills } : { titles: [], skills: [] }
}
