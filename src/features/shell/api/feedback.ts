import { useMutation } from '@tanstack/react-query'
import { http } from '@/lib/api'

export type FeedbackKind = 'idea' | 'problem' | 'praise'
export type FeedbackInput = { kind: FeedbackKind; message: string; page: string | null }

/** POST /feedback: goes to the team's inbox. `page` is the path only, never query strings. */
export const useSendFeedback = () => useMutation({ mutationKey: ['feedback'], mutationFn: (f: FeedbackInput) => http.post<void>('/feedback', f) })
