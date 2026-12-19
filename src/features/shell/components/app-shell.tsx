import { Briefcase, CaretLeft, Columns, House, NotePencil, UserCircle } from '@phosphor-icons/react'
import { Link, useRouterState } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useApplications } from '@/features/pipeline'
import { InstallButton, Logo, PullToRefresh, TabBar } from '@/shared/ui'
import { SideNav } from './side-nav'
import { UserMenu } from './user-menu'

/** Screens reached from the You tab on phones. */
const UNDER_YOU = ['/insights', '/profile', '/settings']

/** Authenticated frame: sidebar on desktop, bottom tabs and full-height screens on phones. */
export function AppShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname })
  const { data: applications } = useApplications()
  const underYou = UNDER_YOU.some((p) => path.startsWith(p))
  const at = (to: string) => path.startsWith(to)

  return (
    <div className="flex h-dvh flex-col lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="hidden h-dvh flex-col gap-8 bg-surface-1 px-3 py-5 lg:flex">
        <Logo className="px-2" />
        <SideNav />
        <div className="space-y-2">
          <InstallButton size="sm" className="w-full" />
          <UserMenu />
        </div>
      </aside>

      <PullToRefresh className="lg:h-dvh">
        <div className="page-pad w-full px-(--page-x) pt-[calc(env(safe-area-inset-top)+1.25rem)] pb-8 lg:py-10">
          {underYou && (
            <Link to="/you" className="-mt-2 mb-2 -ml-1.5 inline-flex h-10 items-center gap-1 pr-3 text-base font-medium text-primary-ink lg:hidden">
              <CaretLeft weight="bold" className="size-4.5" /> You
            </Link>
          )}
          {children}
        </div>
      </PullToRefresh>

      <TabBar
        label="Main"
        items={[
          { to: '/', label: 'Today', icon: <House />, active: path === '/' },
          { to: '/jobs', label: 'Jobs', icon: <Briefcase />, active: at('/jobs') },
          { to: '/pipeline', label: 'Applications', icon: <Columns />, active: at('/pipeline'), attention: applications?.some((a) => a.stage === 'draft') },
          { to: '/prep', label: 'Prep', icon: <NotePencil />, active: at('/prep') },
          { to: '/you', label: 'You', icon: <UserCircle />, active: at('/you') || underYou },
        ]}
      />
    </div>
  )
}
