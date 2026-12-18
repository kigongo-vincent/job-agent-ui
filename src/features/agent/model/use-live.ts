import { useEffect, useState } from 'react'
import { useActivities } from '../api/queries'
import type { AgentActivity } from '../api/types'

/** How long a finished activity stays on screen before it settles into history. */
export const LINGER_MS = 6000
/** Steps often land within milliseconds of each other; show each one at least this long. */
const STEP_MS = 700

const isLive = (a: AgentActivity, now: number) => a.status === 'running' || (a.finishedAt !== null && now - Date.parse(a.finishedAt) < LINGER_MS)

/** Re-renders every `ms` while `active`, so lingering activities expire on time. */
function useNow(active: boolean, ms = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [active, ms])
  return now
}

/** Activities that are running or just finished, newest first. */
export function useLiveActivities() {
  const { data = [] } = useActivities()
  const anyRecent = data.some((a) => a.status === 'running' || a.finishedAt !== null)
  const now = useNow(anyRecent)
  return { live: data.filter((a) => isLive(a, now)), all: data }
}

/** The live activity for one application, if the agent is on it. */
export function useApplicationActivity(applicationId: string) {
  const { live } = useLiveActivities()
  return live.find((a) => a.applicationId === applicationId) ?? null
}

/**
 * How many of the activity's steps to show. Reveals them one at a time, so a burst of
 * steps still reads as the agent working through them, and holds the finished look
 * until the last step has had its turn.
 */
export function useRevealedSteps(activity: AgentActivity) {
  const total = activity.steps.length
  const [state, setState] = useState({ id: activity.id, shown: 1 })
  const shown = state.id === activity.id ? Math.min(state.shown, total) : 1
  useEffect(() => {
    if (shown >= total) return
    const t = setTimeout(() => setState({ id: activity.id, shown: shown + 1 }), STEP_MS)
    return () => clearTimeout(t)
  }, [activity.id, shown, total])
  const caughtUp = shown >= total
  return {
    steps: activity.steps.slice(0, shown),
    status: caughtUp ? activity.status : ('running' as const),
  }
}
