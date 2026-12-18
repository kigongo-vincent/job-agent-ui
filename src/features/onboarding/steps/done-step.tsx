import { Briefcase, Compass, GoogleLogo, PencilSimple, Rocket, Sliders, UserCircle } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { useSession } from '@/features/auth'
import { Button } from '@/shared/ui'
import { useCompleteOnboarding } from '../api/mutations'
import type { OnboardingStep } from '../api/types'
import { StepFrame } from '../components/step-frame'
import type { StepProps } from './types'

const LEVEL_LABEL = {
  manual: 'Find only',
  review: 'Review before sending',
  threshold: 'Auto-send strong matches',
  autonomous: 'Fully autonomous',
} as const

export function DoneStep({ state, goTo, onBack, onFinished }: StepProps & { onFinished: () => void }) {
  const complete = useCompleteOnboarding()
  const grants = useSession().data?.grants
  const p = state.profile
  const sp = state.searchProfile

  const rows: {
    step: OnboardingStep
    icon: ReactNode
    label: string
    value: string
  }[] = [
    {
      step: 'profile',
      icon: <UserCircle />,
      label: 'Profile',
      value: p ? `${p.fullName} · ${p.headline}` : '-',
    },
    {
      step: 'market',
      icon: <Compass />,
      label: 'Location',
      value: state.market ? `${state.market.city || state.market.countryCode}${state.market.includeRemote ? ' + remote' : ''}` : '-',
    },
    {
      step: 'roles',
      icon: <Briefcase />,
      label: 'Roles',
      value: sp ? sp.titles.join(', ') : '-',
    },
    {
      step: 'autonomy',
      icon: <Sliders />,
      label: 'Autonomy',
      value: state.autonomy ? `${LEVEL_LABEL[state.autonomy.level]} · ${state.autonomy.dailyCap}/day` : '-',
    },
    {
      step: 'connect',
      icon: <GoogleLogo />,
      label: 'Gmail',
      value: grants?.gmailSend ? (grants.gmailRead ? 'Send and track replies' : 'Send only') : 'Not connected, drafts only',
    },
  ]

  return (
    <StepFrame
      step="done"
      title="Review and start"
      description="The agent starts searching as soon as you confirm. First matches usually appear within minutes."
      onBack={onBack}
      error={complete.isError ? complete.error.message : null}
      primary={
        <Button type="button" loading={complete.isPending} onClick={() => complete.mutate(undefined, { onSuccess: onFinished })} leading={<Rocket className="size-4" />}>
          Start searching
        </Button>
      }
    >
      <ul className="space-y-1">
        {rows.map((r) => (
          <li key={r.step} className="flex items-center gap-3 rounded-lg bg-surface-1 px-3.5 py-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-md bg-surface-2 text-fg-muted">{r.icon}</span>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-fg-subtle">{r.label}</p>
              <p className="truncate text-sm font-medium text-fg">{r.value}</p>
            </div>
            <Button type="button" size="icon" variant="ghost" aria-label={`Edit ${r.label}`} onClick={() => goTo(r.step)}>
              <PencilSimple className="size-4" />
            </Button>
          </li>
        ))}
      </ul>
    </StepFrame>
  )
}
