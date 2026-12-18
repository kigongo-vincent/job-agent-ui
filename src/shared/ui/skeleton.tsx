import { cn } from '@/shared/lib/cn'

export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cn('animate-pulse rounded-md bg-surface-2', className)} />
