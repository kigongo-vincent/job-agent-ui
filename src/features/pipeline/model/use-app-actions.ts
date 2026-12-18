import { confirm } from '@/shared/lib/confirm'
import { toast } from '@/shared/lib/toast'
import { useDeleteApplication, useMoveApplication, useRestoreApplication } from '../api/queries'
import type { Application, Stage } from '../api/types'

export const STAGE_NAME: Record<Stage, string> = {
  draft: 'Needs you',
  submitted: 'Sent',
  responded: 'Responded',
  interview: 'Interview',
  offer: 'Offer',
  closed: 'Closed',
}

/** Card actions, each with a toast; moves and deletes can be undone. */
export function useAppActions() {
  const move = useMoveApplication()
  const del = useDeleteApplication()
  const restore = useRestoreApplication()

  const moveTo = (app: Application, stage: Stage, detail: string | null = null) => {
    if (stage === app.stage && detail === app.detail) return
    move.mutate(
      { id: app.id, stage, detail },
      {
        onSuccess: () =>
          toast.success(detail ? `Marked as ${detail.toLowerCase()}` : `Moved to ${STAGE_NAME[stage]}`, {
            body: `${app.title} · ${app.company}`,
            action: {
              label: 'Undo',
              onClick: () =>
                move.mutate({
                  id: app.id,
                  stage: app.stage,
                  detail: app.detail,
                }),
            },
          }),
        onError: (e) => toast.error("Couldn't move the application", { body: e.message }),
      },
    )
  }

  const remove = async (app: Application) => {
    const ok = await confirm({
      title: 'Delete this application?',
      body: `${app.title} at ${app.company} will be removed from your pipeline.`,
      confirmLabel: 'Delete',
      danger: true,
    })
    if (!ok) return false
    del.mutate(app, {
      onSuccess: () =>
        toast.success('Application deleted', {
          action: { label: 'Undo', onClick: () => restore.mutate(app) },
        }),
      onError: (e) => toast.error("Couldn't delete it", { body: e.message }),
    })
    return true
  }

  return { moveTo, remove }
}
