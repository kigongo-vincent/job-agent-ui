import { Browser, EnvelopeSimple, Robot } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import type { Job } from '../api/types'

export const CHANNEL: Record<Job['channel'], { label: string; icon: ReactNode }> = {
  email: { label: 'Apply by email', icon: <EnvelopeSimple /> },
  form: { label: 'Web form', icon: <Browser /> },
  ats: { label: 'ATS form', icon: <Robot /> },
}
export const MODE: Record<Job['workMode'], string> = {
  onsite: 'On-site',
  hybrid: 'Hybrid',
  remote: 'Remote',
}
