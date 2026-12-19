import { useState } from 'react'
import type { OpportunityType, RemoteRegion, Seniority, WorkMode } from '@/features/onboarding'
import { toast } from '@/shared/lib/toast'
import { Chip, Field, Input, Skeleton, Slider, Switch, TagInput } from '@/shared/ui'
import { usePreferences, useSavePreferences } from '../api/queries'
import type { Preferences } from '../api/types'
import { SaveBar } from './save-bar'
import { Section } from './section'

const SENIORITY: { v: Seniority; l: string }[] = [
  { v: 'intern', l: 'Intern' },
  { v: 'junior', l: 'Junior' },
  { v: 'mid', l: 'Mid-level' },
  { v: 'senior', l: 'Senior' },
  { v: 'lead', l: 'Lead' },
]
const MODES: { v: WorkMode; l: string }[] = [
  { v: 'remote', l: 'Remote' },
  { v: 'hybrid', l: 'Hybrid' },
  { v: 'onsite', l: 'On-site' },
]
const TYPES: { v: OpportunityType; l: string }[] = [
  { v: 'job', l: 'Jobs' },
  { v: 'internship', l: 'Internships' },
  { v: 'graduate_trainee', l: 'Graduate trainee' },
  { v: 'fellowship', l: 'Fellowships' },
  { v: 'freelance', l: 'Freelance' },
  { v: 'volunteer', l: 'Volunteer' },
]
const REGIONS: { v: RemoteRegion; l: string }[] = [
  { v: 'worldwide', l: 'Worldwide' },
  { v: 'africa', l: 'Africa' },
  { v: 'emea', l: 'EMEA' },
  { v: 'europe', l: 'Europe' },
  { v: 'americas', l: 'Americas' },
  { v: 'apac', l: 'Asia-Pacific' },
]

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

export function PreferencesTab() {
  const { data, isPending, isError, error } = usePreferences()
  if (isPending) return <Skeleton className="h-96 rounded-xl" />
  if (isError) return <p className="rounded-md bg-danger-soft p-4 text-sm text-danger-fg">{error.message}</p>
  return <Editor key={JSON.stringify(data)} saved={data} />
}

function Chips<T extends string>({ options, value, onChange, label }: { options: { v: T; l: string }[]; value: T[]; onChange: (v: T[]) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <Chip key={o.v} selected={value.includes(o.v)} onToggle={() => onChange(toggle(value, o.v))}>
          {o.l}
        </Chip>
      ))}
    </div>
  )
}

function Editor({ saved }: { saved: Preferences }) {
  const [p, setP] = useState(saved)
  const save = useSavePreferences()
  const dirty = JSON.stringify(p) !== JSON.stringify(saved)
  const s = p.search
  const m = p.market
  const setS = (x: Partial<Preferences['search']>) => setP({ ...p, search: { ...s, ...x } })
  const setM = (x: Partial<Preferences['market']>) => setP({ ...p, market: { ...m, ...x } })

  const onSave = () => {
    if (!s.titles.length) return void toast.error('Add at least one role', { body: 'The agent needs something to search for.' })
    if (!s.workModes.length) return void toast.error('Pick at least one work style')
    save.mutate(p, { onSuccess: () => toast.success('Preferences saved', { body: 'New matches will reflect them on the next sweep.' }), onError: (e) => toast.error('Couldn’t save', { body: e.message }) })
  }

  return (
    <>
      <Section title="Roles you want" sub="Job titles the agent searches for. It also finds close variations.">
        <TagInput value={s.titles} onChange={(titles) => setS({ titles })} placeholder="e.g. Backend Developer" max={10} />
      </Section>

      <Section title="Level and type" sub="The agent won't apply to jobs outside these.">
        <div className="grid gap-6 lg:grid-cols-2">
          <Field label="Seniority">
            <Chips label="Seniority" options={SENIORITY} value={s.seniority} onChange={(seniority) => setS({ seniority })} />
          </Field>
          <Field label="Opportunity types">
            <Chips label="Opportunity types" options={TYPES} value={s.opportunityTypes} onChange={(opportunityTypes) => setS({ opportunityTypes })} />
          </Field>
        </div>
      </Section>

      <Section title="Where and how" sub="Your base, and how far the agent looks beyond it.">
        <div className="grid gap-6 lg:grid-cols-2">
          <Field label="City">
            <Input value={m.city} onChange={(e) => setM({ city: e.target.value })} />
          </Field>
          <Field label="Work style">
            <Chips label="Work style" options={MODES} value={s.workModes} onChange={(workModes) => setS({ workModes })} />
          </Field>
        </div>
        <div className="flex items-center justify-between gap-4 rounded-lg bg-surface-2 px-4 py-3">
          <div>
            <p className="text-sm font-medium text-fg">Include remote jobs from abroad</p>
            <p className="text-xs text-fg-muted">Roles you can do from {m.city || 'home'} for teams elsewhere.</p>
          </div>
          <Switch label="Include remote jobs from abroad" checked={m.includeRemote} onCheckedChange={(includeRemote) => setM({ includeRemote })} />
        </div>
        {m.includeRemote && (
          <div className="grid gap-6 lg:grid-cols-2">
            <Field label="Remote regions">
              <Chips label="Remote regions" options={REGIONS} value={m.remoteRegions} onChange={(remoteRegions) => setM({ remoteRegions })} />
            </Field>
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-medium text-fg">Working hours overlap</span>
                <span className="font-semibold tabular-nums text-fg">{m.timezoneOverlapHours} h or more</span>
              </div>
              <Slider min={0} max={8} step={1} value={m.timezoneOverlapHours} onValueChange={(v) => setM({ timezoneOverlapHours: v })} label="Working hours overlap" />
            </div>
          </div>
        )}
      </Section>

      <Section title="Pay" sub="The agent won't apply to jobs that state clearly less. Many don't state pay.">
        <Field label={`Minimum monthly salary (${s.salaryCurrency})`} optional>
          <Input
            inputMode="numeric"
            value={s.salaryFloor === null ? '' : s.salaryFloor.toLocaleString()}
            placeholder="No minimum"
            onChange={(e) => {
              const n = Number(e.target.value.replace(/[^\d]/g, ''))
              setS({ salaryFloor: e.target.value.trim() && n ? n : null })
            }}
            className="max-w-xs"
          />
        </Field>
      </Section>

      <SaveBar dirty={dirty} saving={save.isPending} onSave={onSave} onDiscard={() => setP(saved)} />
    </>
  )
}
