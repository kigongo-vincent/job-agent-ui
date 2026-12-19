import type { QueryClient } from '@tanstack/react-query'
import { isCompact } from '@/shared/hooks/use-phone'
import { tabSearch } from '@/shared/hooks/use-tab'
import { createRootRouteWithContext, createRoute, createRouter, lazyRouteComponent, Outlet, redirect } from '@tanstack/react-router'
import { ActivatePage, AuthCallbackPage, CheckEmailPage, ForgotPasswordPage, ResetPasswordPage, sessionQuery, SignInPage, SignUpPage, type Session } from '@/features/auth'
import { AdminShell, overviewQuery, systemQuery } from '@/features/admin'
import { homeSummaryQuery } from '@/features/home'
import { insightsQuery } from '@/features/insights'
import { jobsQuery } from '@/features/jobs'
import { ONBOARDING_STEPS, onboardingStateQuery, type OnboardingStep } from '@/features/onboarding'
import { AgentDock } from '@/features/agent'
import { applicationsQuery, DetailsHost, DraftHost, SiteHost } from '@/features/pipeline'
import { prepQuery } from '@/features/prep'
import { profileQuery } from '@/features/profile'
import { settingsQuery } from '@/features/settings'
import { AppShell } from '@/features/shell'
import { NotFound, RootError } from './routes/fallbacks'

type RouterContext = { queryClient: QueryClient }

/* ── Root ─────────────────────────────────────────────────────────────── */

const rootRoute = createRootRouteWithContext<RouterContext>()({
  // Back from granting Google access (?google=connected): the cached session still
  // holds the old grants, and onboarding may have moved on, so read both fresh.
  beforeLoad: async ({ context, location }) => {
    if (new URLSearchParams(location.searchStr).get('google') !== 'connected') return
    await context.queryClient.invalidateQueries()
    await context.queryClient.fetchQuery({ ...sessionQuery(), staleTime: 0 })
  },
  component: Outlet,
  errorComponent: RootError,
  notFoundComponent: NotFound,
})

/* ── Public ───────────────────────────────────────────────────────────── */

/** Screens for signed-out people only: a signed-in visitor goes straight to the app. */
const publicOnly = async ({ context }: { context: RouterContext }) => {
  if (await context.queryClient.ensureQueryData(sessionQuery())) throw redirect({ to: '/' })
}
const str = (v: unknown) => (typeof v === 'string' ? v : '')

const signInRoute = createRoute({ getParentRoute: () => rootRoute, path: '/sign-in', beforeLoad: publicOnly, component: SignInPage })
const signUpRoute = createRoute({ getParentRoute: () => rootRoute, path: '/sign-up', beforeLoad: publicOnly, component: SignUpPage })
const forgotRoute = createRoute({ getParentRoute: () => rootRoute, path: '/forgot-password', beforeLoad: publicOnly, component: ForgotPasswordPage })

const checkEmailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/check-email',
  validateSearch: (s: Record<string, unknown>) => ({ email: str(s.email) }),
  component: function CheckEmailRoute() {
    return <CheckEmailPage email={checkEmailRoute.useSearch().email} />
  },
})

// The emailed links. Open to anyone: the token, not the session, is the proof.
const activateRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/activate',
  validateSearch: (s: Record<string, unknown>) => ({ token: str(s.token) }),
  component: function ActivateRoute() {
    return <ActivatePage token={activateRoute.useSearch().token} />
  },
})
const resetRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/reset-password',
  validateSearch: (s: Record<string, unknown>) => ({ token: str(s.token) }),
  component: function ResetRoute() {
    return <ResetPasswordPage token={resetRoute.useSearch().token} />
  },
})

const authCallbackRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/auth/callback',
  component: AuthCallbackPage,
})

/* ── Authenticated ────────────────────────────────────────────────────── */

const authedRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'authed',
  beforeLoad: async ({ context }): Promise<{ session: Session }> => {
    const session = await context.queryClient.ensureQueryData(sessionQuery())
    if (!session) throw redirect({ to: '/sign-in' })
    return { session }
  },
})

const onboardingRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/onboarding',
  validateSearch: (s: Record<string, unknown>): { step?: OnboardingStep } => ({
    step: ONBOARDING_STEPS.includes(s.step as OnboardingStep) ? (s.step as OnboardingStep) : undefined,
  }),
  beforeLoad: ({ context }) => {
    if (context.session.onboarding.completed || context.session.user.role === 'admin') throw redirect({ to: '/' })
  },
  loader: ({ context }) => context.queryClient.prefetchQuery(onboardingStateQuery()),
  component: lazyRouteComponent(() => import('./routes/onboarding-route'), 'OnboardingRoute'),
})

const appRoute = createRoute({
  getParentRoute: () => authedRoute,
  id: 'app',
  beforeLoad: ({ context }) => {
    // Admins work in the console; they have no job search of their own.
    if (context.session.user.role === 'admin') throw redirect({ to: '/admin' })
    if (!context.session.onboarding.completed) throw redirect({ to: '/onboarding', search: {} })
  },
  component: () => (
    <>
      <AppShell>
        <Outlet />
      </AppShell>
      <DraftHost />
      <DetailsHost />
      <SiteHost />
      <AgentDock />
    </>
  ),
})

const homeRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/',
  loader: ({ context }) => context.queryClient.prefetchQuery(homeSummaryQuery()),
  component: lazyRouteComponent(() => import('@/features/home/pages'), 'HomePage'),
})

const jobsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/jobs',
  validateSearch: tabSearch,
  loader: ({ context }) => context.queryClient.prefetchInfiniteQuery(jobsQuery('all')),
  component: lazyRouteComponent(() => import('@/features/jobs/pages'), 'JobsPage'),
})

const pipelineRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/pipeline',
  validateSearch: tabSearch,
  loader: ({ context }) => context.queryClient.prefetchQuery(applicationsQuery()),
  component: lazyRouteComponent(() => import('@/features/pipeline/pages'), 'PipelinePage'),
})

const prepRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/prep',
  validateSearch: tabSearch,
  loader: ({ context }) => context.queryClient.prefetchQuery(prepQuery()),
  component: lazyRouteComponent(() => import('@/features/prep/pages'), 'PrepPage'),
})

const insightsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/insights',
  validateSearch: tabSearch,
  loader: ({ context }) => context.queryClient.prefetchQuery(insightsQuery('30d')),
  component: lazyRouteComponent(() => import('@/features/insights/pages'), 'InsightsPage'),
})

const profileRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/profile',
  validateSearch: tabSearch,
  loader: ({ context }) => context.queryClient.prefetchQuery(profileQuery()),
  component: lazyRouteComponent(() => import('@/features/profile/pages'), 'ProfilePage'),
})

const settingsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/settings',
  validateSearch: tabSearch,
  loader: ({ context }) => context.queryClient.prefetchQuery(settingsQuery()),
  component: lazyRouteComponent(() => import('@/features/settings/pages'), 'SettingsPage'),
})

const youRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/you',
  component: lazyRouteComponent(() => import('@/features/shell/pages'), 'YouPage'),
})

/* ── Admin console ────────────────────────────────────────────────────── */

const adminRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/admin',
  beforeLoad: ({ context }) => {
    if (context.session.user.role !== 'admin') throw redirect({ to: '/' })
  },
  component: () => (
    <AdminShell>
      <Outlet />
    </AdminShell>
  ),
})

const adminPages = () => import('@/features/admin/pages')

const adminOverviewRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: '/',
  loader: ({ context }) => context.queryClient.prefetchQuery(overviewQuery(30)),
  component: lazyRouteComponent(adminPages, 'OverviewPage'),
})
const adminUsersRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: '/users',
  validateSearch: (s: Record<string, unknown>): { user?: string } => ({ user: typeof s.user === 'string' && s.user ? s.user : undefined }),
  component: lazyRouteComponent(adminPages, 'UsersPage'),
})
const adminJobsRoute = createRoute({ getParentRoute: () => adminRoute, path: '/jobs', component: lazyRouteComponent(adminPages, 'JobsPage') })
const adminCompaniesRoute = createRoute({ getParentRoute: () => adminRoute, path: '/companies', component: lazyRouteComponent(adminPages, 'CompaniesPage') })
const adminApplicationsRoute = createRoute({ getParentRoute: () => adminRoute, path: '/applications', component: lazyRouteComponent(adminPages, 'ApplicationsPage') })
const adminFeedbackRoute = createRoute({ getParentRoute: () => adminRoute, path: '/feedback', component: lazyRouteComponent(adminPages, 'FeedbackPage') })
const adminCrawlerRoute = createRoute({ getParentRoute: () => adminRoute, path: '/crawler', component: lazyRouteComponent(adminPages, 'CrawlerPage') })
const adminAIRoute = createRoute({ getParentRoute: () => adminRoute, path: '/ai', component: lazyRouteComponent(adminPages, 'AIPage') })
const adminSecretsRoute = createRoute({ getParentRoute: () => adminRoute, path: '/secrets', component: lazyRouteComponent(adminPages, 'SecretsPage') })
const adminMoreRoute = createRoute({ getParentRoute: () => adminRoute, path: '/more', component: lazyRouteComponent(adminPages, 'MorePage') })
const adminSystemRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: '/system',
  loader: ({ context }) => context.queryClient.prefetchQuery(systemQuery()),
  component: lazyRouteComponent(adminPages, 'SystemPage'),
})

const routeTree = rootRoute.addChildren([
  signInRoute,
  signUpRoute,
  forgotRoute,
  checkEmailRoute,
  activateRoute,
  resetRoute,
  authCallbackRoute,
  authedRoute.addChildren([
    onboardingRoute,
    appRoute.addChildren([homeRoute, jobsRoute, pipelineRoute, prepRoute, insightsRoute, profileRoute, settingsRoute, youRoute]),
    adminRoute.addChildren([adminOverviewRoute, adminUsersRoute, adminJobsRoute, adminCompaniesRoute, adminApplicationsRoute, adminFeedbackRoute, adminCrawlerRoute, adminAIRoute, adminSecretsRoute, adminSystemRoute, adminMoreRoute]),
  ]),
])

/** How deep a screen sits under its tab, so phones can slide forward and back. */
const DEEPER = /^\/(insights|profile|settings|admin\/(companies|applications|ai|secrets|feedback|system))/
const depth = (path = '') => (DEEPER.test(path) ? 1 : 0)

/** Phones and tablets: opening a screen slides it in, going back slides it out, tabs cross-fade. */
function screenTransition({ fromLocation, toLocation, pathChanged }: { fromLocation?: { pathname: string }; toLocation: { pathname: string }; pathChanged: boolean }): string[] | false {
  if (!fromLocation || !pathChanged || !isCompact() || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  const by = depth(toLocation.pathname) - depth(fromLocation.pathname)
  return [by > 0 ? 'forward' : by < 0 ? 'back' : 'tab']
}

export const createAppRouter = (queryClient: QueryClient) =>
  createRouter({
    routeTree,
    context: { queryClient },
    defaultPreload: 'intent',
    // React Query owns caching; the router always delegates to it.
    defaultPreloadStaleTime: 0,
    scrollRestoration: true,
    scrollToTopSelectors: ['.page-scroll'],
    defaultViewTransition: { types: screenTransition },
  })

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>
  }
}
