import { cn } from '@/shared/lib/cn'

/** One heading of a job advert and what's under it, as the employer wrote it. */
export type AdvertSection = {
  title: string
  blocks: { text?: string; items?: string[] }[]
}

/** A whole job advert, laid out in its own sections. */
export function Advert({ sections, className }: { sections: AdvertSection[]; className?: string }) {
  return (
    <div className={cn('space-y-6 text-[0.9375rem] leading-relaxed text-fg wrap-anywhere', className)}>
      {sections.map((s, i) => (
        <section key={i} className="space-y-2.5">
          {s.title && <h4 className="font-semibold">{s.title}</h4>}
          {s.blocks.map((b, j) => (b.items ? <Bullets key={j} items={b.items} /> : <p key={j}>{b.text}</p>))}
        </section>
      ))}
    </div>
  )
}

export function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item, i) => (
        <li key={i} className="flex gap-2.5">
          <span className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-fg-subtle" />
          <span className="min-w-0">{item}</span>
        </li>
      ))}
    </ul>
  )
}
