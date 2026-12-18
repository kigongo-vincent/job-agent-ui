export const COMPETENCIES = ['leadership', 'teamwork', 'conflict', 'failure', 'impact'] as const
export type Competency = (typeof COMPETENCIES)[number]

export type ChecklistItem = { id: string; label: string; done: boolean }

export type UpcomingInterview = {
  id: string
  title: string
  company: string
  round: string
  at: string
  location: string
  checklist: ChecklistItem[]
  likelyQuestions: string[]
}

/** A reusable STAR story (FR-PREP-3). */
export type Story = {
  id: string
  title: string
  competency: Competency
  situation: string
  action: string
  result: string
}

export type NewStory = Omit<Story, 'id'>

export type Topic = { id: string; label: string; done: boolean }

/** GET /prep */
export type PrepOverview = {
  interviews: UpcomingInterview[]
  stories: Story[]
  topics: Topic[]
}
