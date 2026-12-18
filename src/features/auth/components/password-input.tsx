import { Eye, EyeSlash, Lock } from '@phosphor-icons/react'
import { forwardRef, useState, type InputHTMLAttributes } from 'react'
import { cn } from '@/shared/lib/cn'
import { Input } from '@/shared/ui'
import { passwordScore, SCORE_LABEL } from '../model/password'

/** Password field with a show/hide toggle. */
export const PasswordInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function PasswordInput(props, ref) {
  const [shown, setShown] = useState(false)
  return (
    <Input
      ref={ref}
      type={shown ? 'text' : 'password'}
      leading={<Lock className="size-4" weight="regular" />}
      trailing={
        <button
          type="button"
          onClick={() => setShown((v) => !v)}
          aria-label={shown ? 'Hide password' : 'Show password'}
          aria-pressed={shown}
          className="grid size-7 place-items-center rounded-md text-fg-subtle hover:bg-surface-3 hover:text-fg"
        >
          {shown ? <EyeSlash className="size-4" weight="regular" /> : <Eye className="size-4" weight="regular" />}
        </button>
      }
      {...props}
    />
  )
})

const BAR = ['bg-danger', 'bg-warning', 'bg-success', 'bg-success']
const TEXT = ['text-danger-fg', 'text-warning-fg', 'text-success-fg', 'text-success-fg']

/** Four-step meter under a new password. */
export function PasswordStrength({ value }: { value: string }) {
  const score = passwordScore(value)
  if (!score) return null
  return (
    <div className="flex items-center gap-3" aria-live="polite">
      <div className="flex flex-1 gap-1" aria-hidden>
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={cn('h-1 flex-1 rounded-full transition-colors', i <= score ? BAR[score - 1] : 'bg-surface-3')} />
        ))}
      </div>
      <span className={cn('w-16 text-right text-xs font-medium', TEXT[score - 1])}>{SCORE_LABEL[score]}</span>
    </div>
  )
}
