import { ArrowClockwise, EnvelopeSimpleOpen } from '@phosphor-icons/react'
import { Link } from '@tanstack/react-router'
import { useEffect } from 'react'
import { toast } from '@/shared/lib/toast'
import { Button } from '@/shared/ui'
import { useResendActivation } from '../api/account'
import { AuthLayout, FormNote } from '../components/auth-layout'
import { MockInbox } from '../components/mock-inbox'
import { useCooldown } from '../model/use-cooldown'
import { authLink } from '../model/password'

/** After sign-up: the activation link is on its way. */
export function CheckEmailPage({ email }: { email: string }) {
  const resend = useResendActivation()
  const cooldown = useCooldown(30)
  const { start } = cooldown
  // The first email was just sent, so start the wait straight away.
  useEffect(start, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <AuthLayout
      icon={<EnvelopeSimpleOpen weight="regular" />}
      title="Check your email"
      subtitle={
        email ? (
          <>
            We sent an activation link to <span className="font-medium text-fg">{email}</span>. Open it to finish setting up your account. The link works for 24 hours.
          </>
        ) : (
          'We sent you an activation link. Open it to finish setting up your account.'
        )
      }
      aside={
        <>
          Wrong address?{' '}
          <Link to="/sign-up" className={authLink}>
            Start again
          </Link>{' '}
          ·{' '}
          <Link to="/sign-in" className={authLink}>
            Sign in
          </Link>
        </>
      }
    >
      {email && <MockInbox email={email} kind="activate" />}

      <FormNote tone="info">Can’t see it? Check your spam or promotions folder, or send a new link.</FormNote>

      {email && (
        <Button
          variant="secondary"
          size="lg"
          className="w-full"
          leading={<ArrowClockwise weight="regular" />}
          disabled={cooldown.active}
          loading={resend.isPending}
          onClick={() =>
            resend.mutate(email, {
              onSuccess: () => {
                toast.success('New link sent', { body: `Check ${email}. Earlier links no longer work.` })
                cooldown.start()
              },
              onError: (err) => toast.error('Couldn’t send the email', { body: err.message }),
            })
          }
        >
          {cooldown.active ? `Resend in ${cooldown.left}s` : 'Resend email'}
        </Button>
      )}
    </AuthLayout>
  )
}
