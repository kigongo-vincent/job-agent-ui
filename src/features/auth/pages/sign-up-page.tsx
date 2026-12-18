import { zodResolver } from '@hookform/resolvers/zod'
import { EnvelopeSimple, User } from '@phosphor-icons/react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { env } from '@/config/env'
import { isApiError } from '@/lib/api'
import { Button, Field, Input } from '@/shared/ui'
import { useRegister } from '../api/account'
import { useSignIn } from '../api/session'
import { AuthLayout, FormNote, OrDivider } from '../components/auth-layout'
import { GoogleButton } from '../components/google-button'
import { PasswordInput, PasswordStrength } from '../components/password-input'
import { authLink, MIN_PASSWORD } from '../model/password'

const schema = z.object({
  name: z.string().trim().min(2, 'Enter your name'),
  email: z.email('Enter a valid email'),
  password: z.string().min(MIN_PASSWORD, `Use at least ${MIN_PASSWORD} characters`),
})
type Form = z.infer<typeof schema>

export function SignUpPage() {
  const navigate = useNavigate()
  const google = useSignIn()
  const reg = useRegister()
  const { register, handleSubmit, setError, control, formState } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { name: '', email: '', password: '' } })
  const password = useWatch({ control, name: 'password' })
  const e = formState.errors
  const taken = e.email?.type === 'server'

  const onSubmit = handleSubmit((v) =>
    reg.mutate(v, {
      onSuccess: ({ email }) => navigate({ to: '/check-email', search: { email } }),
      onError: (err) => {
        if (isApiError(err) && err.code === 'email_taken') setError('email', { type: 'server', message: 'An account with this email already exists.' }, { shouldFocus: true })
      },
    }),
  )

  return (
    <AuthLayout
      title="Create your account"
      subtitle={`${env.appName} finds roles that fit you and applies from your own Gmail.`}
      aside={
        <>
          Already have an account?{' '}
          <Link to="/sign-in" className={authLink}>
            Sign in
          </Link>
        </>
      }
    >
      <GoogleButton className="w-full" loading={google.isPending} onClick={() => google.mutate(undefined, { onSuccess: () => navigate({ to: '/' }) })} />

      <OrDivider />

      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Field label="Full name" error={e.name?.message}>
          <Input autoComplete="name" placeholder="Amina Nakato" leading={<User className="size-4" weight="regular" />} {...register('name')} />
        </Field>
        <Field label="Email" error={taken ? undefined : e.email?.message} hint={taken ? undefined : 'We’ll send a link to confirm it’s you.'}>
          <Input type="email" autoComplete="email" placeholder="you@company.com" leading={<EnvelopeSimple className="size-4" weight="regular" />} {...register('email')} />
        </Field>
        {taken && (
          <FormNote>
            An account with this email already exists.{' '}
            <Link to="/sign-in" className="font-medium underline underline-offset-2">
              Sign in instead
            </Link>
          </FormNote>
        )}
        <Field label="Password" error={e.password?.message} hint={e.password ? undefined : `At least ${MIN_PASSWORD} characters. Longer is stronger.`}>
          <PasswordInput autoComplete="new-password" placeholder="Create a password" {...register('password')} />
        </Field>
        <PasswordStrength value={password} />

        {reg.isError && !taken && <FormNote>{reg.error.message}</FormNote>}

        <Button type="submit" size="lg" className="w-full" loading={reg.isPending}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  )
}
