import { Button, GoogleLogo, type ButtonProps } from '@/shared/ui'

/** Neutral Google button with the official colour mark, per Google's sign-in branding. */
export function GoogleButton(props: ButtonProps) {
  return (
    <Button size="lg" variant="secondary" leading={<GoogleLogo className="size-4.5" />} {...props}>
      Continue with Google
    </Button>
  )
}
