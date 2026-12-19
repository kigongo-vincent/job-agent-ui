import { Check, X } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { spring } from '@/shared/lib/motion'

type ChipProps = {
  children: ReactNode
  selected?: boolean
  onToggle?: () => void
  onRemove?: () => void
  icon?: ReactNode
  className?: string
}

/** Selectable or removable token. Selected = primary tint + check. Static/removable = neutral. */
export function Chip({ children, selected, onToggle, onRemove, icon, className }: ChipProps) {
  const interactive = !!onToggle
  const Comp = interactive ? motion.button : motion.span
  return (
    <Comp
      layout
      type={interactive ? 'button' : undefined}
      aria-pressed={interactive ? !!selected : undefined}
      onClick={onToggle}
      transition={spring.snappy}
      className={cn(
        'inline-flex h-8 items-center max-sm:h-9 gap-1.5 rounded-md px-3 text-sm font-medium transition-colors duration-150',
        selected ? 'bg-primary-soft text-primary-soft-fg' : interactive ? 'bg-surface-2 text-fg-muted hover:bg-surface-3 hover:text-fg' : 'bg-surface-3 text-fg',
        className,
      )}
    >
      {selected && interactive ? <Check className="size-3.5" /> : icon}
      {children}
      {onRemove && (
        <span
          role="button"
          tabIndex={0}
          aria-label="Remove"
          onClick={(e) => {
            e.stopPropagation()
            onRemove()
          }}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRemove()}
          className="hit relative -mr-1 grid size-5 place-items-center rounded-sm text-fg-subtle hover:text-fg"
        >
          <X weight="bold" className="size-3" />
        </span>
      )}
    </Comp>
  )
}
