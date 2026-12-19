import { Link } from '@tanstack/react-router'
import { ArrowUpRight } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { cn } from '@/shared/lib/cn'
import { fadeUp } from '@/shared/lib/motion'

/** Neutral metric. `attention` adds a warning dot when the number needs the user. */
export function StatTile({ label, value, icon, attention, to }: { label: string; value: number; icon: ReactNode; attention?: boolean; to: string }) {
  return (
    <motion.div variants={fadeUp}>
      <Link to={to} className="group flex h-full flex-col gap-4 rounded-xl bg-surface-1 p-4 max-sm:relative max-sm:flex-row max-sm:items-center max-sm:gap-3 max-sm:p-3 transition-colors hover:bg-surface-2 sm:p-5">
        <div className="flex items-center justify-between">
          <span className="grid size-8 place-items-center rounded-md bg-surface-2 text-fg-muted transition-colors group-hover:bg-surface-3">{icon}</span>
          {attention ? <span className="size-2 rounded-full bg-warning max-sm:absolute max-sm:top-3 max-sm:right-3" aria-label="Needs attention" /> : <ArrowUpRight className="max-sm:hidden size-4 text-fg-subtle opacity-0 transition-opacity group-hover:opacity-100" />}
        </div>
        <div className="min-w-0">
          <p className={cn('text-2xl font-semibold tabular-nums tracking-tight text-fg max-sm:text-xl max-sm:leading-tight')}>{value}</p>
          <p className="text-sm text-fg-muted max-sm:text-xs">{label}</p>
        </div>
      </Link>
    </motion.div>
  )
}
