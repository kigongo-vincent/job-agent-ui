import { WarningCircle } from '@phosphor-icons/react'
import { useState } from 'react'
import { settleConfirm, usePendingConfirm } from '@/shared/lib/confirm'
import { Button } from './button'
import { Input } from './input'
import { Modal } from './modal'

/** Renders the pending confirm() request. Mount once. */
export function ConfirmHost() {
  const req = usePendingConfirm()
  // Remount the body for each request so typed text resets.
  return (
    <Modal open={!!req} onOpenChange={(o) => !o && settleConfirm(false)} title={req?.title ?? ''} description={req?.body}>
      {req && <ConfirmBody key={req.title + (req.body ?? '')} danger={req.danger} typeToConfirm={req.typeToConfirm} confirmLabel={req.confirmLabel} cancelLabel={req.cancelLabel} />}
    </Modal>
  )
}

function ConfirmBody({ danger, typeToConfirm, confirmLabel = 'Confirm', cancelLabel = 'Cancel' }: { danger?: boolean; typeToConfirm?: string; confirmLabel?: string; cancelLabel?: string }) {
  const [typed, setTyped] = useState('')
  const blocked = !!typeToConfirm && typed.trim() !== typeToConfirm
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault()
        if (!blocked) settleConfirm(true)
      }}
    >
      {danger && (
        <p className="flex items-center gap-2 rounded-lg bg-danger-soft px-3 py-2.5 text-sm text-danger-fg">
          <WarningCircle className="size-4.5 shrink-0" /> This can't be undone.
        </p>
      )}
      {typeToConfirm && (
        <label className="block space-y-2 text-sm text-fg-muted">
          <span>
            Type <span className="font-semibold text-fg">{typeToConfirm}</span> to confirm
          </span>
          <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus autoComplete="off" />
        </label>
      )}
      <div className="flex justify-end gap-3">
        <Button type="button" variant="ghost" onClick={() => settleConfirm(false)}>
          {cancelLabel}
        </Button>
        <Button type="submit" variant={danger ? 'danger' : 'primary'} disabled={blocked} autoFocus={!typeToConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </form>
  )
}
