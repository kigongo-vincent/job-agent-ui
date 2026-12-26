import { Bell, CaretRight, ChartLineUp, ChatCircleText, Files, Moon, Plugs, Question, Robot, SignOut, ListChecks, SlidersHorizontal, Sparkle, UserCircle } from '@phosphor-icons/react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { setAgentHistory } from '@/features/agent'
import { useSession, useSignOut } from '@/features/auth'
import { toast } from '@/shared/lib/toast'
import { Avatar, InstallButton, List, ListButton, ListLink, ListRow } from '@/shared/ui'
import { FeedbackModal } from '../components/feedback-modal'
import { HelpDrawer } from '../components/help-drawer'
import { ThemeSwitch } from '../components/theme-switch'

/** The last tab on phones: everything the desktop sidebar holds that isn't a tab of its own. */
export function YouPage() {
  const { data: session } = useSession()
  const signOut = useSignOut()
  const navigate = useNavigate()
  const [help, setHelp] = useState(false)
  const [feedback, setFeedback] = useState(false)
  if (!session) return null
  const { user } = session

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight text-fg">You</h1>

      <Link to="/profile" className="flex items-center gap-4 rounded-xl bg-surface-1 p-4 transition-colors active:bg-surface-2">
        <Avatar name={user.name} src={user.avatarUrl} className="size-12 text-base" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-fg">{user.name}</span>
          <span className="block truncate text-sm text-fg-muted">{user.email}</span>
        </span>
        <CaretRight weight="bold" className="size-3.5 text-fg-subtle" />
      </Link>

      <InstallButton className="w-full" />

      <List title="Your search">
        <ListLink to="/insights" icon={<ChartLineUp />}>
          Insights
        </ListLink>
        <ListLink to="/profile" search={{ tab: 'documents' }} icon={<Files />}>
          Documents
        </ListLink>
        <ListLink to="/profile" search={{ tab: 'answers' }} icon={<ListChecks />}>
          Form answers
        </ListLink>
        <ListLink to="/profile" search={{ tab: 'preferences' }} icon={<SlidersHorizontal />}>
          Job preferences
        </ListLink>
      </List>

      <List title="Your agent">
        <ListButton icon={<Sparkle />} onClick={() => setAgentHistory(true)}>
          What it did lately
        </ListButton>
        <ListLink to="/settings" icon={<Robot />}>
          How it works for you
        </ListLink>
        <ListLink to="/settings" search={{ tab: 'connections' }} icon={<Plugs />}>
          Connections
        </ListLink>
        <ListLink to="/settings" search={{ tab: 'notifications' }} icon={<Bell />}>
          Notifications
        </ListLink>
      </List>

      <List title="App">
        <ListRow icon={<Moon />} aside={<ThemeSwitch />}>
          Theme
        </ListRow>
        <ListLink to="/settings" search={{ tab: 'account' }} icon={<UserCircle />}>
          Account and data
        </ListLink>
        <ListButton icon={<Question />} onClick={() => setHelp(true)}>
          Help
        </ListButton>
        <ListButton icon={<ChatCircleText />} onClick={() => setFeedback(true)}>
          Send feedback
        </ListButton>
      </List>

      <List>
        <ListButton danger icon={<SignOut />} onClick={() => signOut.mutate(undefined, { onSettled: () => (toast('Signed out'), void navigate({ to: '/sign-in' })) })}>
          Sign out
        </ListButton>
      </List>

      <HelpDrawer open={help} onOpenChange={setHelp} onFeedback={() => (setHelp(false), setFeedback(true))} />
      <FeedbackModal open={feedback} onOpenChange={setFeedback} />
    </div>
  )
}
