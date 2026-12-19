import { CaretRight } from '@phosphor-icons/react'
import { createLink } from '@tanstack/react-router'
import { forwardRef, type AnchorHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'

/* Grouped rows, the way a phone's settings app lists them. */

export function List({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      {title && <h2 className="px-4 text-sm font-medium text-fg-muted">{title}</h2>}
      <div className="overflow-hidden rounded-xl bg-surface-1">{children}</div>
    </section>
  )
}

type RowContent = { icon?: ReactNode; aside?: ReactNode; children: ReactNode }
const rowClass = 'flex min-h-13 w-full items-center gap-3.5 px-4 py-3 text-left text-base text-fg transition-colors active:bg-surface-2'

const Body = ({ icon, aside, children }: RowContent) => (
  <>
    {icon && <span className="text-xl text-fg-muted">{icon}</span>}
    <span className="min-w-0 flex-1">{children}</span>
    {aside}
  </>
)

const LinkRow = forwardRef<HTMLAnchorElement, AnchorHTMLAttributes<HTMLAnchorElement> & RowContent>(function LinkRow({ icon, children, aside, className, ...props }, ref) {
  return (
    <a ref={ref} className={cn(rowClass, className)} {...props}>
      <Body icon={icon} aside={aside ?? <CaretRight weight="bold" className="size-3.5 text-fg-subtle" />}>
        {children}
      </Body>
    </a>
  )
})

/** A row that opens another screen. Takes the router's `to` and `search`. */
export const ListLink = createLink(LinkRow)

export function ListButton({ onClick, danger, ...content }: RowContent & { onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={cn(rowClass, danger && 'text-danger-fg [&>span]:text-danger-fg')}>
      <Body {...content} />
    </button>
  )
}

/** A row holding a control, e.g. a switch, in `aside`. */
export const ListRow = (content: RowContent) => (
  <div className={cn(rowClass, 'active:bg-transparent')}>
    <Body {...content} />
  </div>
)
