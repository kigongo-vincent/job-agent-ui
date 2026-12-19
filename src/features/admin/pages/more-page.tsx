import { Moon, SignOut } from '@phosphor-icons/react'
import { useNavigate } from '@tanstack/react-router'
import { useSession, useSignOut } from '@/features/auth'
import { ThemeSwitch } from '@/features/shell'
import { InstallButton, List, ListButton, ListLink, ListRow } from '@/shared/ui'
import { ADMIN_MORE } from '../model/nav'

/** Phones only: the admin pages that don't have a tab. */
export function MorePage() {
  const { data: session } = useSession()
  const signOut = useSignOut()
  const navigate = useNavigate()
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-fg">More</h1>
        <p className="truncate text-sm text-fg-muted">Signed in as {session?.user.email}</p>
      </header>
      <InstallButton className="w-full" />
      <List>
        {ADMIN_MORE.map(({ to, label, icon: Icon }) => (
          <ListLink key={to} to={to} icon={<Icon />}>
            {label}
          </ListLink>
        ))}
      </List>
      <List>
        <ListRow icon={<Moon />} aside={<ThemeSwitch />}>
          Theme
        </ListRow>
        <ListButton danger icon={<SignOut />} onClick={() => signOut.mutate(undefined, { onSettled: () => void navigate({ to: '/sign-in' }) })}>
          Sign out
        </ListButton>
      </List>
    </div>
  )
}
