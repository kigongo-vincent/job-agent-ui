import { forwardRef, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/shared/lib/cn'

/** Filled, borderless control. Focus lifts it to surface-1 with the shared outline. */
const control =
  'w-full rounded-md bg-surface-2 text-fg placeholder:text-fg-subtle transition-colors duration-150 ' +
  'hover:bg-surface-3 focus:bg-surface-1 focus-visible:outline-2 focus-visible:outline-focus outline-offset-0 ' +
  'disabled:opacity-50 aria-[invalid=true]:bg-danger-soft'

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  leading?: ReactNode
  trailing?: ReactNode
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ className, leading, trailing, ...props }, ref) {
  if (!leading && !trailing) return <input ref={ref} className={cn(control, 'h-10 px-3.5 text-sm max-sm:h-11', className)} {...props} />
  return (
    <div className="relative flex items-center">
      {leading && <span className="pointer-events-none absolute left-3.5 text-fg-subtle">{leading}</span>}
      <input ref={ref} className={cn(control, 'h-10 text-sm max-sm:h-11', leading ? 'pl-10' : 'pl-3.5', trailing ? 'pr-11' : 'pr-3.5', className)} {...props} />
      {trailing && <span className="absolute right-3 text-fg-subtle">{trailing}</span>}
    </div>
  )
})

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...props }, ref) {
  return <textarea ref={ref} className={cn(control, 'min-h-24 resize-none px-3.5 py-2.5 text-sm leading-relaxed', className)} {...props} />
})
