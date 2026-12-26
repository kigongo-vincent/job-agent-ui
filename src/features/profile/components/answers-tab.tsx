import { useState } from 'react'
import { toast } from '@/shared/lib/toast'
import { Chip, Combobox, Field, Input, Segmented, Skeleton, Switch } from '@/shared/ui'
import { useCommonAnswers, useSaveCommonAnswers } from '../api/queries'
import type { CommonAnswers } from '../api/types'
import { COUNTRIES } from '../lib/countries'
import { SaveBar } from './save-bar'
import { Section } from './section'

const YES_NO: { value: CommonAnswers['relocate']; label: string }[] = [
  { value: '', label: 'Ask me' },
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
]
const GENDERS: { v: CommonAnswers['gender']; l: string }[] = [
  { v: 'female', l: 'Female' },
  { v: 'male', l: 'Male' },
  { v: 'nonbinary', l: 'Non-binary' },
  { v: 'private', l: 'Prefer not to say' },
]

/** The personal questions most forms ask, answered once. */
export function AnswersTab() {
  const { data, isPending, isError, error } = useCommonAnswers()
  if (isPending) return <Skeleton className="h-96 rounded-xl" />
  if (isError) return <p className="rounded-md bg-danger-soft p-4 text-sm text-danger-fg">{error.message}</p>
  return <Editor key={JSON.stringify(data)} saved={data} />
}

function Editor({ saved }: { saved: CommonAnswers }) {
  const [a, setA] = useState(saved)
  const save = useSaveCommonAnswers()
  const set = (x: Partial<CommonAnswers>) => setA({ ...a, ...x })
  const onSave = () =>
    save.mutate(a, { onSuccess: () => toast.success('Form answers saved'), onError: (e) => toast.error('Couldn’t save', { body: e.message }) })

  return (
    <>
      <Section title="Right to work" sub="Njia never guesses these. Leave anything empty and it asks you each time.">
        <div className="grid gap-6 lg:grid-cols-2">
          <Field label="Nationality" optional>
            <Combobox value={a.nationality} onChange={(nationality) => set({ nationality })} options={COUNTRIES} placeholder="Choose a country" />
          </Field>
          <Field label="Countries you can work in without a visa sponsor" optional>
            <Combobox
              value=""
              onChange={(c) => c && !a.workCountries.includes(c) && set({ workCountries: [...a.workCountries, c] })}
              options={COUNTRIES.filter((c) => !a.workCountries.includes(c.value))}
              placeholder="Add a country"
            />
          </Field>
        </div>
        {a.workCountries.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {a.workCountries.map((c) => (
              <Chip key={c} onRemove={() => set({ workCountries: a.workCountries.filter((x) => x !== c) })}>
                {c}
              </Chip>
            ))}
          </div>
        )}
      </Section>

      <Section title="Pay and start">
        <div className="grid gap-6 lg:grid-cols-2">
          <Field label="Monthly pay you expect, before tax" optional>
            <div className="flex gap-2">
              <Input aria-label="Currency" value={a.salaryCurrency} maxLength={3} onChange={(e) => set({ salaryCurrency: e.target.value.toUpperCase().replace(/[^A-Z]/g, '') })} className="w-20" />
              <Input
                aria-label="Monthly pay"
                inputMode="numeric"
                placeholder="For example 2,000"
                value={a.salaryAmount?.toLocaleString() ?? ''}
                onChange={(e) => set({ salaryAmount: Number(e.target.value.replace(/\D/g, '')) || null })}
                className="flex-1"
              />
            </div>
          </Field>
          <Field label="Notice period" optional>
            <Input value={a.noticePeriod} maxLength={80} placeholder="For example 1 month, or Immediately" onChange={(e) => set({ noticePeriod: e.target.value })} />
          </Field>
          <Choice label="Would you relocate?" value={a.relocate} onChange={(relocate) => set({ relocate })} />
          <Choice label="Would you travel for work?" value={a.travel} onChange={(travel) => set({ travel })} />
        </div>
      </Section>

      <Section title="About you">
        <Field label="Name you go by" optional>
          <Input value={a.preferredName} maxLength={120} onChange={(e) => set({ preferredName: e.target.value })} className="max-w-sm" />
        </Field>
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-fg">Gender</p>
          <div role="group" aria-label="Gender" className="flex flex-wrap gap-2">
            {GENDERS.map((g) => (
              <Chip key={g.v} selected={a.gender === g.v} onToggle={() => set({ gender: a.gender === g.v ? '' : g.v })}>
                {g.l}
              </Chip>
            ))}
          </div>
        </div>
        <Toggle
          label="Choose “prefer not to say” for other personal questions"
          sub="Ethnicity, disability, veteran status, religion and so on."
          checked={a.keepPrivate}
          onChange={(keepPrivate) => set({ keepPrivate })}
        />
      </Section>

      <Section title="Usual confirmations">
        <Toggle
          label="Accept privacy notices"
          sub="Only the ones a form can’t be sent without. Never marketing, messages or other terms."
          checked={a.agreePrivacy}
          onChange={(agreePrivacy) => set({ agreePrivacy })}
        />
        <Toggle
          label="My profile lists every employer I’ve had"
          sub="Njia then answers “Have you worked here before?” from it."
          checked={a.allEmployers}
          onChange={(allEmployers) => set({ allEmployers })}
        />
      </Section>

      <SaveBar dirty={JSON.stringify(a) !== JSON.stringify(saved)} saving={save.isPending} onSave={onSave} onDiscard={() => setA(saved)} />
    </>
  )
}

function Choice({ label, value, onChange }: { label: string; value: CommonAnswers['relocate']; onChange: (v: CommonAnswers['relocate']) => void }) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium text-fg">{label}</p>
      <Segmented label={label} value={value} onChange={onChange} options={YES_NO} />
    </div>
  )
}

function Toggle({ label, sub, checked, onChange }: { label: string; sub: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg bg-surface-2 px-4 py-3">
      <div>
        <p className="text-sm font-medium text-fg">{label}</p>
        <p className="text-xs text-fg-muted">{sub}</p>
      </div>
      <Switch label={label} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}
