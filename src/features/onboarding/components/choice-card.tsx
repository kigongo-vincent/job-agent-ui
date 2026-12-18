import { CheckCircle } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'

type Props = {
  selected: boolean
  onSelect: () => void
  icon: ReactNode
  title: string
  body: string
  badge?: ReactNode
  role?: 'radio' | 'button'
}

/** Selectable row. Selected = primary tint and a check. Neutral otherwise. */
export function ChoiceCard({ selected, onSelect, icon, title, body, badge, role = 'radio' }: Props) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={role === 'radio' ? selected : undefined}
      onClick={onSelect}
      className={cn('flex w-full items-center gap-3.5 rounded-lg p-3.5 text-left transition-colors duration-150', selected ? 'bg-primary-soft' : 'bg-surface-1 hover:bg-surface-2')}
    >
      <span className={cn('grid size-9 shrink-0 place-items-center rounded-md text-lg', selected ? 'bg-primary text-primary-fg' : 'bg-surface-2 text-fg-muted')}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className={cn('text-sm font-semibold', selected ? 'text-primary-soft-fg' : 'text-fg')}>{title}</span>
          {badge}
        </span>
        <span className={cn('block text-xs leading-relaxed', selected ? 'text-primary-soft-fg' : 'text-fg-muted')}>{body}</span>
      </span>
      {selected && <CheckCircle className="size-5 shrink-0 text-primary-ink" />}
    </button>
  )
}
