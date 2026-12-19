import { useSaveSettings, useSettings } from '@/features/settings'
import { confirm } from '@/shared/lib/confirm'
import { toast } from '@/shared/lib/toast'
import { useApplyToJob, useUnapplyJob, useUpdateJob } from '../api/queries'
import type { Job } from '../api/types'

/** A link back to this job in the app (what Share sends). */
export const jobLink = (job: Pick<Job, 'id'>) => `${window.location.origin}/jobs?job=${job.id}`
export const shareText = (job: Pick<Job, 'title' | 'company'>) => `${job.title} at ${job.company}`

export async function copyText(text: string, what = 'Link') {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(`${what} copied`)
  } catch {
    toast.error(`Couldn't copy the ${what.toLowerCase()}`)
  }
}

/** Opens a share target in a new tab (email, WhatsApp, LinkedIn, X). */
export function shareTo(target: 'email' | 'whatsapp' | 'linkedin' | 'x', job: Job) {
  const url = encodeURIComponent(jobLink(job))
  const text = encodeURIComponent(shareText(job))
  const href = {
    email: `mailto:?subject=${text}&body=${text}%0A${url}`,
    whatsapp: `https://wa.me/?text=${text}%20${url}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
    x: `https://x.com/intent/post?text=${text}&url=${url}`,
  }[target]
  window.open(href, '_blank', 'noopener,noreferrer')
}

/** What applying does next, honestly: only email applications can go out from here. */
export const appliedNote = (job: Pick<Job, 'title' | 'company' | 'channel' | 'applyBy'>) =>
  job.channel === 'email'
    ? `${job.title} at ${job.company} is now in your applications.`
    : job.applyBy === 'hand'
      ? `${job.company} wants applications on paper. Your CV and letter are ready in Applications.`
      : job.applyBy === 'email'
        ? `${job.company} wants an email, but its address is only on the job page. Your CV and letter are ready in Applications.`
        : `${job.company} takes applications on its own site. Your CV and letter are ready in Applications.`

/** Every job action, each with its toast (and Undo where it makes sense). */
export function useJobActions(job: Job) {
  const update = useUpdateJob()
  const apply = useApplyToJob()
  const unapply = useUnapplyJob()
  const { data: settings } = useSettings()
  const saveSettings = useSaveSettings()
  const busy = update.isPending || apply.isPending || unapply.isPending

  const setState = (state: Job['state'], done: string, undoTo: Job['state'] = job.state) =>
    update.mutate(
      { id: job.id, patch: { state } },
      {
        onSuccess: () =>
          toast.success(done, {
            action: {
              label: 'Undo',
              onClick: () => update.mutate({ id: job.id, patch: { state: undoTo } }),
            },
          }),
        onError: (e) => toast.error("Couldn't update the job", { body: e.message }),
      },
    )

  return {
    busy,
    apply: () =>
      apply.mutate(job.id, {
        onSuccess: () =>
          toast.success('The agent is on it', {
            body: appliedNote(job),
            action: {
              label: 'Undo',
              onClick: () =>
                unapply.mutate(job.id, {
                  onSuccess: () => toast('Application cancelled'),
                }),
            },
          }),
        onError: (e) => toast.error("Couldn't apply", { body: e.message }),
      }),
    toggleSave: () => (job.state === 'saved' ? setState('new', 'Removed from saved') : setState('saved', 'Saved for later')),
    skip: () => setState('skipped', 'Job skipped'),
    notInterested: (reason: string) => {
      update.mutate({
        id: job.id,
        patch: { state: 'skipped', feedback: 'down' },
      })
      toast.success('Got it, fewer like this', {
        body: `Reason: ${reason.toLowerCase()}.`,
        action: {
          label: 'Undo',
          onClick: () =>
            update.mutate({
              id: job.id,
              patch: { state: job.state, feedback: job.feedback },
            }),
        },
      })
    },
    rate: (v: 'up' | 'down') => {
      const next = job.feedback === v ? null : v
      update.mutate({ id: job.id, patch: { feedback: next } })
      if (next) toast(next === 'up' ? 'Thanks, more like this' : 'Thanks, fewer like this')
    },
    blockCompany: async () => {
      if (!settings) return
      const ok = await confirm({
        title: `Never apply to ${job.company}?`,
        body: 'The agent will skip their jobs and hide them from your list. You can undo this in Settings.',
        confirmLabel: 'Block company',
        danger: false,
      })
      if (!ok) return
      const before = settings
      saveSettings.mutate(
        {
          ...settings,
          blocklist: [...new Set([...settings.blocklist, job.company])],
          hideBlocked: true,
        },
        {
          onSuccess: () =>
            toast.success(`${job.company} blocked`, {
              action: {
                label: 'Undo',
                onClick: () => saveSettings.mutate(before),
              },
            }),
          onError: (e) => toast.error("Couldn't block the company", { body: e.message }),
        },
      )
    },
    reportScam: async () => {
      const ok = await confirm({
        title: 'Report this job as a scam?',
        body: 'It is hidden from your list and checked by our team. The agent will never apply to it.',
        confirmLabel: 'Report',
        danger: true,
      })
      if (!ok) return
      update.mutate({
        id: job.id,
        patch: { state: 'skipped', feedback: 'down' },
      })
      toast.success('Reported. Thanks for keeping everyone safe.')
    },
  }
}
