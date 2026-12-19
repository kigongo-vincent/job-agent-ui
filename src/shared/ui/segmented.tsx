import { motion } from 'motion/react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { spring } from '@/shared/lib/motion'

type Option<T extends string> = {
  value: T
  label: string
  icon?: ReactNode
  count?: number
}

/** Single-choice group with a sliding surface indicator. Scrolls sideways rather than wrapping on narrow screens. */
export function Segmented<T extends string>({ options, value, onChange, className, label }: { options: Option<T>[]; value: T; onChange: (v: T) => void; className?: string; label: string }) {
  const id = useId()
  const track = useRef<HTMLDivElement>(null)
  // Keep the chosen option in view when the row is wider than the screen.
  useEffect(() => {
    const el = track.current
    const on = el?.querySelector<HTMLElement>('[aria-checked=true]')
    if (el && on && el.scrollWidth > el.clientWidth) el.scrollTo({ left: on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' })
  }, [value])
  return (
    <div ref={track} role="radiogroup" aria-label={label} className={cn('relative inline-flex max-w-full overscroll-x-contain overflow-x-auto rounded-lg bg-surface-2 p-1', className)}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn('relative h-9 flex-1 max-sm:h-10 shrink-0 whitespace-nowrap rounded-md px-3.5 text-sm font-medium transition-colors', active ? 'text-fg' : 'text-fg-muted hover:text-fg')}
          >
            {active && <motion.span layoutId={`seg-${id}`} transition={spring.snappy} className="absolute inset-0 rounded-md bg-surface-1" />}
            <span className="relative flex items-center justify-center gap-2">
              {o.icon && <span className={cn('text-base', active ? 'text-primary-ink' : 'text-fg-subtle')}>{o.icon}</span>}
              {o.label}
              {o.count !== undefined && <span className={cn('min-w-5 rounded-sm px-1.5 text-xs tabular-nums leading-5', active ? 'bg-primary-soft text-primary-soft-fg' : 'bg-surface-3 text-fg-muted')}>{o.count}</span>}
            </span>
          </button>
        )
      })}
    </div>
  )
}
