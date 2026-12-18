import { ChatCircleText, HandWaving, PaperPlaneTilt, Trophy, UsersThree, XCircle } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import type { Tone } from '@/shared/lib/tone'
import type { Stage } from '../api/types'

export const STAGE: Record<Stage, { label: string; tone: Tone; icon: ReactNode }> = {
  draft: { label: 'Needs you', tone: 'warning', icon: <HandWaving /> },
  submitted: { label: 'Sent', tone: 'neutral', icon: <PaperPlaneTilt /> },
  responded: { label: 'Responded', tone: 'info', icon: <ChatCircleText /> },
  interview: { label: 'Interview', tone: 'primary', icon: <UsersThree /> },
  offer: { label: 'Offer', tone: 'success', icon: <Trophy /> },
  closed: { label: 'Closed', tone: 'neutral', icon: <XCircle /> },
}
