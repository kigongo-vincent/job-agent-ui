import { Check } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { Logo, Photo } from '@/shared/ui'
import { cn } from '@/shared/lib/cn'
import { spring } from '@/shared/lib/motion'
import { ONBOARDING_STEPS, type OnboardingStep } from '../api/types'
import { STEP_META, canVisit, stepIndex } from '../model/steps'
import { AccountRow, SignOutIcon } from './sign-out-button'

type Props = {
  active: OnboardingStep
  reached: OnboardingStep
  completed: OnboardingStep[]
  onSelect: (s: OnboardingStep) => void
  onSignedOut: () => void
  children: ReactNode
}

/** Fixed-height frame: the rail never scrolls; only the step body scrolls if it must. */
export function OnboardingLayout({ active, reached, completed, onSelect, onSignedOut, children }: Props) {
  const progress = (stepIndex(active) + 1) / ONBOARDING_STEPS.length
  return (
    <div className="grid h-dvh lg:grid-cols-[17rem_1fr]">
      <aside className="hidden min-h-0 flex-col gap-10 bg-surface-1 px-5 py-6 lg:flex">
        <Logo className="px-2" />
        <nav aria-label="Onboarding steps">
          <ol className="space-y-0.5">
            {ONBOARDING_STEPS.map((s) => {
              const meta = STEP_META[s]
              const isActive = s === active
              const isDone = completed.includes(s) && !isActive
              const enabled = canVisit(s, reached)
              const Icon = meta.icon
              return (
                <li key={s}>
                  <button
                    type="button"
                    disabled={!enabled}
                    onClick={() => onSelect(s)}
                    aria-current={isActive ? 'step' : undefined}
                    className={cn('relative flex w-full items-center gap-3 rounded-md px-2 py-2 text-left transition-colors', enabled ? 'hover:bg-surface-2' : 'opacity-40')}
                  >
                    {isActive && <motion.span layoutId="ob-active" transition={spring.gentle} className="absolute inset-0 rounded-md bg-surface-2" />}
                    <span
                      className={cn(
                        'relative grid size-7 shrink-0 place-items-center rounded-md text-sm',
                        isActive ? 'bg-primary text-primary-fg' : isDone ? 'bg-success-soft text-success-fg' : 'bg-surface-2 text-fg-subtle',
                      )}
                    >
                      {isDone ? <Check className="size-3.5" /> : <Icon className="size-3.5" />}
                    </span>
                    <span className="relative min-w-0">
                      <span className={cn('block text-sm font-medium', isActive ? 'text-fg' : 'text-fg-muted')}>{meta.title}</span>
                      <span className="block truncate text-xs text-fg-subtle">{meta.blurb}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        </nav>
        <Photo
          src="/images/desk-dhony-koswara-unsplash.jpg"
          alt="A calm, minimal desk with a laptop"
          credit={{
            name: 'Dhony Koswara',
            source: 'Unsplash',
            href: 'https://unsplash.com/photos/a-minimal-desk-setup-with-a-laptop-and-accessories-btVTuAIhvk8',
          }}
          className="mt-auto h-44 shrink-0 [@media(max-height:52rem)]:hidden"
        >
          <p className="absolute inset-x-2 bottom-2 rounded-md bg-media-scrim px-3 py-2 text-xs text-on-media backdrop-blur-md">Most people finish in about four minutes.</p>
        </Photo>
        <div className="-mt-4 [@media(max-height:52rem)]:mt-auto">
          <AccountRow onSignedOut={onSignedOut} />
        </div>
      </aside>

      <div className="flex min-h-0 min-w-0 flex-col">
        <header className="flex items-center gap-4 px-5 pt-[calc(env(safe-area-inset-top)+1rem)] pb-4 lg:hidden">
          <Logo withName={false} />
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface-2">
            <motion.div className="h-full rounded-full bg-primary" animate={{ width: `${progress * 100}%` }} transition={spring.gentle} />
          </div>
          <span className="text-xs font-medium tabular-nums text-fg-muted">
            {stepIndex(active) + 1}/{ONBOARDING_STEPS.length}
          </span>
          <SignOutIcon onSignedOut={onSignedOut} />
        </header>
        <main className="min-h-0 flex-1">{children}</main>
      </div>
    </div>
  )
}
