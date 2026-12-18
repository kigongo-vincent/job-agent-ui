import { useSyncExternalStore } from 'react'

export type ConfirmOptions = {
  title: string
  body?: string
  confirmLabel?: string
  cancelLabel?: string
  /** Red confirm button for anything that can't be undone. */
  danger?: boolean
  /** The user must type this exact text to enable the confirm button. */
  typeToConfirm?: string
}

type Pending = ConfirmOptions & { resolve: (ok: boolean) => void }

/*
 * Promise-based confirmation: `if (await confirm({ title: 'Delete story?' })) …`.
 * <ConfirmHost /> renders the pending request as a modal.
 */
let pending: Pending | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function confirm(o: ConfirmOptions) {
  pending?.resolve(false)
  return new Promise<boolean>((resolve) => {
    pending = { ...o, resolve }
    emit()
  })
}

export function settleConfirm(ok: boolean) {
  pending?.resolve(ok)
  pending = null
  emit()
}

export const usePendingConfirm = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => pending,
    () => pending,
  )
