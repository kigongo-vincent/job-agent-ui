import { ChatCircleText, Trash } from '@phosphor-icons/react'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { Badge, Button, EmptyState, Skeleton } from '@/shared/ui'
import { useDebouncedValue } from '@/shared/hooks/use-debounced-value'
import { dateTime, relativeTime } from '@/shared/lib/format'
import { toast } from '@/shared/lib/toast'
import { useDeleteFeedback, useFeedback } from '../api/queries'
import { PageHeader, Pager, SearchBox } from '../components/kit'

export function FeedbackPage() {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const { data, isPending } = useFeedback({ q: useDebouncedValue(q.trim()), page })
  const remove = useDeleteFeedback()

  return (
    <div className="space-y-6">
      <PageHeader title="Feedback" sub={data ? `${data.total.toLocaleString()} notes from people using Njia` : 'Notes people sent from inside the app.'} />
      <SearchBox value={q} onChange={(v) => (setQ(v), setPage(1))} placeholder="Search notes or email" />

      {isPending ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : data?.items.length === 0 ? (
        <EmptyState icon={<ChatCircleText />} title="No feedback yet" body="Notes sent from the app's “Send feedback” appear here." />
      ) : (
        <ul className="space-y-3">
          {data?.items.map((f) => (
            <li key={f.id} className="space-y-3 rounded-xl bg-surface-1 p-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-fg-subtle">
                <Badge>{f.kind}</Badge>
                {f.userId ? (
                  <button type="button" className="font-medium text-fg-muted hover:text-fg hover:underline" onClick={() => void navigate({ to: '/admin/users', search: { user: f.userId! } })}>
                    {f.userName} · {f.userEmail}
                  </button>
                ) : (
                  <span>Signed out</span>
                )}
                {f.page && <span>on {f.page}</span>}
                <span title={dateTime(f.createdAt)} className="ml-auto">
                  {relativeTime(f.createdAt)}
                </span>
              </div>
              <p className="whitespace-pre-wrap text-sm text-fg">{f.message}</p>
              <div className="flex justify-end">
                <Button
                  size="sm"
                  variant="ghost"
                  leading={<Trash className="size-4" />}
                  loading={remove.isPending && remove.variables === f.id}
                  onClick={() => remove.mutate(f.id, { onSuccess: () => toast.success('Note removed'), onError: (e) => toast.error("Couldn't remove it", { body: e.message }) })}
                >
                  Remove
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {data && data.total > 0 && <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}
    </div>
  )
}
