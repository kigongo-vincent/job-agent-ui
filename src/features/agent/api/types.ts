export type ActivityKind = 'find' | 'draft' | 'letter' | 'send' | 'inbox' | 'cv'
export type ActivityStatus = 'running' | 'done' | 'failed'

export type AgentActivity = {
  id: string
  applicationId: string | null
  kind: ActivityKind
  status: ActivityStatus
  title: string
  steps: { at: string; text: string }[]
  startedAt: string
  finishedAt: string | null
  updatedAt: string
}
