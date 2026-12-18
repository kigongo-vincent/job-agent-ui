export const onboardingKeys = {
  all: ['onboarding'] as const,
  state: () => [...onboardingKeys.all, 'state'] as const,
  marketDetect: () => [...onboardingKeys.all, 'market-detect'] as const,
  countries: () => [...onboardingKeys.all, 'countries'] as const,
  roleSuggestions: (q: string) => [...onboardingKeys.all, 'role-suggestions', q] as const,
}
