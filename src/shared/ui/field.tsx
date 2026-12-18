import { useId, type ReactElement, cloneElement, type ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'

type FieldProps = {
  label: ReactNode
  hint?: ReactNode
  error?: string
  optional?: boolean
  className?: string
  children: ReactElement<{
    id?: string
    'aria-invalid'?: boolean
    'aria-describedby'?: string
  }>
}

export function Field({ label, hint, error, optional, className, children }: FieldProps) {
  const id = useId()
  const descId = `${id}-desc`
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="flex items-baseline justify-between text-sm font-medium text-fg">
        {label}
        {optional && <span className="text-xs font-normal text-fg-subtle">Optional</span>}
      </label>
      {cloneElement(children, {
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': hint || error ? descId : undefined,
      })}
      {(error || hint) && (
        <p id={descId} className={cn('text-xs', error ? 'text-danger-fg' : 'text-fg-subtle')}>
          {error ?? hint}
        </p>
      )}
    </div>
  )
}
