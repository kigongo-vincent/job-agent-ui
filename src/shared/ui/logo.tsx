import { cn } from '@/shared/lib/cn'
import { env } from '@/config/env'
import { NjiaMark } from './brand/njia-mark'

export function Logo({ className, withName = true }: { className?: string; withName?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <NjiaMark />
      {withName && <span className="text-lg font-semibold lowercase tracking-tight text-fg">{env.appName}</span>}
    </span>
  )
}
