import { CheckCircle, CircleNotch, LinkBreak } from '@phosphor-icons/react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import { isApiError } from '@/lib/api'
import { toast } from '@/shared/lib/toast'
import { Button } from '@/shared/ui'
import { useActivate, useResendActivation } from '../api/account'
import { AuthLayout } from '../components/auth-layout'

/** Landing page for the emailed activation link: spends the token, then signs the user in. */
export function ActivatePage({ token }: { token: string }) {
  const navigate = useNavigate()
  const activate = useActivate()
  const resend = useResendActivation()
  const ran = useRef(false)

  useEffect(() => {
    // A token works once: guard against StrictMode's double effect.
    if (ran.current || !token) return
    ran.current = true
    activate.mutate(token, {
      onSuccess: () => {
        toast.success('Account activated', { body: 'Welcome aboard. Let’s set up your profile.' })
        setTimeout(() => navigate({ to: '/', replace: true }), 1200)
      },
    })
  }, [token, activate, navigate])

  if (activate.isSuccess)
    return (
      <AuthLayout icon={<CheckCircle weight="regular" />} title="You’re all set" subtitle="Your email is confirmed. Taking you to set up your profile…">
        <Button size="lg" className="w-full" onClick={() => navigate({ to: '/', replace: true })}>
          Continue
        </Button>
      </AuthLayout>
    )

  const err = activate.error
  if (!token || err) {
    const code = isApiError(err) ? err.code : 'invalid_token'
    const email = isApiError(err) ? err.fields.email : undefined
    const copy =
      code === 'token_expired'
        ? { title: 'This link has expired', body: 'Activation links work for 24 hours. Send yourself a new one.' }
        : code === 'token_used'
          ? { title: 'This link was already used', body: 'Your account may already be active. Try signing in.' }
          : code === 'invalid_token'
            ? { title: 'This link isn’t valid', body: 'It may be incomplete. Open it again from the email, or sign up to get a new one.' }
            : { title: 'We couldn’t activate your account', body: err?.message ?? 'Please try again.' }
    return (
      <AuthLayout icon={<LinkBreak weight="regular" />} title={copy.title} subtitle={copy.body}>
        <div className="grid gap-3">
          {code === 'token_expired' && email ? (
            <Button size="lg" loading={resend.isPending} onClick={() => resend.mutate(email, { onSuccess: () => navigate({ to: '/check-email', search: { email } }) })}>
              Send a new link
            </Button>
          ) : (
            <Button size="lg" asChild>
              <Link to="/sign-in">Go to sign in</Link>
            </Button>
          )}
          <Button size="lg" variant="ghost" asChild>
            <Link to="/sign-up">Create a new account</Link>
          </Button>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout icon={<CircleNotch weight="regular" className="animate-spin" />} title="Activating your account…" subtitle="This takes a second.">
      <span className="sr-only" role="status">
        Activating
      </span>
    </AuthLayout>
  )
}
