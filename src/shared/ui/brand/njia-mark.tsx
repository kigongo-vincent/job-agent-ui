import { cn } from '@/shared/lib/cn'

/**
 * Njia mark: one continuous line rising into an "n" and ending at a point:
 * a path arriving at its destination. Drawn with tokens, so it follows the theme.
 */
export function NjiaMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('size-7', className)}>
      <path d="M7 26V14.5a6.5 6.5 0 0 1 13 0V26" className="fill-none stroke-fg" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 26c0-6 2.2-10.5 5-13" className="fill-none stroke-primary-ink" strokeWidth={3} strokeLinecap="round" />
      <circle cx="26.6" cy="8.6" r="2.4" className="fill-primary-ink" />
    </svg>
  )
}
