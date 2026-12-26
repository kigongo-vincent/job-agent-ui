// Public API of the onboarding feature (data layer). Route components live in ./pages.ts (lazy-loaded).
export {
  ONBOARDING_STEPS,
  type AutonomySettings,
  type Pick,
  type Country,
  type Education,
  type Experience,
  type OpportunityType,
  type RemoteRegion,
  type Seniority,
  type WorkMode,
  type ManualProfileInput,
  type MarketChoice,
  type OnboardingState,
  type OnboardingStep,
  type Profile,
  type SearchProfileDraft,
} from './api/types'
export { onboardingKeys } from './api/keys'
export { onboardingStateQuery } from './api/queries'
