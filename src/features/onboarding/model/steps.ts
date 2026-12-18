import { Briefcase, Compass, FileText, GoogleLogo, Rocket, Sliders, UserCircle } from '@phosphor-icons/react'
import { ONBOARDING_STEPS, type OnboardingStep } from '../api/types'

export type StepMeta = { title: string; blurb: string; icon: typeof Briefcase }

export const STEP_META: Record<OnboardingStep, StepMeta> = {
  cv: { title: 'Your CV', blurb: 'Upload or build one', icon: FileText },
  profile: { title: 'Profile', blurb: 'Confirm the details', icon: UserCircle },
  market: { title: 'Location', blurb: 'Local and remote', icon: Compass },
  roles: {
    title: 'Target roles',
    blurb: 'What to search for',
    icon: Briefcase,
  },
  autonomy: {
    title: 'Autonomy',
    blurb: 'What the agent may do',
    icon: Sliders,
  },
  connect: { title: 'Gmail', blurb: 'Send and track', icon: GoogleLogo },
  done: { title: 'Review', blurb: 'Confirm and launch', icon: Rocket },
}

export const stepIndex = (s: OnboardingStep) => ONBOARDING_STEPS.indexOf(s)

/** A step can be visited if the server has reached it (no skipping ahead). */
export const canVisit = (target: OnboardingStep, reached: OnboardingStep) => stepIndex(target) <= stepIndex(reached)

export const prevStep = (s: OnboardingStep): OnboardingStep | null => ONBOARDING_STEPS[stepIndex(s) - 1] ?? null
