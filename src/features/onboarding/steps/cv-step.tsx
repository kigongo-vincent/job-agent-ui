import { zodResolver } from '@hookform/resolvers/zod'
import { FilePdf, MagicWand, UploadSimple } from '@phosphor-icons/react'
import { useRef, useState, type DragEvent } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { useSession } from '@/features/auth'
import { Button, Field, GoogleDriveLogo, Input, TagInput, Textarea } from '@/shared/ui'
import { cn } from '@/shared/lib/cn'
import { useConnectGoogle, useCvFromDrive, useStartWithoutCv, useUploadCv } from '../api/mutations'
import { ChoiceCard } from '../components/choice-card'
import { StepFrame } from '../components/step-frame'
import { useParts } from '../model/use-parts'
import type { StepProps } from './types'

const MAX_MB = 10
const ACCEPT = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']

export function CvStep({ onDone }: StepProps) {
  const [mode, setMode] = useState<'upload' | 'manual'>('upload')
  return mode === 'upload' ? <UploadMode onDone={onDone} onManual={() => setMode('manual')} /> : <ManualMode onDone={onDone} onExit={() => setMode('upload')} />
}

function UploadMode({ onDone, onManual }: { onDone: StepProps['onDone']; onManual: () => void }) {
  const upload = useUploadCv()
  const drive = useCvFromDrive()
  const connect = useConnectGoogle('cv')
  const driveGranted = useSession().data?.grants.drive
  const [driveReading, setDriveReading] = useState(false)
  const reading = upload.isPending || (drive.isPending && driveReading)
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const [file, setFile] = useState<File | null>(null)

  const take = (f: File | undefined) => {
    if (!f) return
    if (!ACCEPT.includes(f.type)) return setLocalError('Please upload a PDF or Word (.docx) file.')
    if (f.size > MAX_MB * 1024 * 1024) return setLocalError(`That file is over ${MAX_MB} MB.`)
    setLocalError(null)
    drive.reset()
    setFile(f)
    upload.mutate(f, { onSuccess: onDone })
  }
  const fromDrive = () => {
    setLocalError(null)
    setFile(null)
    upload.reset()
    if (!driveGranted) return connect.mutate(['drive'])
    setDriveReading(false)
    drive.mutate(() => setDriveReading(true), { onSuccess: (state) => state && onDone(state) })
  }
  const driveError = drive.error && drive.error.message !== 'cancelled' ? drive.error.message : null
  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    take(e.dataTransfer.files[0])
  }

  return (
    <StepFrame
      step="cv"
      title="Start with your CV"
      description="We read it once to fill your profile, so you never type the same detail twice."
      error={localError ?? upload.error?.message ?? driveError ?? connect.error?.message ?? null}
      primary={null}
    >
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn('flex flex-col items-center gap-4 rounded-xl px-6 py-10 text-center transition-colors', dragging ? 'bg-primary-soft' : 'bg-surface-1')}
      >
        <span className="grid size-11 place-items-center rounded-lg bg-surface-2 text-xl text-fg-muted">{reading ? <MagicWand className="animate-pulse" /> : <UploadSimple />}</span>
        {reading ? (
          <div className="w-full max-w-56 space-y-3">
            <p className="text-sm font-medium text-fg">Reading {file?.name ?? 'your CV'}…</p>
            <div className="h-1 overflow-hidden rounded-full bg-surface-2">
              <div className="h-full w-1/3 animate-slide rounded-full bg-primary" />
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-fg">Drop your CV here</p>
              <p className="text-xs text-fg-muted">PDF or Word, up to {MAX_MB} MB</p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => inputRef.current?.click()} leading={<FilePdf className="size-4" />}>
                Choose file
              </Button>
              <Button type="button" variant="secondary" size="sm" loading={drive.isPending || connect.isPending} onClick={fromDrive} leading={<GoogleDriveLogo className="size-4" />}>
                From Google Drive
              </Button>
            </div>
          </>
        )}
        <input ref={inputRef} type="file" accept=".pdf,.docx" className="sr-only" onChange={(e) => take(e.target.files?.[0])} />
      </div>

      <ChoiceCard role="button" selected={false} onSelect={onManual} icon={<MagicWand />} title="I don't have a CV yet" body="Answer three short questions and we'll build an ATS-ready CV for you." />
    </StepFrame>
  )
}

const manualSchema = z.object({
  fullName: z.string().trim().min(2, 'Tell us your name'),
  headline: z.string().trim().min(2, 'For example "Junior software developer"'),
  phone: z.string().trim().min(7, 'Add a number employers can call'),
  city: z.string().trim().min(2, 'Where are you based?'),
  story: z.string().trim().min(30, 'A few sentences help (30+ characters)'),
})
type ManualForm = z.infer<typeof manualSchema>

const MANUAL_PARTS = ['basics', 'contact', 'experience'] as const
const PART_FIELDS: Record<(typeof MANUAL_PARTS)[number], (keyof ManualForm)[]> = {
  basics: ['fullName', 'headline'],
  contact: ['phone', 'city'],
  experience: ['story'],
}

function ManualMode({ onDone, onExit }: { onDone: StepProps['onDone']; onExit: () => void }) {
  const start = useStartWithoutCv()
  const parts = useParts(MANUAL_PARTS, onExit)
  const [skills, setSkills] = useState<string[]>([])
  const { register, handleSubmit, trigger, formState } = useForm<ManualForm>({
    resolver: zodResolver(manualSchema),
    mode: 'onTouched',
  })
  const e = formState.errors

  const copy = {
    basics: {
      title: 'What should we call you?',
      description: 'This goes at the top of your CV.',
    },
    contact: {
      title: 'How can employers reach you?',
      description: 'Your email comes from your Google account.',
    },
    experience: {
      title: 'What have you done so far?',
      description: 'School, jobs, side projects, volunteering, family business: it all counts. Plain words are fine.',
    },
  }[parts.part]

  return (
    <StepFrame
      step="cv"
      partKey={parts.part}
      part={parts}
      {...copy}
      onBack={parts.back}
      loading={start.isPending}
      primaryLabel={parts.isLast ? 'Build my profile' : 'Continue'}
      onSubmit={async (ev) => {
        ev.preventDefault()
        if (!(await trigger(PART_FIELDS[parts.part]))) return
        if (!parts.isLast) return parts.next()
        handleSubmit((v) => start.mutate({ ...v, skills }, { onSuccess: onDone }))()
      }}
      error={start.isError ? start.error.message : null}
    >
      {parts.part === 'basics' && (
        <>
          <Field label="Full name" error={e.fullName?.message}>
            <Input autoComplete="name" autoFocus {...register('fullName')} />
          </Field>
          <Field label="What do you do?" error={e.headline?.message}>
            <Input placeholder="Junior software developer" {...register('headline')} />
          </Field>
        </>
      )}
      {parts.part === 'contact' && (
        <>
          <Field label="Phone" error={e.phone?.message}>
            <Input type="tel" autoComplete="tel" autoFocus placeholder="+256 7…" {...register('phone')} />
          </Field>
          <Field label="City" error={e.city?.message}>
            <Input autoComplete="address-level2" placeholder="Kampala" {...register('city')} />
          </Field>
        </>
      )}
      {parts.part === 'experience' && (
        <>
          <Field label="Your story" error={e.story?.message}>
            <Textarea rows={5} autoFocus placeholder="I studied IT at Makerere, built an inventory app for my aunt's shop, and fixed phones for 2 years…" {...register('story')} />
          </Field>
          <Field label="Skills" optional hint="Press Enter after each one">
            <TagInput value={skills} onChange={setSkills} placeholder="React, customer service, Excel…" />
          </Field>
        </>
      )}
    </StepFrame>
  )
}
