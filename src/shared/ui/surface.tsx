import { forwardRef, type HTMLAttributes } from 'react'
import { cn } from '@/shared/lib/cn'
import { toneSoft, type Tone } from '@/shared/lib/tone'

const levels = {
  1: 'bg-surface-1',
  2: 'bg-surface-2',
  3: 'bg-surface-3',
} as const
const pads = { none: '', sm: 'p-4', md: 'p-6', lg: 'p-8' } as const

type SurfaceProps = HTMLAttributes<HTMLDivElement> & {
  level?: keyof typeof levels
  tone?: Tone
  pad?: keyof typeof pads
}

/** A tonal container: hierarchy comes from surface level or tint, never a border or shadow. */
export const Surface = forwardRef<HTMLDivElement, SurfaceProps>(function Surface({ level = 1, tone, pad = 'md', className, ...props }, ref) {
  return <div ref={ref} className={cn('rounded-xl', tone ? toneSoft[tone] : levels[level], pads[pad], className)} {...props} />
})
