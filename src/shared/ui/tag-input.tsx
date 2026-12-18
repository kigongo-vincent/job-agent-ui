import { Plus } from '@phosphor-icons/react'
import { AnimatePresence } from 'motion/react'
import { useState, type KeyboardEvent } from 'react'
import { cn } from '@/shared/lib/cn'
import { Chip } from './chip'

type TagInputProps = {
  value: string[]
  onChange: (v: string[]) => void
  placeholder?: string
  onQueryChange?: (q: string) => void
  id?: string
  className?: string
  max?: number
}

/** Chips plus a type-to-add input on a single filled surface. Enter or comma adds; Backspace removes the last chip. */
export function TagInput({ value, onChange, placeholder, onQueryChange, id, className, max = 30 }: TagInputProps) {
  const [draft, setDraft] = useState('')
  const setQ = (q: string) => {
    setDraft(q)
    onQueryChange?.(q)
  }
  const add = (raw: string) => {
    const t = raw.trim().replace(/,$/, '')
    if (!t || value.some((v) => v.toLowerCase() === t.toLowerCase()) || value.length >= max) return setQ('')
    onChange([...value, t])
    setQ('')
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      add(draft)
    } else if (e.key === 'Backspace' && !draft && value.length) {
      onChange(value.slice(0, -1))
    }
  }
  return (
    <div className={cn('flex min-h-10 flex-wrap items-center gap-1.5 rounded-md bg-surface-2 p-1.5 transition-colors focus-within:bg-surface-1 focus-within:outline-2 focus-within:outline-focus', className)}>
      <AnimatePresence initial={false}>
        {value.map((v) => (
          <Chip key={v} onRemove={() => onChange(value.filter((x) => x !== v))} className="h-7">
            {v}
          </Chip>
        ))}
      </AnimatePresence>
      <input
        id={id}
        value={draft}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={onKey}
        onBlur={() => draft && add(draft)}
        placeholder={value.length ? 'Add more…' : placeholder}
        className="h-7 min-w-32 flex-1 bg-transparent px-2 text-sm text-fg outline-none placeholder:text-fg-subtle"
      />
      {draft && (
        <button type="button" onClick={() => add(draft)} aria-label="Add" className="grid size-7 place-items-center rounded-sm bg-surface-3 text-fg">
          <Plus className="size-4" />
        </button>
      )}
    </div>
  )
}
