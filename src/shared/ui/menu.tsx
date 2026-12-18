import * as M from '@radix-ui/react-dropdown-menu'
import { CaretRight } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'

/*
 * Dropdown menus with sub-menus, on Radix (keyboard, typeahead and focus handled).
 *   <Menu trigger={<Button …/>}>
 *     <MenuItem icon={<Copy />} onSelect={…}>Copy link</MenuItem>
 *     <MenuSub label="Share" icon={<ShareNetwork />}>…</MenuSub>
 *   </Menu>
 */
const panel = 'z-50 min-w-52 origin-(--radix-dropdown-menu-content-transform-origin) rounded-lg bg-surface-3 p-1.5 ring-1 ring-surface-2 menu-pop'
const item =
  'flex cursor-pointer select-none items-center gap-2.5 rounded-md px-2 py-2 text-sm text-fg outline-none data-disabled:cursor-default data-disabled:text-fg-subtle data-highlighted:bg-surface-2 [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-fg-muted'

export function Menu({
  trigger,
  children,
  align = 'end',
  side = 'bottom',
  label,
}: {
  trigger: ReactNode
  children: ReactNode
  align?: 'start' | 'center' | 'end'
  side?: 'top' | 'bottom' | 'left' | 'right'
  label?: string
}) {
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

export function MenuItem({ icon, children, onSelect, danger, disabled, hint }: { icon?: ReactNode; children: ReactNode; onSelect?: () => void; danger?: boolean; disabled?: boolean; hint?: string }) {
  return (
    <M.Item disabled={disabled} onSelect={onSelect} className={cn(item, danger && 'text-danger-fg data-highlighted:bg-danger-soft [&>svg]:text-danger-fg')}>
      {icon}
      <span className="flex-1">{children}</span>
      {hint && <span className="text-xs text-fg-subtle">{hint}</span>}
    </M.Item>
  )
}

export function MenuCheckbox({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <M.CheckboxItem checked={checked} onCheckedChange={onChange} onSelect={(e) => e.preventDefault()} className={item}>
      <span className={cn('grid size-4 place-items-center rounded-sm ring-1 ring-fg-subtle', checked && 'bg-primary ring-primary')}>{checked && <span className="size-1.5 rounded-full bg-primary-fg" />}</span>
      <span className="flex-1">{children}</span>
    </M.CheckboxItem>
  )
}

export function MenuSub({ icon, label, children }: { icon?: ReactNode; label: string; children: ReactNode }) {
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

export const MenuSeparator = () => <M.Separator className="-mx-1.5 my-1.5 h-px bg-surface-2" />
export const MenuLabel = ({ children }: { children: ReactNode }) => <M.Label className="px-2 pb-1 pt-1.5 text-xs font-medium text-fg-subtle">{children}</M.Label>
