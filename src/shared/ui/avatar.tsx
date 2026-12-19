import { cn } from '@/shared/lib/cn'

export function Avatar({ name, src, className }: { name: string; src?: string | null; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
  return src ? (
    <img src={src} alt={name} className={cn('size-8 shrink-0 rounded-full object-cover', className)} referrerPolicy="no-referrer" />
  ) : (
    <span className={cn('grid size-8 shrink-0 place-items-center rounded-full bg-surface-3 text-xs font-semibold text-fg-muted', className)}>{initials}</span>
  )
}
