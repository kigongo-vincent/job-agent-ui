import { useSyncExternalStore } from 'react'

/** Whether "What the agent did" is open (shown by AgentDock, mounted once in the app). */
let open = false
const subs = new Set<() => void>()

export const setAgentHistory = (next: boolean) => {
  open = next
  subs.forEach((f) => f())
}
export const useAgentHistory = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => open,
  )
