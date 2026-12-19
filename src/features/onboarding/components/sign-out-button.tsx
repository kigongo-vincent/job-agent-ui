import { SignOut } from '@phosphor-icons/react'
import { useSession, useSignOut } from '@/features/auth'
import { toast } from '@/shared/lib/toast'
import { Button } from '@/shared/ui'

type Props = { onSignedOut: () => void }

/** Signs out; setup answers already saved on the server are there on the next sign-in. */
function useLeave(onSignedOut: () => void) {
  const signOut = useSignOut()
  return {
    pending: signOut.isPending,
    leave: () => signOut.mutate(undefined, { onSettled: () => (toast('Signed out'), onSignedOut()) }),
  }
}

/** Phone header: icon only. */
export function SignOutIcon({ onSignedOut }: Props) {
  const { pending, leave } = useLeave(onSignedOut)
  return (
    <Button size="icon" variant="ghost" aria-label="Sign out" className="-mr-2" onClick={leave} loading={pending}>
      {!pending && <SignOut className="size-4.5" />}
    </Button>
  )
}

/** Who is signed in, with a way out. */
export function AccountRow({ onSignedOut }: Props) {
  const { data: session } = useSession()
  const { pending, leave } = useLeave(onSignedOut)
  return (
    <div className="flex items-center gap-2 px-2">
      <span className="min-w-0 flex-1 truncate text-xs text-fg-muted">{session?.user.email}</span>
      <Button size="sm" variant="ghost" className="shrink-0" leading={<SignOut />} onClick={leave} loading={pending}>
        Sign out
      </Button>
    </div>
  )
}
