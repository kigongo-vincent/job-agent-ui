import * as P from '@radix-ui/react-popover'
import { CaretUpDown, Check, MagnifyingGlass } from '@phosphor-icons/react'
import { useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { isPhone } from '@/shared/hooks/use-phone'
import { cn } from '@/shared/lib/cn'

export type ComboOption = { value: string; label: string; hint?: string }

/*
 * A searchable dropdown. With `allowCustom`, typing a value that isn't listed offers to use it as-is.
 *   <Combobox value={model} onChange={setModel} options={models} placeholder="Choose a model" />
 */
export function Combobox({
  value,
  onChange,
  options,
  placeholder = 'Choose…',
  loading,
  empty = 'Nothing to choose from',
  footer,
  allowCustom,
  id,
  'aria-label': ariaLabel,
}: {
  value: string
  onChange: (value: string) => void
  options: ComboOption[]
  placeholder?: string
  loading?: boolean
  empty?: ReactNode
  footer?: ReactNode
  allowCustom?: boolean
  id?: string
  'aria-label'?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listId = useId()
  const listRef = useRef<HTMLUListElement>(null)

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    const hits = q ? options.filter((o) => o.value.toLowerCase().includes(q) || o.label.toLowerCase().includes(q)) : options
    if (allowCustom && q && !options.some((o) => o.value.toLowerCase() === q)) return [...hits, { value: query.trim(), label: `Use “${query.trim()}”`, hint: 'Not in the list' }]
    return hits
  }, [options, query, allowCustom])

  const selected = options.find((o) => o.value === value)
  const pick = (v: string) => {
    onChange(v)
    setOpen(false)
  }
  const move = (to: number) => {
    const next = Math.max(0, Math.min(shown.length - 1, to))
    setActive(next)
    listRef.current?.children[next]?.scrollIntoView({ block: 'nearest' })
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') move(active + 1)
    else if (e.key === 'ArrowUp') move(active - 1)
    else if (e.key === 'Enter' && shown[active]) pick(shown[active].value)
    else return
    e.preventDefault()
  }

  return (
    <P.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (o) {
          setQuery('')
          setActive(Math.max(0, options.findIndex((x) => x.value === value)))
        }
      }}
    >
      <P.Trigger
        id={id}
        aria-label={ariaLabel}
        className="flex h-10 w-full items-center max-sm:h-11 gap-2 rounded-md bg-surface-2 px-3.5 text-left text-sm text-fg transition-colors hover:bg-surface-3 focus-visible:outline-2 focus-visible:outline-focus data-[state=open]:bg-surface-3"
      >
        <span className={cn('min-w-0 flex-1 truncate', !value && 'text-fg-subtle')}>{selected?.label ?? (value || placeholder)}</span>
        <CaretUpDown className="size-4 shrink-0 text-fg-subtle" />
      </P.Trigger>
      <P.Portal>
        <P.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          className="z-50 w-(--radix-popover-trigger-width) min-w-64 origin-(--radix-popover-content-transform-origin) rounded-lg bg-surface-3 p-1.5 ring-1 ring-surface-2 menu-pop"
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            // On phones this would cover the list with the keyboard before anyone asked to type.
            if (!isPhone()) (e.currentTarget as HTMLElement).querySelector('input')?.focus()
          }}
        >
          <div className="relative mb-1">
            <MagnifyingGlass className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-fg-subtle" />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setActive(0)
              }}
              onKeyDown={onKey}
              placeholder="Search"
              role="combobox"
              aria-expanded
              aria-controls={listId}
              aria-activedescendant={shown[active] ? `${listId}-${active}` : undefined}
              className="h-9 w-full rounded-md bg-surface-2 pr-2.5 pl-8.5 text-sm text-fg outline-none placeholder:text-fg-subtle"
            />
          </div>
          <ul ref={listRef} id={listId} role="listbox" className="max-h-72 overflow-y-auto">
            {loading && <li className="px-2 py-2 text-sm text-fg-muted">Loading…</li>}
            {!loading && shown.length === 0 && <li className="px-2 py-2 text-sm text-fg-muted">{empty}</li>}
            {!loading &&
              shown.map((o, i) => (
                <li
                  key={`${o.value}-${i}`}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={o.value === value}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(o.value)}
                  className={cn('flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-sm text-fg max-sm:py-3', i === active && 'bg-surface-2')}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{o.label}</span>
                    {(o.hint ?? (o.label !== o.value ? o.value : '')) && <span className="block truncate text-xs text-fg-muted">{o.hint ?? o.value}</span>}
                  </span>
                  {o.value === value && <Check className="size-4 shrink-0 text-primary" />}
                </li>
              ))}
          </ul>
          {footer && <div className="mt-1 px-2 pt-2 pb-1 text-xs text-fg-muted">{footer}</div>}
        </P.Content>
      </P.Portal>
    </P.Root>
  )
}
