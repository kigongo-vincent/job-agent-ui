import { Briefcase, ChartLineUp, Columns, GearSix, House, NotePencil, UserCircle } from '@phosphor-icons/react'

export type NavChild = { label: string; tab?: string }
export type NavItem = { to: string; label: string; short?: string; icon: typeof House; children?: NavChild[] }

/**
 * Main navigation. Only pages made of distinct sections get a sub-menu (`children`, each
 * mapping to the page's ?tab=). Jobs, Applications and Insights already
 * have filter tabs on the page, so they get no sub-menu.
 */
export const NAV: NavItem[] = [
  { to: '/', label: 'Today', icon: House },
  {
    to: '/jobs',
    label: 'Jobs',
    icon: Briefcase,
  },
  {
    to: '/pipeline',
    label: 'Applications',
    short: 'Apps',
    icon: Columns,
  },
  {
    to: '/prep',
    label: 'Interview prep',
    short: 'Prep',
    icon: NotePencil,
    children: [{ label: 'Upcoming' }, { label: 'Answer bank', tab: 'answers' }, { label: 'Revision', tab: 'revision' }],
  },
  {
    to: '/insights',
    label: 'Insights',
    icon: ChartLineUp,
  },
  {
    to: '/profile',
    label: 'Profile',
    icon: UserCircle,
    children: [{ label: 'Details' }, { label: 'Documents', tab: 'documents' }, { label: 'Form answers', tab: 'answers' }, { label: 'Job preferences', tab: 'preferences' }],
  },
  {
    to: '/settings',
    label: 'Settings',
    icon: GearSix,
    children: [{ label: 'Agent' }, { label: 'Notifications', tab: 'notifications' }, { label: 'Connections', tab: 'connections' }, { label: 'Account', tab: 'account' }],
  },
]
