import { closeDraft, useDraftHost } from '../model/draft-store'
import { DraftModal } from './draft-modal'

/** Mount once (the app shell). Anything can then call openDraft(app). */
export function DraftHost() {
  const { app, open } = useDraftHost()
  return <DraftModal app={app} open={open} onOpenChange={(o) => !o && closeDraft()} />
}
