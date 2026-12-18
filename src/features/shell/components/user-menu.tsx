import * as Menu from '@radix-ui/react-dropdown-menu'
import { CaretUpDown, ChatCircleText, GearSix, Question, SignOut } from '@phosphor-icons/react'
import { toast } from '@/shared/lib/toast'
import { useNavigate } from '@tanstack/react-router'
import { useSession, useSignOut } from '@/features/auth'
import { Avatar } from '@/shared/ui'
import { useState } from 'react'
import { FeedbackModal } from './feedback-modal'
import { HelpDrawer } from './help-drawer'
import { ThemeSwitch } from './theme-switch'

export function UserMenu({ compact }: { compact?: boolean }) {
  const { data: session } = useSession()
  const signOut = useSignOut()
  const navigate = useNavigate()
  const [help, setHelp] = useState(false)
  const [feedback, setFeedback] = useState(false)
  if (!session) return null
  const { user } = session

  return (
    <>
      <Menu.Root>
        <Menu.Trigger className="flex w-full items-center gap-2.5 rounded-md p-2 text-left transition-colors hover:bg-surface-2 data-[state=open]:bg-surface-2">
          <Avatar name={user.name} src={user.avatarUrl} />
          {!compact && (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-fg">{user.name}</span>
                <span className="block truncate text-xs text-fg-subtle">{user.email}</span>
              </span>
              <CaretUpDown className="size-4 text-fg-subtle" />
            </>
          )}
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Content side="top" align="start" sideOffset={8} className="menu-pop z-50 w-60 origin-(--radix-dropdown-menu-content-transform-origin) rounded-lg bg-surface-3 p-1.5 ring-1 ring-surface-2">
            <div className="flex items-center justify-between px-2 py-2">
              <span className="text-sm font-semibold text-fg">Theme</span>
              <ThemeSwitch />
            </div>
            <div className="my-1 h-px bg-surface-2" />
            <Menu.Item
              onSelect={() => void navigate({ to: '/settings' })}
              className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-sm text-fg outline-none data-highlighted:bg-surface-2 [&>svg]:size-4 [&>svg]:text-fg-muted"
            >
              <GearSix /> Settings
            </Menu.Item>
            <Menu.Item
              onSelect={() => setFeedback(true)}
              className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-sm text-fg outline-none data-highlighted:bg-surface-2 [&>svg]:size-4 [&>svg]:text-fg-muted"
            >
              <ChatCircleText /> Send feedback
            </Menu.Item>
            <Menu.Item
              onSelect={() => setHelp(true)}
              className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-sm text-fg outline-none data-highlighted:bg-surface-2 [&>svg]:size-4 [&>svg]:text-fg-muted"
            >
              <Question /> Help
            </Menu.Item>
            <div className="my-1 h-px bg-surface-2" />
            <Menu.Item
              onSelect={() =>
                signOut.mutate(undefined, {
                  onSettled: () => (toast('Signed out'), void navigate({ to: '/sign-in' })),
                })
              }
              className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-sm font-medium text-danger-fg outline-none data-highlighted:bg-danger-soft"
            >
              <SignOut className="size-4" /> Sign out
            </Menu.Item>
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>
      <HelpDrawer open={help} onOpenChange={setHelp} onFeedback={() => (setHelp(false), setFeedback(true))} />
      <FeedbackModal open={feedback} onOpenChange={setFeedback} />
    </>
  )
}
