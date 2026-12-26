import type { Ease } from '../ui/apply-hint'

/** How an application is sent, in the groups people filter by. GET /jobs takes the same values as `ways`. */
export type Way = 'njia' | 'email' | 'site' | 'board' | 'self'
export const WAYS: { value: Way; label: string; eases: Ease[] }[] = [
  { value: 'njia', label: 'Njia can fill', eases: ['form'] },
  { value: 'email', label: 'By email', eases: ['email'] },
  { value: 'site', label: 'Their own site', eases: ['site'] },
  { value: 'board', label: 'Job board', eases: ['advert', 'account'] },
  { value: 'self', label: 'Only you can', eases: ['self', 'hand', 'email_page'] },
]
