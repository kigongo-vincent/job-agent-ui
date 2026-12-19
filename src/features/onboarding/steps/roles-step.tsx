import { Sparkle } from '@phosphor-icons/react'
import { AnimatePresence } from 'motion/react'
import { useState } from 'react'
import { Chip, Field, Input, TagInput } from '@/shared/ui'
import { useDebouncedValue } from '@/shared/hooks/use-debounced-value'
import { useSaveSearchProfile } from '../api/mutations'
import { useCountries, useRoleSuggestions } from '../api/queries'
import type { OpportunityType, SearchProfileDraft, Seniority, WorkMode } from '../api/types'
import { StepFrame } from '../components/step-frame'
import { useParts } from '../model/use-parts'
import type { StepProps } from './types'

const SENIORITY: { v: Seniority; l: string }[] = [
  { v: 'intern', l: 'Intern' },
  { v: 'junior', l: 'Junior' },
  { v: 'mid', l: 'Mid-level' },
  { v: 'senior', l: 'Senior' },
  { v: 'lead', l: 'Lead' },
]
const MODES: { v: WorkMode; l: string }[] = [
  { v: 'onsite', l: 'On-site' },
  { v: 'hybrid', l: 'Hybrid' },
  { v: 'remote', l: 'Remote' },
]
const TYPES: { v: OpportunityType; l: string }[] = [
  { v: 'job', l: 'Jobs' },
  { v: 'internship', l: 'Internships' },
  { v: 'graduate_trainee', l: 'Graduate trainee' },
  { v: 'fellowship', l: 'Fellowships' },
  { v: 'freelance', l: 'Freelance' },
  { v: 'volunteer', l: 'Volunteer' },
]
const PARTS = ['titles', 'level', 'extras'] as const
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

export function RolesStep({ state, onDone, onBack }: StepProps) {
  const save = useSaveSearchProfile()
  const countries = useCountries()
  const parts = useParts(PARTS, onBack)
  const currency = countries.data?.find((c) => c.code === state.market?.countryCode)?.currency ?? 'USD'

  const [sp, setSp] = useState<SearchProfileDraft>(
    () =>
      state.searchProfile ?? {
        name: '',
        titles: state.profile?.headline ? [state.profile.headline] : [],
        seniority: ['junior', 'mid'],
        workModes: ['onsite', 'hybrid', 'remote'],
        opportunityTypes: ['job'],
        salaryFloor: null,
        salaryCurrency: currency,
      },
  )
  const [query, setQuery] = useState('')
  const debounced = useDebouncedValue(query || sp.titles.at(-1) || state.profile?.headline || '', 350)
  const suggestions = useRoleSuggestions(debounced)
  const patch = (p: Partial<SearchProfileDraft>) => setSp((s) => ({ ...s, ...p }))
  const fresh = (suggestions.data?.titles ?? []).filter((t) => !sp.titles.some((x) => x.toLowerCase() === t.toLowerCase()))

  const partInvalid = {
    titles: sp.titles.length === 0,
    level: sp.seniority.length === 0 || sp.workModes.length === 0,
    extras: sp.opportunityTypes.length === 0,
  }[parts.part]

  const copy = {
    titles: {
      title: 'Which roles should we search for?',
      description: "Add every title you'd say yes to. We expand them into the synonyms employers use.",
    },
    level: {
      title: 'Level and work mode',
      description: 'Pick all that apply. Matching is stricter on level than on mode.',
    },
    extras: {
      title: 'Anything else?',
      description: 'Opportunity types to include, and an optional salary floor.',
    },
  }[parts.part]

  return (
    <StepFrame
      step="roles"
      partKey={parts.part}
      part={parts}
      {...copy}
      onBack={parts.back}
      disabled={partInvalid}
      loading={save.isPending}
      onSubmit={(e) => {
        e.preventDefault()
        if (partInvalid) return
        if (!parts.isLast) return parts.next()
        save.mutate(
          {
            ...sp,
            name: sp.name || sp.titles[0] || 'My search',
            salaryCurrency: currency,
          },
          { onSuccess: onDone },
        )
      }}
      error={save.isError ? save.error.message : null}
    >
      {parts.part === 'titles' && (
        <>
          <TagInput value={sp.titles} onChange={(titles) => patch({ titles })} onQueryChange={setQuery} placeholder="Software developer" />
          {fresh.length > 0 && (
            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-medium text-fg-subtle">
                <Sparkle className="size-3.5" /> Suggestions
              </p>
              <div className="flex flex-wrap gap-1.5">
                <AnimatePresence initial={false}>
                  {fresh.slice(0, 8).map((t) => (
                    <Chip key={t} onToggle={() => patch({ titles: [...sp.titles, t] })}>
                      + {t}
                    </Chip>
                  ))}
                </AnimatePresence>
              </div>
            </div>
          )}
        </>
      )}
      {parts.part === 'level' && (
        <>
          <ChipGroup label="Seniority" options={SENIORITY} value={sp.seniority} onToggle={(v) => patch({ seniority: toggle(sp.seniority, v) })} />
          <ChipGroup label="Work mode" options={MODES} value={sp.workModes} onToggle={(v) => patch({ workModes: toggle(sp.workModes, v) })} />
        </>
      )}
      {parts.part === 'extras' && (
        <>
          <ChipGroup label="Opportunity types" options={TYPES} value={sp.opportunityTypes} onToggle={(v) => patch({ opportunityTypes: toggle(sp.opportunityTypes, v) })} />
          <Field label="Minimum monthly salary" optional hint="The agent won't apply to jobs that clearly pay less.">
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              value={sp.salaryFloor ?? ''}
              onChange={(e) =>
                patch({
                  salaryFloor: e.target.value ? Number(e.target.value) : null,
                })
              }
              leading={<span className="text-xs font-medium">{currency}</span>}
              className="pl-13"
            />
          </Field>
        </>
      )}
    </StepFrame>
  )
}

function ChipGroup<T extends string>({ label, options, value, onToggle }: { label: string; options: { v: T; l: string }[]; value: T[]; onToggle: (v: T) => void }) {
  return (
    <div className="space-y-2" role="group" aria-label={label}>
      <p className="text-sm font-medium text-fg">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <Chip key={o.v} selected={value.includes(o.v)} onToggle={() => onToggle(o.v)}>
            {o.l}
          </Chip>
        ))}
      </div>
    </div>
  )
}
