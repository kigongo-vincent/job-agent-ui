import { CaretDown } from '@phosphor-icons/react'
import { Link, useRouterState } from '@tanstack/react-router'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { spring } from '@/shared/lib/motion'
import { NAV, type NavItem } from './nav-items'

/** Desktop sidebar: each page can open into a sub-menu of its sections (?tab=…). */
export function SideNav() {
  const { pathname, tab } = useRouterState({ select: (s) => ({ pathname: s.location.pathname, tab: (s.location.search as { tab?: string }).tab }) })
  return (
    <nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto">
      <ul className="space-y-0.5">
        {NAV.map((item) => (
          <NavRow key={item.to} item={item} active={item.to === '/' ? pathname === '/' : pathname.startsWith(item.to)} tab={tab} />
        ))}
      </ul>
    </nav>
  )
}

function NavRow({ item, active, tab }: { item: NavItem; active: boolean; tab?: string }) {
  const { to, label, icon: Icon, children } = item
  // Open while you're on the page; you can also open or close it by hand.
  const [manual, setManual] = useState<boolean | null>(null)
  const open = !!children && (manual ?? active)
  const pill = active && !open

  return (
    <li>
      <div className="relative flex items-center">
        <Link to={to} search={{}} className="relative flex flex-1 items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg">
          {pill && <motion.span layoutId="nav-active" transition={spring.gentle} className="absolute inset-0 rounded-md bg-surface-2" />}
          <Icon className={cn('relative size-4.5', active && 'text-primary-ink')} />
          <span className={cn('relative', active && 'text-fg')}>{label}</span>
        </Link>
        {children && (
          <button
            type="button"
            aria-label={open ? `Collapse ${label}` : `Expand ${label}`}
            aria-expanded={open}
            onClick={() => setManual(!open)}
            className="absolute right-1 grid size-7 place-items-center rounded-md text-fg-subtle transition-colors hover:bg-surface-3 hover:text-fg"
          >
            <CaretDown weight="bold" className={cn('size-3 transition-transform duration-200', !open && '-rotate-90')} />
          </button>
        )}
      </div>

      <AnimatePresence initial={false}>
        {open && children && (
          <motion.ul
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
            className="relative ml-[1.15rem] overflow-hidden pl-3"
          >
            {/* Guide line linking the sub-items to their page. */}
            <span aria-hidden className="absolute inset-y-1.5 left-0 w-px bg-surface-3" />
            {children.map((c) => {
              const on = active && (tab ?? undefined) === c.tab
              return (
                <li key={c.label} className="py-px">
                  <Link
                    to={to}
                    search={c.tab ? { tab: c.tab } : {}}
                    aria-current={on ? 'page' : undefined}
                    className={cn('relative flex items-center rounded-md px-2.5 py-1.5 text-sm transition-colors', on ? 'font-medium text-fg' : 'text-fg-muted hover:bg-surface-2 hover:text-fg')}
                  >
                    {on && <motion.span layoutId="nav-active" transition={spring.gentle} className="absolute inset-0 rounded-md bg-surface-2" />}
                    {on && <span aria-hidden className="absolute -left-3 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-primary-ink" />}
                    <span className="relative">{c.label}</span>
                  </Link>
                </li>
              )
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </li>
  )
}
