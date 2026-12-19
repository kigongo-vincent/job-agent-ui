import { CaretUpDown } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { usePhone } from '@/shared/hooks/use-phone'
import { cn } from '@/shared/lib/cn'
import { spring } from '@/shared/lib/motion'

type Option<T extends string> = {
  value: T
  label: string
  icon?: ReactNode
  count?: number
}

/**
 * Single-choice group with a sliding surface indicator. On phones it fills the row without
 * icons, and more than four options open the phone's own picker instead of scrolling sideways.
 */
export function Segmented<T extends string>({ options, value, onChange, className, label }: { options: Option<T>[]; value: T; onChange: (v: T) => void; className?: string; label: string }) {
  const id = useId()
  const picker = usePhone() && options.length > 4
  const track = useRef<HTMLDivElement>(null)
  // Keep the chosen option in view when the row is wider than the screen.
  useEffect(() => {
    const el = track.current
    const on = el?.querySelector<HTMLElement>('[aria-checked=true]')
    if (el && on && el.scrollWidth > el.clientWidth) el.scrollTo({ left: on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' })
  }, [value])
  if (picker)
    return (
      <div className={cn('relative w-full', className)}>
        <select
          aria-label={label}
          value={value}
          onChange={(e) => onChange(e.target.value as T)}
          className="h-11 w-full appearance-none rounded-lg bg-surface-2 pr-10 pl-3.5 font-medium text-fg outline-offset-0 focus-visible:outline-2 focus-visible:outline-focus"
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.count === undefined ? o.label : `${o.label} (${o.count})`}
            </option>
          ))}
        </select>
        <CaretUpDown aria-hidden className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-fg-muted" />
      </div>
    )
  return (
    <div ref={track} role="radiogroup" aria-label={label} className={cn('relative inline-flex max-w-full max-sm:flex max-sm:w-full overscroll-x-contain overflow-x-auto rounded-lg bg-surface-2 p-1', className)}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn('relative h-9 flex-1 max-sm:h-10 max-sm:flex-auto shrink-0 max-sm:min-w-0 max-sm:shrink whitespace-nowrap rounded-md px-3.5 max-sm:px-1.5 text-sm font-medium transition-colors', active ? 'text-fg' : 'text-fg-muted hover:text-fg')}
          >
            {active && <motion.span layoutId={`seg-${id}`} transition={spring.snappy} className="absolute inset-0 rounded-md bg-surface-1" />}
            <span className="relative flex items-center justify-center gap-2 max-sm:gap-1.5">
              {o.icon && <span className={cn('text-base max-sm:hidden', active ? 'text-primary-ink' : 'text-fg-subtle')}>{o.icon}</span>}
              <span className="truncate">{o.label}</span>
              {/* Phones drop the zeros, so the names fit. */}
              {o.count !== undefined && <span className={cn(o.count === 0 && 'max-sm:hidden', 'shrink-0 min-w-5 rounded-sm px-1.5 max-sm:px-1 text-xs tabular-nums leading-5', active ? 'bg-primary-soft text-primary-soft-fg' : 'bg-surface-3 text-fg-muted')}>{o.count}</span>}
            </span>
          </button>
        )
      })}
    </div>
  )
}
