import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'

type EmptyStateProps = {
  icon: ReactNode
  title: string
  body?: string
  action?: ReactNode
  className?: string
}

export function EmptyState({ icon, title, body, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center gap-4 rounded-xl bg-surface-1 px-6 py-14 max-sm:py-6 text-center', className)}>
      <span className="grid size-12 place-items-center rounded-lg bg-surface-2 text-2xl text-fg-muted">{icon}</span>
      <div className="max-w-sm space-y-1">
        <h3 className="font-semibold text-fg">{title}</h3>
        {body && <p className="text-sm text-fg-muted">{body}</p>}
      </div>
      {action}
    </div>
  )
}
