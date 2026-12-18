import * as Dialog from '@radix-ui/react-dialog'
import { X } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'

const widths = { sm: 'max-w-md', lg: 'max-w-2xl' } as const

type DrawerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  /** Shown left of the title, e.g. a company logo. */
  media?: ReactNode
  /** Extra header content under the title, e.g. tabs. */
  headerExtra?: ReactNode
  footer?: ReactNode
  size?: keyof typeof widths
  trigger?: ReactNode
  children: ReactNode
}

/** Right-hand panel over the page. Header and footer stay put; the body scrolls. */
export function Drawer({ open, onOpenChange, title, description, media, headerExtra, footer, size = 'sm', trigger, children }: DrawerProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>}
      <Dialog.Portal>
        <Dialog.Overlay className="drawer-overlay fixed inset-0 z-40 bg-overlay" />
        <Dialog.Content className={cn('drawer-right fixed inset-y-0 right-0 z-50 flex w-full flex-col bg-surface-1 outline-none ring-1 ring-surface-3', widths[size])}>
          <header className="space-y-5 px-6 pb-4 pt-6">
            <div className="flex items-start gap-4">
              {media}
              <div className="min-w-0 flex-1 space-y-0.5">
                <Dialog.Title className="text-lg font-semibold leading-snug text-fg">{title}</Dialog.Title>
                {description ? <Dialog.Description className="text-sm text-fg-muted">{description}</Dialog.Description> : <Dialog.Description className="sr-only">Details</Dialog.Description>}
              </div>
              <Dialog.Close className="-mr-2 -mt-1 grid size-9 shrink-0 place-items-center rounded-md text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg" aria-label="Close">
                {/* Outline weight: a filled X reads as heavy next to the title. */}
                <X weight="regular" className="size-5" />
              </Dialog.Close>
            </div>
            {headerExtra}
          </header>
          <div className="flex-1 overflow-y-auto px-6 pb-8 pt-2">{children}</div>
          {footer && (
            <>
              <div className="h-px bg-surface-2" />
              <footer className="flex flex-wrap items-center gap-3 px-6 py-4">{footer}</footer>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
