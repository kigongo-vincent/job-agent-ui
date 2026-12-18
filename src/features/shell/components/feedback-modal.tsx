import { Bug, Heart, Lightbulb } from '@phosphor-icons/react'
import { useState } from 'react'
import { toast } from '@/shared/lib/toast'
import { Button, Field, Modal, Segmented, Switch, Textarea } from '@/shared/ui'
import { useSendFeedback, type FeedbackKind } from '../api/feedback'

const KINDS = [
  { value: 'idea' as const, label: 'Idea', icon: <Lightbulb /> },
  { value: 'problem' as const, label: 'Problem', icon: <Bug /> },
  { value: 'praise' as const, label: 'Praise', icon: <Heart /> },
]
const PROMPT: Record<FeedbackKind, string> = {
  idea: 'What would make the agent more useful to you?',
  problem: 'What happened, and what did you expect instead?',
  praise: 'What’s working well?',
}

export function FeedbackModal({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [kind, setKind] = useState<FeedbackKind>('idea')
  const [message, setMessage] = useState('')
  const [withPage, setWithPage] = useState(true)
  const send = useSendFeedback()

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Send feedback" description="It goes straight to the people building Njia.">
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault()
          send.mutate(
            { kind, message: message.trim(), page: withPage ? window.location.pathname : null },
            {
              onSuccess: () => {
                toast.success('Thanks for the feedback', { body: 'We read every message.' })
                setMessage('')
                onOpenChange(false)
              },
              onError: (err) => toast.error('Couldn’t send', { body: err.message }),
            },
          )
        }}
      >
        <Segmented label="Kind of feedback" value={kind} onChange={setKind} options={KINDS} className="flex w-full" />
        <Field label={PROMPT[kind]}>
          <Textarea value={message} onChange={(e) => setMessage(e.target.value)} className="min-h-32" autoFocus maxLength={2000} />
        </Field>
        <label className="flex items-center justify-between gap-3 text-sm text-fg">
          <span>
            Include the page you’re on
            <span className="block text-xs text-fg-subtle">Just the page’s address, nothing you’ve typed.</span>
          </span>
          <Switch label="Include the page you’re on" checked={withPage} onCheckedChange={setWithPage} />
        </label>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" loading={send.isPending} disabled={message.trim().length < 3}>
            Send feedback
          </Button>
        </div>
      </form>
    </Modal>
  )
}
