import { Browser, EnvelopeSimple, Printer, Robot } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import type { Job } from '../api/types'

export const CHANNEL: Record<Job['channel'], { label: string; icon: ReactNode }> = {
  email: { label: 'Apply by email', icon: <EnvelopeSimple /> },
  form: { label: 'Web form', icon: <Browser /> },
  ats: { label: 'ATS form', icon: <Robot /> },
}
/** How to apply: what the employer asks for wins over where the job was found. */
export const applyWay = (job: Pick<Job, 'channel' | 'applyBy'>): { label: string; icon: ReactNode } => {
  if (job.channel === 'email') return CHANNEL.email
  if (job.applyBy === 'email') return { label: 'Email, address on their page', icon: <EnvelopeSimple /> }
  if (job.applyBy === 'hand') return { label: 'On paper', icon: <Printer /> }
  return CHANNEL[job.channel]
}
export const MODE: Record<Job['workMode'], string> = {
  onsite: 'On-site',
  hybrid: 'Hybrid',
  remote: 'Remote',
}
