import { useSyncExternalStore } from 'react'
import type { Application } from '../api/types'

/** Which application's details are open (mounted once in the app shell, like the draft drawer). */
let current: Application | null = null
let open = false
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())

export const openDetails = (app: Application) => ((current = app), (open = true), emit())
export const closeDetails = () => ((open = false), emit())

let snap: { app: Application | null; open: boolean } = { app: current, open }
export const useDetailsHost = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => (snap.app === current && snap.open === open ? snap : (snap = { app: current, open })),
  )
