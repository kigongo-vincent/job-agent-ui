import * as Dialog from '@radix-ui/react-dialog'
import { X } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { Grabber, sheetBottom, sheetClass, useSheetDrag } from './sheet'

type ModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  trigger?: ReactNode
  /** Opened from another dialog, which it dims. */
  nested?: boolean
  children: ReactNode
}

/** Dialog for short tasks (a small form): centred on desktop, a bottom sheet on phones. */
export function Modal({ open, onOpenChange, title, description, trigger, nested, children }: ModalProps) {
  const { handle } = useSheetDrag(() => onOpenChange(false))
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>}
      <Dialog.Portal>
        <Dialog.Overlay className={cn('drawer-overlay fixed inset-0 bg-overlay', nested ? 'z-50' : 'z-40')} />
        <Dialog.Content
          className={cn(
            'modal-pop fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl bg-surface-1 outline-none ring-1 ring-surface-3',
            sheetClass,
          )}
        >
          <div {...handle} className="relative flex shrink-0 touch-none items-start gap-4 px-5 pb-4 pt-6 sm:touch-auto sm:px-7 sm:pb-5 sm:pt-7">
            <Grabber />
            <div className="min-w-0 flex-1 space-y-1">
              <Dialog.Title className="text-lg font-semibold text-fg">{title}</Dialog.Title>
              {description ? <Dialog.Description className="text-sm text-fg-muted">{description}</Dialog.Description> : <Dialog.Description className="sr-only">Dialog</Dialog.Description>}
            </div>
            <Dialog.Close className="-mr-2 -mt-1 grid size-9 shrink-0 place-items-center rounded-md text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg max-sm:size-11" aria-label="Close">
              <X weight="regular" className="size-5" />
            </Dialog.Close>
          </div>
          <div className={cn('min-h-0 overflow-y-auto overscroll-contain px-5 pb-6 pt-1 sm:px-7 sm:pb-7', sheetBottom)}>{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
