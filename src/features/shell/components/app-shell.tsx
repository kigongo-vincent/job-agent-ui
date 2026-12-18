import { Link } from '@tanstack/react-router'
import { useRef, type ReactNode } from 'react'
import { useScrollDirection } from '@/shared/hooks/use-scroll-direction'
import { Logo } from '@/shared/ui'
import { cn } from '@/shared/lib/cn'
import { NAV } from './nav-items'
import { SideNav } from './side-nav'
import { UserMenu } from './user-menu'

/** Authenticated frame: tonal sidebar on desktop, bottom tab bar on mobile. */
export function AppShell({ children }: { children: ReactNode }) {
  const main = useRef<HTMLElement>(null)
  useScrollDirection(main)
  return (
    <div className="h-dvh lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="hidden h-dvh flex-col gap-8 bg-surface-1 px-3 py-5 lg:flex">
        <Logo className="px-2" />
        <SideNav />
        <UserMenu />
      </aside>

      <div className="flex h-dvh min-w-0 flex-col">
        <header className="flex items-center justify-between px-5 py-3 lg:hidden">
          <Logo />
          <div className="w-11">
            <UserMenu compact />
          </div>
        </header>
        <main ref={main} className="min-h-0 flex-1 overflow-y-auto">
          <div className="page-pad w-full px-(--page-x) pb-28 pt-4 lg:py-10">{children}</div>
        </main>
      </div>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 bg-surface-1 px-2 pt-1.5 lg:hidden" style={{ paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))' }}>
        <ul className="grid grid-cols-5">
          {NAV.slice(0, 5).map(({ to, label, short, icon: Icon }) => (
            <li key={to}>
              <Link to={to} search={{}} activeOptions={{ exact: to === '/', includeSearch: false }} className="flex flex-col items-center gap-0.5 rounded-md py-1.5 text-xs font-medium text-fg-subtle">
                {({ isActive }) => (
                  <>
                    <Icon className={cn('size-5', isActive && 'text-primary-ink')} />
                    <span className={cn(isActive && 'text-fg')}>{short ?? label}</span>
                  </>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
