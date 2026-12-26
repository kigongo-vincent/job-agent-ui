import { Browser, EnvelopeSimple, HandWaving, MagicWand, Printer, SignIn, Signpost } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

/** What applying takes, going by where the application is made. Empty when the advert doesn't say. */
export type Ease = 'email' | 'email_page' | 'hand' | 'form' | 'site' | 'advert' | 'account' | 'self' | ''

const HINT: Record<Exclude<Ease, ''>, { text: string; icon: ReactNode; tone: string }> = {
  email: { text: 'Njia emails it for you', icon: <EnvelopeSimple />, tone: 'text-success' },
  form: { text: 'Njia can fill in their form', icon: <MagicWand />, tone: 'text-success' },
  site: { text: 'On their own site. Njia fills in what it can', icon: <Browser />, tone: 'text-fg-subtle' },
  email_page: { text: 'By email. The address is on their page', icon: <EnvelopeSimple />, tone: 'text-fg-subtle' },
  advert: { text: 'Job board advert. The form may be on another site', icon: <Signpost />, tone: 'text-warning-fg' },
  account: { text: 'You may need an account on their site', icon: <SignIn />, tone: 'text-warning-fg' },
  self: { text: 'You apply there yourself', icon: <HandWaving />, tone: 'text-warning-fg' },
  hand: { text: 'They want it on paper', icon: <Printer />, tone: 'text-warning-fg' },
}

/** Says how much of applying Njia can do, before the job is opened. */
export function ApplyHint({ ease, className }: { ease?: Ease; className?: string }) {
  if (!ease) return null
  const { text, icon, tone } = HINT[ease]
  return (
    <span className={cn('flex min-w-0 items-center gap-1.5', className)}>
      <span className={cn('shrink-0 text-base', tone)}>{icon}</span>
      <span className="min-w-0">{text}</span>
    </span>
  )
}
