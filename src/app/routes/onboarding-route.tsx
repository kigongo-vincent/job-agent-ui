import { getRouteApi, useNavigate } from '@tanstack/react-router'
import { useCallback } from 'react'
import type { OnboardingStep } from '@/features/onboarding'
import { OnboardingPage } from '@/features/onboarding/pages'

const route = getRouteApi('/authed/onboarding')

/** Adapter: URL search param ⇄ the routing-agnostic OnboardingPage. */
export function OnboardingRoute() {
  const { step } = route.useSearch()
  const navigate = useNavigate()
  const onStepChange = useCallback(
    (s: OnboardingStep, opts?: { replace?: boolean }) =>
      navigate({
        to: '/onboarding',
        search: { step: s },
        replace: opts?.replace,
      }),
    [navigate],
  )
  return <OnboardingPage step={step} onStepChange={onStepChange} onFinished={() => navigate({ to: '/' })} onSignedOut={() => navigate({ to: '/sign-in' })} />
}
