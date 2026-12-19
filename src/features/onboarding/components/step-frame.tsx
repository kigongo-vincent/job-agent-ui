import { ArrowLeft, ArrowRight } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import type { FormEventHandler, ReactNode } from 'react'
import { Button } from '@/shared/ui'
import { cn } from '@/shared/lib/cn'
import { ease } from '@/shared/lib/motion'
import { ONBOARDING_STEPS, type OnboardingStep } from '../api/types'
import { STEP_META, stepIndex } from '../model/steps'

type Props = {
  step: OnboardingStep
  /** Changes per part, so the screen animates between short questions. */
  partKey?: string
  part?: { index: number; total: number }
  title: string
  description?: ReactNode
  /** Optional context under the description (why we ask, tips). */
  aside?: ReactNode
  children: ReactNode
  onBack?: () => void
  onSubmit?: FormEventHandler<HTMLFormElement>
  /** Defaults to a "Continue" submit button. Pass null to hide. */
  primary?: ReactNode
  primaryLabel?: string
  loading?: boolean
  disabled?: boolean
  secondary?: ReactNode
  error?: string | null
}

/**
 * One onboarding screen. Desktop: question on the left, inputs on the right,
 * so the width is used instead of a long centred column. The whole pane scrolls
 * (scrollbar at the window edge); the action bar stays pinned at the bottom.
 */
export function StepFrame({ step, partKey, part, title, description, aside, children, onBack, onSubmit, primary, primaryLabel = 'Continue', loading, disabled, secondary, error }: Props) {
  return (
    <form onSubmit={onSubmit ?? ((e) => e.preventDefault())} noValidate className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${step}-${partKey ?? ''}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{
              opacity: 1,
              y: 0,
              transition: { duration: 0.24, ease: ease.soft },
            }}
            exit={{
              opacity: 0,
              y: -6,
              transition: { duration: 0.14, ease: ease.soft },
            }}
            className="mx-auto grid w-full max-w-5xl gap-6 px-5 pt-4 pb-8 sm:gap-8 sm:px-10 sm:pt-8 lg:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] lg:gap-16 lg:py-16"
          >
            <header className="space-y-3 lg:sticky lg:top-16 lg:self-start">
              <p className="text-xs font-medium text-fg-subtle">
                Step {stepIndex(step) + 1} of {ONBOARDING_STEPS.length} · {STEP_META[step].title}
              </p>
              <h1 className="text-2xl font-semibold leading-tight tracking-tight text-fg">{title}</h1>
              {description && <p className="text-sm leading-relaxed text-fg-muted">{description}</p>}
              {aside && <div className="pt-2 text-sm text-fg-muted">{aside}</div>}
            </header>

            <div className="flex min-w-0 flex-col gap-5">
              {children}
              {error && (
                <p role="alert" className="rounded-md bg-danger-soft px-3.5 py-2.5 text-sm text-danger-fg">
                  {error}
                </p>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <footer className="bg-bg">
        <div className="mx-auto flex w-full max-w-5xl items-center gap-3 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-10">
          {onBack && (
            <Button type="button" variant="ghost" onClick={onBack} leading={<ArrowLeft className="size-4" />} className="-ml-3">
              Back
            </Button>
          )}
          {part && part.total > 1 && (
            <div className="flex items-center gap-1" aria-label={`Part ${part.index + 1} of ${part.total}`}>
              {Array.from({ length: part.total }, (_, i) => (
                <span key={i} className={cn('h-1 rounded-full transition-all duration-300', i === part.index ? 'w-5 bg-primary' : i < part.index ? 'w-2 bg-fg-subtle' : 'w-2 bg-surface-3')} />
              ))}
            </div>
          )}
          <div className="ml-auto flex items-center gap-2">
            {secondary}
            {primary === undefined ? (
              <Button type="submit" loading={loading} disabled={disabled} trailing={<ArrowRight className="size-4" />}>
                {primaryLabel}
              </Button>
            ) : (
              primary
            )}
          </div>
        </div>
      </footer>
    </form>
  )
}
