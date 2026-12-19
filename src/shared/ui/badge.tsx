import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { toneSoft, toneSolid, type Tone } from '@/shared/lib/tone'

/** Status label. Pick a tone only when it carries meaning; otherwise neutral. */
export function Badge({ tone = 'neutral', dot, children, className }: { tone?: Tone; dot?: boolean; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex h-6 shrink-0 items-center whitespace-nowrap gap-1.5 rounded-sm px-2 text-xs font-medium', toneSoft[tone], className)}>
      {dot && <span className={cn('size-1.5 shrink-0 rounded-full', toneSolid[tone])} />}
      {children}
    </span>
  )
}
