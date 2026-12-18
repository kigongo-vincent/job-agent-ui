import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// Teach tailwind-merge our custom font-size token so `text-display` isn't mistaken for a colour.
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ['display'] } },
})

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))
