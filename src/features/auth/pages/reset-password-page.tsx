import { zodResolver } from '@hookform/resolvers/zod'
import { Password } from '@phosphor-icons/react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { isApiError } from '@/lib/api'
import { toast } from '@/shared/lib/toast'
import { Button, Field } from '@/shared/ui'
import { useResetPassword } from '../api/account'
import { AuthLayout, FormNote } from '../components/auth-layout'
import { PasswordInput, PasswordStrength } from '../components/password-input'
import { authLink, MIN_PASSWORD } from '../model/password'

const schema = z
  .object({
    password: z.string().min(MIN_PASSWORD, `Use at least ${MIN_PASSWORD} characters`),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords don’t match' })
type Form = z.infer<typeof schema>

export function ResetPasswordPage({ token }: { token: string }) {
  const navigate = useNavigate()
  const reset = useResetPassword()
  const { register, handleSubmit, control, formState } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { password: '', confirm: '' } })
  const password = useWatch({ control, name: 'password' })
  const e = formState.errors
  const err = reset.error
  const linkProblem = !token || (isApiError(err) && err.code.startsWith('token_')) || (isApiError(err) && err.code === 'invalid_token')

  return (
    <AuthLayout
      icon={<Password weight="regular" />}
      title="Choose a new password"
      subtitle="Pick something you don’t use anywhere else."
      aside={
        <Link to="/sign-in" className={authLink}>
          Back to sign in
        </Link>
      }
    >
      <form
        onSubmit={handleSubmit((v) =>
          reset.mutate(
            { token, password: v.password },
            {
              onSuccess: () => {
                toast.success('Password updated', { body: 'Sign in with your new password.' })
                navigate({ to: '/sign-in', replace: true })
              },
            },
          ),
        )}
        noValidate
        className="space-y-4"
      >
        <Field label="New password" error={e.password?.message} hint={e.password ? undefined : `At least ${MIN_PASSWORD} characters.`}>
          <PasswordInput autoComplete="new-password" placeholder="New password" {...register('password')} />
        </Field>
        <PasswordStrength value={password} />
        <Field label="Confirm password" error={e.confirm?.message}>
          <PasswordInput autoComplete="new-password" placeholder="Type it again" {...register('confirm')} />
        </Field>

        {linkProblem ? (
          <FormNote>
            {err?.message ?? 'This reset link isn’t valid.'}{' '}
            <Link to="/forgot-password" className="font-medium underline underline-offset-2">
              Get a new link
            </Link>
          </FormNote>
        ) : (
          err && <FormNote>{err.message}</FormNote>
        )}

        <Button type="submit" size="lg" className="w-full" loading={reset.isPending} disabled={!token}>
          Update password
        </Button>
      </form>
    </AuthLayout>
  )
}
