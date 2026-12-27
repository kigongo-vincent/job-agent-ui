import { Link, type LinkProps } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'

export type TabBarItem = { to: LinkProps['to']; label: string; icon: ReactNode; active: boolean; attention?: boolean }

/** Bottom tabs on phones and tablets. Tapping the tab you're on scrolls back to the top. */
export function TabBar({ label, items }: { label: string; items: TabBarItem[] }) {
  return (
    <nav aria-label={label} className="tab-bar shrink-0 select-none bg-surface-1 px-1 pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto grid h-14 max-w-xl auto-cols-fr grid-flow-col">
        {items.map((t) => (
          <li key={t.label}>
            <Link
              to={t.to}
              aria-current={t.active ? 'page' : undefined}
              onClick={(e) => {
                const here = e.currentTarget.pathname === window.location.pathname
                if (here) document.querySelector('.page-scroll')?.scrollTo({ top: 0, behavior: 'smooth' })
              }}
              className={cn('flex h-full flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium leading-none', t.active ? 'font-semibold text-fg' : 'text-fg-muted')}
            >
              <span className={cn('relative text-2xl', t.active && 'text-primary-ink')}>
                {t.icon}
                {t.attention && <span className="absolute -top-0.5 -right-1 size-2 rounded-full bg-warning" aria-label="Needs you" />}
              </span>
              {t.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
