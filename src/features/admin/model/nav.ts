import { Briefcase, Buildings, ChartPieSlice, ChatCircleText, Columns, HardDrives, Key, Robot, Sparkle, Users } from '@phosphor-icons/react'

export const ADMIN_NAV = [
  { to: '/admin', label: 'Overview', icon: ChartPieSlice },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/jobs', label: 'Jobs', icon: Briefcase },
  { to: '/admin/companies', label: 'Companies', icon: Buildings },
  { to: '/admin/applications', label: 'Applications', icon: Columns },
  { to: '/admin/crawler', label: 'Crawler', icon: Robot },
  { to: '/admin/ai', label: 'AI', icon: Sparkle },
  { to: '/admin/secrets', label: 'Secrets', icon: Key },
  { to: '/admin/feedback', label: 'Feedback', icon: ChatCircleText },
  { to: '/admin/system', label: 'System', icon: HardDrives },
] as const

const TABS: readonly string[] = ['/admin', '/admin/users', '/admin/jobs', '/admin/crawler']
/** Phones: four pages get a tab, the rest are listed under More. */
export const ADMIN_TABS = ADMIN_NAV.filter((n) => TABS.includes(n.to))
export const ADMIN_MORE = ADMIN_NAV.filter((n) => !TABS.includes(n.to))
