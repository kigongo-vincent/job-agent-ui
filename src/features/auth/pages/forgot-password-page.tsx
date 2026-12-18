import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowClockwise, EnvelopeSimple, Key } from '@phosphor-icons/react'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { toast } from '@/shared/lib/toast'
import { Button, Field, Input } from '@/shared/ui'
import { useForgotPassword } from '../api/account'
import { AuthLayout, FormNote } from '../components/auth-layout'
import { MockInbox } from '../components/mock-inbox'
import { useCooldown } from '../model/use-cooldown'
import { authLink } from '../model/password'

const schema = z.object({ email: z.email('Enter a valid email') })

export function ForgotPasswordPage() {
  const forgot = useForgotPassword()
  const cooldown = useCooldown(30)
  const [sentTo, setSentTo] = useState('')
  const { register, handleSubmit, formState } = useForm<{ email: string }>({ resolver: zodResolver(schema), defaultValues: { email: '' } })

  const send = (email: string, again = false) =>
    forgot.mutate(email, {
      onSuccess: () => {
        setSentTo(email)
        cooldown.start()
        if (again) toast.success('New link sent', { body: 'Earlier reset links no longer work.' })
      },
    })

  const back = (
    <>
      Remembered it?{' '}
      <Link to="/sign-in" className={authLink}>
        Back to sign in
      </Link>
    </>
  )

  if (sentTo)
    return (
      <AuthLayout
        icon={<EnvelopeSimple weight="regular" />}
        title="Check your email"
        subtitle={
          <>
            If an account exists for <span className="font-medium text-fg">{sentTo}</span>, we sent a link to reset your password. It works for 1 hour.
          </>
        }
        aside={back}
      >
        <MockInbox email={sentTo} kind="reset" />
        <Button variant="secondary" size="lg" className="w-full" leading={<ArrowClockwise weight="regular" />} disabled={cooldown.active} loading={forgot.isPending} onClick={() => send(sentTo, true)}>
          {cooldown.active ? `Resend in ${cooldown.left}s` : 'Resend email'}
        </Button>
      </AuthLayout>
    )

  return (
    <AuthLayout icon={<Key weight="regular" />} title="Reset your password" subtitle="Enter the email you signed up with and we’ll send you a link to choose a new password." aside={back}>
      <form onSubmit={handleSubmit((v) => send(v.email))} noValidate className="space-y-4">
        <Field label="Email" error={formState.errors.email?.message}>
          <Input type="email" autoComplete="email" placeholder="you@company.com" leading={<EnvelopeSimple className="size-4" weight="regular" />} {...register('email')} />
        </Field>
        {forgot.isError && <FormNote>{forgot.error.message}</FormNote>}
        <Button type="submit" size="lg" className="w-full" loading={forgot.isPending}>
          Send reset link
        </Button>
      </form>
    </AuthLayout>
  )
}
