import * as Dialog from '@radix-ui/react-dialog'
import * as M from '@radix-ui/react-dropdown-menu'
import { CaretDown, CaretRight } from '@phosphor-icons/react'
import { createContext, useContext, useState, type ReactNode } from 'react'
import { usePhone } from '@/shared/hooks/use-phone'
import { cn } from '@/shared/lib/cn'
import { Grabber, sheetBottom, sheetClass, useSheetDrag } from './sheet'

/*
 * Menus with sub-menus: a dropdown on desktop (Radix: keyboard, typeahead and focus
 * handled), and a sheet of full-width rows on phones, where sub-menus open in place.
 *   <Menu trigger={<Button …/>}>
 *     <MenuItem icon={<Copy />} onSelect={…}>Copy link</MenuItem>
 *     <MenuSub label="Share" icon={<ShareNetwork />}>…</MenuSub>
 *   </Menu>
 */
const panel = 'z-50 min-w-52 origin-(--radix-dropdown-menu-content-transform-origin) rounded-lg bg-surface-3 p-1.5 ring-1 ring-surface-2 menu-pop'
const item =
  'flex cursor-pointer select-none items-center gap-2.5 rounded-md px-2 py-2 text-sm text-fg outline-none data-disabled:cursor-default data-disabled:text-fg-subtle data-highlighted:bg-surface-2 [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-fg-muted'
const row =
  'flex min-h-12 w-full select-none items-center gap-3.5 rounded-lg px-3 py-2.5 text-left text-base text-fg active:bg-surface-2 disabled:text-fg-subtle [&>svg]:size-5 [&>svg]:shrink-0 [&>svg]:text-fg-muted'

/** Set inside a phone sheet: closes it. Null means the items are in a dropdown. */
const SheetMenu = createContext<(() => void) | null>(null)

type MenuProps = {
  trigger: ReactNode
  children: ReactNode
  align?: 'start' | 'center' | 'end'
  side?: 'top' | 'bottom' | 'left' | 'right'
  label?: string
}

export function Menu(props: MenuProps) {
  return usePhone() ? <PhoneMenu {...props} /> : <DropdownMenu {...props} />
}

function DropdownMenu({ trigger, children, align = 'end', side = 'bottom', label }: MenuProps) {
  return (
    <M.Root modal={false}>
      <M.Trigger asChild>{trigger}</M.Trigger>
      <M.Portal>
        <M.Content align={align} side={side} sideOffset={6} collisionPadding={12} aria-label={label} className={panel} onClick={(e) => e.stopPropagation()}>
          {children}
        </M.Content>
      </M.Portal>
    </M.Root>
  )
}

function PhoneMenu({ trigger, children, label }: MenuProps) {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  const { handle } = useSheetDrag(close)
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        {/* Taps inside belong to the menu, not to a card it was opened from. */}
        <Dialog.Overlay className="drawer-overlay fixed inset-0 z-50 bg-overlay" onClick={(e) => e.stopPropagation()} />
        <Dialog.Content
          aria-describedby={undefined}
          onClick={(e) => e.stopPropagation()}
          // Nothing to type here, so focus the sheet rather than lighting up its first row.
          onOpenAutoFocus={(e) => (e.preventDefault(), (e.currentTarget as HTMLElement).focus())}
          className={cn('fixed z-50 flex flex-col bg-surface-1 outline-none', sheetClass)}
        >
          <div {...handle} className="relative shrink-0 touch-none px-5 pt-5 pb-2">
            <Grabber />
            <Dialog.Title className="truncate text-sm font-medium text-fg-muted">{label ?? 'Options'}</Dialog.Title>
          </div>
          <div className={cn('min-h-0 overflow-y-auto overscroll-contain px-2', sheetBottom)}>
            <SheetMenu value={close}>{children}</SheetMenu>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function MenuItem({ icon, children, onSelect, danger, disabled, hint }: { icon?: ReactNode; children: ReactNode; onSelect?: () => void; danger?: boolean; disabled?: boolean; hint?: string }) {
  const close = useContext(SheetMenu)
  const content = (
    <>
      {icon}
      <span className="flex-1">{children}</span>
      {hint && <span className="text-xs text-fg-subtle">{hint}</span>}
    </>
  )
  if (close)
    return (
      <button type="button" disabled={disabled} onClick={() => (close(), onSelect?.())} className={cn(row, danger && 'text-danger-fg [&>svg]:text-danger-fg')}>
        {content}
      </button>
    )
  return (
    <M.Item disabled={disabled} onSelect={onSelect} className={cn(item, danger && 'text-danger-fg data-highlighted:bg-danger-soft [&>svg]:text-danger-fg')}>
      {content}
    </M.Item>
  )
}

export function MenuCheckbox({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  const inSheet = useContext(SheetMenu)
  const content = (
    <>
      <span className={cn('grid size-4 place-items-center rounded-sm ring-1 ring-fg-subtle', checked && 'bg-primary ring-primary')}>{checked && <span className="size-1.5 rounded-full bg-primary-fg" />}</span>
      <span className="flex-1">{children}</span>
    </>
  )
  if (inSheet)
    return (
      <button type="button" role="checkbox" aria-checked={checked} onClick={() => onChange(!checked)} className={row}>
        {content}
      </button>
    )
  return (
    <M.CheckboxItem checked={checked} onCheckedChange={onChange} onSelect={(e) => e.preventDefault()} className={item}>
      {content}
    </M.CheckboxItem>
  )
}

export function MenuSub({ icon, label, children }: { icon?: ReactNode; label: string; children: ReactNode }) {
  const inSheet = useContext(SheetMenu)
  const [open, setOpen] = useState(false)
  if (inSheet)
    return (
      <>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={row}>
          {icon}
          <span className="flex-1">{label}</span>
          <CaretDown weight="bold" className={cn('!size-3.5 !text-fg-subtle transition-transform', open && 'rotate-180')} />
        </button>
        {open && <div className="mb-1 ml-4 rounded-lg bg-surface-2/60 p-1">{children}</div>}
      </>
    )
  return (
    <M.Sub>
      <M.SubTrigger className={cn(item, 'data-[state=open]:bg-surface-2')}>
        {icon}
        <span className="flex-1">{label}</span>
        <CaretRight weight="bold" className="!size-3 !text-fg-subtle" />
      </M.SubTrigger>
      <M.Portal>
        <M.SubContent sideOffset={6} alignOffset={-6} collisionPadding={12} className={panel}>
          {children}
        </M.SubContent>
      </M.Portal>
    </M.Sub>
  )
}

export function MenuSeparator() {
  return useContext(SheetMenu) ? <div role="separator" className="mx-3 my-1 h-px bg-surface-2" /> : <M.Separator className="-mx-1.5 my-1.5 h-px bg-surface-2" />
}
export function MenuLabel({ children }: { children: ReactNode }) {
  return useContext(SheetMenu) ? <p className="px-3 pb-1 pt-2 text-sm font-medium text-fg-subtle">{children}</p> : <M.Label className="px-2 pb-1 pt-1.5 text-xs font-medium text-fg-subtle">{children}</M.Label>
}
