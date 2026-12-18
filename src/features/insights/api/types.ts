export type Period = '7d' | '30d' | '90d'

/** A headline number with the same figure for the period before, for a trend arrow. */
export type Kpi = { value: number; previous: number }

/** GET /insights?period= */
export type Insights = {
  kpis: {
    applied: Kpi
    /** 0..1 */
    responseRate: Kpi
    /** 0..1, interviews per application */
    interviewRate: Kpi
    /** Days to first reply; lower is better. */
    avgResponseDays: Kpi
    /** 0..1, no reply after 21 days */
    ghostRate: Kpi
    offers: Kpi
  }
  /** Plain-language suggestions drawn from the numbers below. */
  tips: { tone: 'good' | 'idea' | 'warn'; text: string }[]
  funnel: {
    stage: 'discovered' | 'applied' | 'responded' | 'interview' | 'offer'
    label: string
    value: number
  }[]
  /** One entry per day (7d) or per week. */
  activity: {
    key: string
    label: string
    sent: number
    responses: number
    interviews: number
  }[]
  /** Where every application stands now. */
  outcomes: {
    key: 'waiting' | 'replied' | 'interview' | 'offer' | 'rejected' | 'ghosted'
    label: string
    value: number
  }[]
  sources: { name: string; applied: number; responses: number }[]
  /** Reply rate by how well the job fitted. */
  byFit: { label: string; applied: number; responses: number }[]
  /** Reply rate by when the application went out. */
  timing: {
    day: string
    slots: {
      slot: 'Morning' | 'Afternoon' | 'Evening'
      applied: number
      responses: number
    }[]
  }[]
  /** How long replies took. */
  replyTimes: { label: string; replies: number }[]
  /** Monthly salaries in matched jobs, in millions of UGX, against the user's target. */
  salaries: {
    bands: { label: string; min: number; jobs: number }[]
    target: number
  }
  skillGaps: { skill: string; jobs: number }[]
}
