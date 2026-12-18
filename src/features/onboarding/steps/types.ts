import type { OnboardingState, OnboardingStep } from '../api/types'

export type StepProps = {
  state: OnboardingState
  /** Called with the server's new state after a successful save. */
  onDone: (next: OnboardingState) => void
  onBack?: () => void
  goTo: (step: OnboardingStep) => void
}
