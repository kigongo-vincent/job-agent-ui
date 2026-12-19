import { Slot } from '@radix-ui/react-slot'
import { CircleNotch } from '@phosphor-icons/react'
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'

/**
 * primary   = the single main action on a screen (use once per view)
 * secondary = everything else that's a button
 * ghost     = low-emphasis (Back, Skip, icon actions)
 * danger    = destructive
 */
const variants = {
  primary: 'bg-primary text-primary-fg hover:bg-primary-strong',
  secondary: 'bg-surface-2 text-fg hover:bg-surface-3',
  ghost: 'bg-transparent text-fg-muted hover:bg-surface-2 hover:text-fg',
  danger: 'bg-danger-soft text-danger-fg hover:bg-surface-3',
} as const

const sizes = {
  sm: 'h-8 gap-1.5 px-3 text-sm max-sm:h-9',
  md: 'h-10 gap-2 px-4 text-sm max-sm:h-11',
  lg: 'h-11 gap-2 px-5 text-sm max-sm:h-12 max-sm:text-base',
  icon: 'size-9 max-sm:size-10',
} as const

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof variants
  size?: keyof typeof sizes
  loading?: boolean
  leading?: ReactNode
  trailing?: ReactNode
  asChild?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ variant = 'primary', size = 'md', loading, leading, trailing, asChild, className, children, disabled, ...props }, ref) {
  const Comp = asChild ? Slot : 'button'
  return (
    <Comp
      ref={ref}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex select-none items-center justify-center rounded-md font-semibold whitespace-nowrap',
        'transition-[background-color,color,scale,opacity] duration-150 ease-soft active:scale-[0.97]',
        'disabled:pointer-events-none disabled:opacity-50',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading ? <CircleNotch className="size-4 animate-spin" /> : leading}
          {children}
          {!loading && trailing}
        </>
      )}
    </Comp>
  )
})
