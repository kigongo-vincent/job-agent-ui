import { Hammer } from '@phosphor-icons/react'
import { EmptyState } from '@/shared/ui'

export function ComingSoonPage({ title, body }: { title: string; body: string }) {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight text-fg">{title}</h1>
      <EmptyState icon={<Hammer />} title="Being built" body={body} />
    </div>
  )
}
