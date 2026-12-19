import { AnimatePresence } from 'motion/react'
import { useEffect } from 'react'
import { Skeleton } from '@/shared/ui'
import { useOnboardingState } from '../api/queries'
import type { OnboardingStep } from '../api/types'
import { OnboardingLayout } from '../components/onboarding-layout'
import { AccountRow } from '../components/sign-out-button'
import { canVisit, prevStep } from '../model/steps'
import { AutonomyStep } from '../steps/autonomy-step'
import { ConnectStep } from '../steps/connect-step'
import { CvStep } from '../steps/cv-step'
import { DoneStep } from '../steps/done-step'
import { MarketStep } from '../steps/market-step'
import { ProfileStep } from '../steps/profile-step'
import { RolesStep } from '../steps/roles-step'
import type { StepProps } from '../steps/types'

type Props = {
  /** Step requested in the URL (?step=). Falls back to the server's current step. */
  step?: OnboardingStep
  onStepChange: (step: OnboardingStep, opts?: { replace?: boolean }) => void
  onFinished: () => void
  onSignedOut: () => void
}

/**
 * Routing-agnostic: the app's router passes the URL step in and receives step
 * changes out, so this feature never imports route definitions.
 */
export function OnboardingPage({ step, onStepChange, onFinished, onSignedOut }: Props) {
  const { data: state, isPending, isError, error, refetch } = useOnboardingState()

  const reached = state?.step ?? 'cv'
  const active: OnboardingStep = step && canVisit(step, reached) ? step : reached

  // Keep the URL honest if it asked for a step that hasn't been reached yet.
  useEffect(() => {
    if (state && step && step !== active) onStepChange(active, { replace: true })
  }, [state, step, active, onStepChange])

  if (isPending) return <LoadingShell />
  if (isError)
    return (
      <div className="grid min-h-dvh place-items-center p-6 text-center">
        <div className="space-y-3">
          <p className="font-bold text-fg">We couldn't load your setup.</p>
          <p className="text-sm text-fg-muted">{error.message}</p>
          <button className="text-sm font-semibold text-primary-ink" onClick={() => refetch()}>
            Try again
          </button>
          <AccountRow onSignedOut={onSignedOut} />
        </div>
      </div>
    )

  const back = prevStep(active)
  const props: StepProps = {
    state,
    onDone: (next) => onStepChange(next.step),
    onBack: back ? () => onStepChange(back) : undefined,
    goTo: (s) => onStepChange(s),
  }

  return (
    <OnboardingLayout active={active} reached={reached} completed={state.completed} onSelect={(s) => onStepChange(s)} onSignedOut={onSignedOut}>
      <AnimatePresence mode="wait">
        {active === 'cv' && <CvStep key="cv" {...props} onBack={undefined} />}
        {active === 'profile' && <ProfileStep key="profile" {...props} />}
        {active === 'market' && <MarketStep key="market" {...props} />}
        {active === 'roles' && <RolesStep key="roles" {...props} />}
        {active === 'autonomy' && <AutonomyStep key="autonomy" {...props} />}
        {active === 'connect' && <ConnectStep key="connect" {...props} />}
        {active === 'done' && <DoneStep key="done" {...props} onFinished={onFinished} />}
      </AnimatePresence>
    </OnboardingLayout>
  )
}

function LoadingShell() {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6 px-6 pt-24">
      <Skeleton className="h-7 w-32 rounded-full" />
      <Skeleton className="h-10 w-3/4" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-56 w-full rounded-2xl" />
    </div>
  )
}
