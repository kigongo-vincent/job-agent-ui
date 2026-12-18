import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { fadeUp } from '@/shared/lib/motion'

/** A titled panel, matching Settings' blocks. */
export function Section({ title, sub, aside, children, className }: { title: string; sub?: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <motion.section variants={fadeUp} className={cn('space-y-5 rounded-xl bg-surface-1 p-5 sm:p-6', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="font-semibold text-fg">{title}</h2>
          {sub && <p className="text-sm text-fg-muted">{sub}</p>}
        </div>
        {aside}
      </div>
      {children}
    </motion.section>
  )
}
