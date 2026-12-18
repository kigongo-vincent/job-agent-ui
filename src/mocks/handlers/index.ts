import { authHandlers } from './auth'
import { homeHandlers } from './home'
import { onboardingHandlers } from './onboarding'
import { profileHandlers } from './profile'
import { workspaceHandlers } from './workspace'

export const handlers = [...authHandlers, ...onboardingHandlers, ...homeHandlers, ...profileHandlers, ...workspaceHandlers]
