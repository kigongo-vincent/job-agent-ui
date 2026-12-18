import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { env } from '@/config/env'
import { agentKeys, upsertActivity } from './queries'
import type { AgentActivity } from './types'

/** What each kind of work changes elsewhere in the app once it finishes. */
const REFRESH: Record<AgentActivity['kind'], string[][]> = {
  find: [['jobs'], ['home']],
  draft: [['applications'], ['home']],
  letter: [['applications']],
  send: [['applications'], ['home']],
  inbox: [['applications'], ['home'], ['insights']],
  cv: [['profile'], ['onboarding']],
}

/**
 * Follows the agent's work live over server-sent events. Mount once while signed in.
 * EventSource reconnects by itself; each reconnect starts with a fresh snapshot.
 */
export function useAgentStream() {
  const qc = useQueryClient()
  useEffect(() => {
    if (env.mockApi) return
    const source = new EventSource(`${env.apiBase}/agent/stream`, { withCredentials: true })
    source.addEventListener('snapshot', (e) => {
      const list = JSON.parse((e as MessageEvent<string>).data) as AgentActivity[]
      qc.setQueryData(agentKeys.activities(), (old: AgentActivity[] = []) => {
        const byId = new Map(old.map((a) => [a.id, a]))
        for (const a of list) byId.set(a.id, a)
        return [...byId.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 30)
      })
    })
    source.addEventListener('activity', (e) => {
      const activity = JSON.parse((e as MessageEvent<string>).data) as AgentActivity
      upsertActivity(qc, activity)
      if (activity.status !== 'running') for (const key of REFRESH[activity.kind]) void qc.invalidateQueries({ queryKey: key })
    })
    return () => source.close()
  }, [qc])
}
