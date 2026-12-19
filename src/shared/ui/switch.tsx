import * as RSwitch from '@radix-ui/react-switch'
import { cn } from '@/shared/lib/cn'

type SwitchProps = RSwitch.SwitchProps & { label?: string }

export function Switch({ className, label, ...props }: SwitchProps) {
  return (
    <RSwitch.Root
      aria-label={label}
      className={cn('hit relative inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full bg-surface-3 transition-colors duration-200 data-[state=checked]:bg-primary disabled:opacity-50', className)}
      {...props}
    >
      <RSwitch.Thumb className="block size-4.5 translate-x-0.75 rounded-full bg-surface-1 transition-transform duration-200 ease-soft data-[state=checked]:translate-x-4.75" />
    </RSwitch.Root>
  )
}
