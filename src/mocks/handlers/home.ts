import { http, HttpResponse } from 'msw'
import { read } from '../db'
import { api, latency, unauthorized } from '../utils'

export const homeHandlers = [
  http.get(api('/home/summary'), async () => {
    await latency()
    const d = read()
    if (!d.signedIn) return unauthorized()
    const secs = d.onboardedAt ? (Date.now() - d.onboardedAt) / 1000 : 0
    const warming = secs < 25
    const discovered = Math.min(Math.floor(secs / 2), 48)
    const needsYou = Math.min(Math.floor(discovered / 8), 4)
    const grants = d.session.grants
    return HttpResponse.json({
      firstName: d.session.user.name.split(' ')[0],
      agent: {
        status: warming ? 'warming_up' : d.workspace?.settings.paused ? 'paused' : 'running',
        sourcesActive: 14 + (d.onboarding.market?.includeRemote ? 9 : 0),
        lastRunAt: new Date().toISOString(),
        nextRunAt: warming ? null : new Date(Date.now() + 6 * 3600_000).toISOString(),
      },
      counts: d.workspace
        ? {
            needsYou: d.workspace.applications.filter((a) => a.stage === 'draft').length,
            discovered: d.workspace.jobs.filter((j) => j.state !== 'skipped').length,
            sent: d.workspace.applications.filter((a) => a.stage !== 'draft').length,
            interviews: d.workspace.prep.interviews.length,
          }
        : { needsYou, discovered, sent: 0, interviews: 0 },
      nextSteps: [
        { id: 'profile', title: 'Profile confirmed', body: '', done: true },
        {
          id: 'gmail',
          title: 'Connect Gmail to apply by email',
          body: 'Without it, applications stay as drafts.',
          done: grants.gmailSend,
        },
        {
          id: 'answers',
          title: 'Fill your answer bank',
          body: 'Salary expectations, notice period and work authorization unblock most forms.',
          done: false,
        },
        {
          id: 'review',
          title: 'Review your first matches',
          body: 'Approve or skip, and the agent learns your taste.',
          done: false,
        },
      ],
    })
  }),
]
