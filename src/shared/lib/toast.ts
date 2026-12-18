import { useSyncExternalStore } from 'react'

export type ToastTone = 'success' | 'error' | 'info'
export type ToastAction = { label: string; onClick: () => void }
export type Toast = {
  id: number
  tone: ToastTone
  title: string
  body?: string
  action?: ToastAction
  duration: number
}
type Options = { body?: string; action?: ToastAction; duration?: number }

/*
 * A tiny global toast store: call toast.success('Saved') from anywhere (components,
 * mutation callbacks). <Toaster /> renders whatever is in the store.
 */
let toasts: Toast[] = []
let nextId = 1
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

function push(tone: ToastTone, title: string, o: Options = {}) {
  const t: Toast = {
    id: nextId++,
    tone,
    title,
    body: o.body,
    action: o.action,
    duration: o.duration ?? (o.action ? 7000 : 4500),
  }
  toasts = [...toasts.slice(-3), t] // at most four on screen
  emit()
  return t.id
}

export function dismissToast(id: number) {
  toasts = toasts.filter((t) => t.id !== id)
  emit()
}

export const toast = Object.assign((title: string, o?: Options) => push('info', title, o), {
  success: (title: string, o?: Options) => push('success', title, o),
  error: (title: string, o?: Options) => push('error', title, o),
  info: (title: string, o?: Options) => push('info', title, o),
})

export const useToasts = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => toasts,
    () => toasts,
  )
