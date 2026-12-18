import { useSyncExternalStore } from 'react'
import type { Application } from '../api/types'

/** Which draft is open in the shared "Finish your application" drawer (mounted once in the app shell). */
let current: Application | null = null
let open = false
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())

export const openDraft = (app: Application) => ((current = app), (open = true), emit())
export const closeDraft = () => ((open = false), emit()) // keep `current` so the closing animation still has content

let snap: { app: Application | null; open: boolean } = { app: current, open }
export const useDraftHost = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => (snap.app === current && snap.open === open ? snap : (snap = { app: current, open })),
  )
