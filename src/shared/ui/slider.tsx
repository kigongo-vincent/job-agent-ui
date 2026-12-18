import * as RSlider from '@radix-ui/react-slider'
import { cn } from '@/shared/lib/cn'

type SliderProps = Omit<RSlider.SliderProps, 'value' | 'onValueChange' | 'defaultValue'> & { value: number; onValueChange: (v: number) => void; label: string }

export function Slider({ value, onValueChange, label, className, ...props }: SliderProps) {
  return (
    <RSlider.Root value={[value]} onValueChange={([v]) => v !== undefined && onValueChange(v)} className={cn('relative flex h-5 w-full touch-none select-none items-center', className)} {...props}>
      <RSlider.Track className="relative h-1.5 grow overflow-hidden rounded-full bg-surface-3">
        <RSlider.Range className="absolute h-full rounded-full bg-primary" />
      </RSlider.Track>
      <RSlider.Thumb aria-label={label} className="block size-4.5 rounded-full bg-primary transition-transform duration-150 hover:scale-110" />
    </RSlider.Root>
  )
}
