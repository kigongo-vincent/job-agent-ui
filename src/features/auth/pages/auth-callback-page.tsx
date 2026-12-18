import { CircleNotch } from '@phosphor-icons/react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'
import { sessionQuery } from '../api/session'

/** Landing route after the Go API finishes Google OAuth and sets the session cookie. */
export function AuthCallbackPage() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  useEffect(() => {
    // Google sent the user back without signing in (cancelled, or not set up).
    const issue = new URLSearchParams(window.location.search).get('google')
    if (issue) return void navigate({ href: `/sign-in?google=${encodeURIComponent(issue)}`, replace: true })
    // Fetch, not invalidate: the cached "signed out" from before the trip to Google
    // has no observer here, so an invalidation alone would never refetch it.
    qc.fetchQuery({ ...sessionQuery(), staleTime: 0 })
      .catch(() => null)
      .then(() => navigate({ to: '/', replace: true }))
  }, [qc, navigate])
  return (
    <div className="grid min-h-dvh place-items-center text-fg-muted">
      <CircleNotch className="size-6 animate-spin" />
    </div>
  )
}
