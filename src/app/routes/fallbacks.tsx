import { Compass, WarningCircle } from '@phosphor-icons/react'
import type { ErrorComponentProps } from '@tanstack/react-router'
import { Button, EmptyState } from '@/shared/ui'

export function RootError({ error, reset }: ErrorComponentProps) {
  return (
    <div className="grid min-h-dvh place-items-center p-6">
      <EmptyState icon={<WarningCircle />} title="Something went wrong" body={error instanceof Error ? error.message : 'Unexpected error'} action={<Button onClick={reset}>Try again</Button>} />
    </div>
  )
}

export function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center p-6">
      <EmptyState icon={<Compass />} title="Nothing here" body="That page doesn't exist." action={<Button onClick={() => history.back()}>Go back</Button>} />
    </div>
  )
}
