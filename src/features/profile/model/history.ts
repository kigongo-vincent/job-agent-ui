import type { Education, Experience } from '@/features/onboarding'

const month = (v: string) => {
  const d = new Date(v.length === 4 ? `${v}-01-01` : `${v}-01`)
  if (Number.isNaN(d.getTime())) return v
  return v.length === 4 ? v : d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
}

/** "Mar 2021 – Present", or a prompt when a CV didn't say. */
export const period = (start: string, end: string | null) => (start ? `${month(start)} – ${end ? month(end) : 'Present'}` : end ? `Until ${month(end)}` : 'No dates yet')

const newId = () => crypto.randomUUID().slice(0, 8)
export const newExperience = (): Experience => ({ id: newId(), title: '', company: '', start: '', end: null, highlights: [] })
export const newEducation = (): Education => ({ id: newId(), school: '', degree: '', start: '', end: null })

/** Replaces the entry with the same id, or puts a new one first. */
export const upsert = <T extends { id: string }>(list: T[], item: T) => (list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [item, ...list])
