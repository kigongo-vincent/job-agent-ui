import { Briefcase, Buildings, ChartPieSlice, ChatCircleText, Columns, HardDrives, ShieldCheck, SignOut, Users, Robot, Sparkle, Key } from '@phosphor-icons/react'
import { Link, useNavigate } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useSession, useSignOut } from '@/features/auth'
import { ThemeSwitch } from '@/features/shell'
import { Avatar, Button, Logo } from '@/shared/ui'
import { cn } from '@/shared/lib/cn'

const ADMIN_NAV = [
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

/** The admin console frame: its own navigation, separate from the job-seeker app. */
export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <div className="h-dvh lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="hidden h-dvh flex-col gap-6 bg-surface-1 px-3 py-5 lg:flex">
        <div className="flex items-center justify-between px-2">
          <Logo />
          <span className="inline-flex items-center gap-1 rounded-sm bg-primary-soft px-1.5 py-0.5 text-xs font-medium text-primary-soft-fg">
            <ShieldCheck className="size-3.5" /> Admin
          </span>
        </div>
        <nav aria-label="Admin" className="min-h-0 flex-1 overflow-y-auto">
          <ul className="space-y-0.5">
            {ADMIN_NAV.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <Link
                  to={to}
                  activeOptions={{ exact: to === '/admin' }}
                  className="group flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg data-[status=active]:bg-surface-2 data-[status=active]:text-fg"
                >
                  <Icon className="size-4.5 group-data-[status=active]:text-primary-ink" />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <AdminAccount />
      </aside>

      <div className="flex h-dvh min-w-0 flex-col">
        <header className="space-y-3 px-5 pt-3 lg:hidden">
          <div className="flex items-center justify-between">
            <Logo />
            <AdminAccount compact />
          </div>
          <nav aria-label="Admin" className="-mx-5 overflow-x-auto px-5 pb-1">
            <ul className="flex gap-1">
              {ADMIN_NAV.map(({ to, label }) => (
                <li key={to}>
                  <Link
                    to={to}
                    activeOptions={{ exact: to === '/admin' }}
                    className="block whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium text-fg-muted data-[status=active]:bg-surface-2 data-[status=active]:text-fg"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </header>
        <main className="relative min-h-0 flex-1 overflow-y-auto">
          <div className="page-pad w-full px-(--page-x) pb-16 pt-4 lg:py-10">{children}</div>
        </main>
      </div>
    </div>
  )
}

function AdminAccount({ compact }: { compact?: boolean }) {
  const { data: session } = useSession()
  const signOut = useSignOut()
  const navigate = useNavigate()
  if (!session) return null
  const out = () => signOut.mutate(undefined, { onSettled: () => void navigate({ to: '/sign-in' }) })

  if (compact)
    return (
      <Button size="icon" variant="ghost" aria-label="Sign out" onClick={out}>
        <SignOut className="size-4.5" />
      </Button>
    )
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-md bg-surface-2 px-3 py-2">
        <span className="text-sm text-fg-muted">Theme</span>
        <ThemeSwitch />
      </div>
      <div className={cn('flex items-center gap-2.5 rounded-md p-2')}>
        <Avatar name={session.user.name} src={session.user.avatarUrl} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-fg">{session.user.name}</span>
          <span className="block truncate text-xs text-fg-subtle">{session.user.email}</span>
        </span>
        <Button size="icon" variant="ghost" aria-label="Sign out" onClick={out} loading={signOut.isPending}>
          {!signOut.isPending && <SignOut className="size-4.5" />}
        </Button>
      </div>
    </div>
  )
}
