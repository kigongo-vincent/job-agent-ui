import { CaretLeft, DotsThreeOutline, ShieldCheck, SignOut } from '@phosphor-icons/react'
import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useSession, useSignOut } from '@/features/auth'
import { ThemeSwitch } from '@/features/shell'
import { InstallButton, Avatar, Button, Logo, PullToRefresh, TabBar } from '@/shared/ui'
import { ADMIN_MORE, ADMIN_NAV, ADMIN_TABS } from '../model/nav'

/** The admin console frame: its own navigation, separate from the job-seeker app. */
export function AdminShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname })
  const underMore = ADMIN_MORE.some((n) => path.startsWith(n.to))
  return (
    <div className="flex h-dvh flex-col lg:grid lg:grid-cols-[15rem_1fr]">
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

      <PullToRefresh className="lg:h-dvh">
        <div className="page-pad w-full px-(--page-x) pt-[calc(env(safe-area-inset-top)+1.25rem)] pb-8 lg:pt-10 lg:pb-16">
          {underMore && (
            <Link to="/admin/more" className="-mt-2 mb-2 -ml-1.5 inline-flex h-10 items-center gap-1 pr-3 text-base font-medium text-primary-ink lg:hidden">
              <CaretLeft weight="bold" className="size-4.5" /> More
            </Link>
          )}
          {children}
        </div>
      </PullToRefresh>

      <TabBar
        label="Admin"
        items={[
          ...ADMIN_TABS.map(({ to, label, icon: Icon }) => ({ to, label, icon: <Icon />, active: to === '/admin' ? path === to : path.startsWith(to) })),
          { to: '/admin/more', label: 'More', icon: <DotsThreeOutline />, active: path === '/admin/more' || underMore },
        ]}
      />
    </div>
  )
}

function AdminAccount() {
  const { data: session } = useSession()
  const signOut = useSignOut()
  const navigate = useNavigate()
  if (!session) return null
  const out = () => signOut.mutate(undefined, { onSettled: () => void navigate({ to: '/sign-in' }) })

  return (
    <div className="space-y-3">
      <InstallButton size="sm" className="w-full" />
      <div className="flex items-center justify-between rounded-md bg-surface-2 px-3 py-2">
        <span className="text-sm text-fg-muted">Theme</span>
        <ThemeSwitch />
      </div>
      <div className="flex items-center gap-2.5 rounded-md p-2">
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
