import { zodResolver } from '@hookform/resolvers/zod'
import { EnvelopeSimple } from '@phosphor-icons/react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { env } from '@/config/env'
import { isApiError } from '@/lib/api'
import { Button, Field, Input } from '@/shared/ui'
import { useEmailSignIn, useResendActivation } from '../api/account'
import { useSignIn } from '../api/session'
import { AuthLayout, FormNote, OrDivider } from '../components/auth-layout'
import { GoogleButton } from '../components/google-button'
import { PasswordInput } from '../components/password-input'
import { authLink } from '../model/password'

const schema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password'),
})
type Form = z.infer<typeof schema>

/** Why the API sent the user back from Google sign-in (?google=...). */
const GOOGLE_ISSUES: Record<string, string> = {
  unavailable: 'Google sign-in isn’t set up yet. Use your email and password for now.',
  denied: 'Google sign-in was cancelled. Try again, or use your email and password.',
}

export function SignInPage() {
  const navigate = useNavigate()
  const google = useSignIn()
  const signIn = useEmailSignIn()
  const resend = useResendActivation()
  const { register, handleSubmit, getValues, formState } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } })
  const e = formState.errors
  const err = signIn.error
  const notActivated = isApiError(err) && err.code === 'not_activated'
  const googleIssue = GOOGLE_ISSUES[new URLSearchParams(window.location.search).get('google') ?? '']

  const onSubmit = handleSubmit((v) => signIn.mutate(v, { onSuccess: () => navigate({ to: '/' }) }))

  return (
    <AuthLayout
      title={`Welcome back to ${env.appName}`}
      subtitle="Sign in to see your matches and applications."
      aside={
        <>
          New to {env.appName}?{' '}
          <Link to="/sign-up" className={authLink}>
            Create an account
          </Link>
        </>
      }
    >
      <GoogleButton className="w-full" loading={google.isPending} onClick={() => google.mutate(undefined, { onSuccess: () => navigate({ to: '/' }) })} />
      {google.isError ? <FormNote>{google.error.message}</FormNote> : googleIssue && <FormNote>{googleIssue}</FormNote>}

      <OrDivider />

      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Field label="Email" error={e.email?.message}>
          <Input type="email" autoComplete="email" placeholder="you@company.com" leading={<EnvelopeSimple className="size-4" weight="regular" />} {...register('email')} />
        </Field>
        <Field
          label={
            <span className="flex w-full items-baseline justify-between">
              Password
              <Link to="/forgot-password" className="text-xs font-normal text-fg-muted hover:text-fg hover:underline">
                Forgot password?
              </Link>
            </span>
          }
          error={e.password?.message}
        >
          <PasswordInput autoComplete="current-password" placeholder="Your password" {...register('password')} />
        </Field>

        {notActivated ? (
          <FormNote tone="info">
            Activate your account first: open the link we emailed you.{' '}
            <button
              type="button"
              className="font-medium underline underline-offset-2"
              onClick={() => {
                const email = getValues('email')
                resend.mutate(email, { onSuccess: () => navigate({ to: '/check-email', search: { email } }) })
              }}
            >
              {resend.isPending ? 'Sending…' : 'Send a new link'}
            </button>
          </FormNote>
        ) : (
          err && <FormNote>{isApiError(err) && err.code === 'invalid_credentials' ? 'That email and password don’t match. Try again or reset your password.' : err.message}</FormNote>
        )}

        <Button type="submit" size="lg" className="w-full" loading={signIn.isPending}>
          Sign in
        </Button>
      </form>

    </AuthLayout>
  )
}
