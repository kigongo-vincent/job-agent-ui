export type AgentStatus = 'warming_up' | 'running' | 'paused'

/** GET /home/summary */
export type HomeSummary = {
  firstName: string
  agent: {
    status: AgentStatus
    sourcesActive: number
    nextRunAt: string | null
    lastRunAt: string | null
  }
  counts: {
    needsYou: number
    discovered: number
    sent: number
    interviews: number
  }
  nextSteps: { id: string; title: string; body: string; done: boolean }[]
}
