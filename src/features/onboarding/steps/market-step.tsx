import { Globe, MagnifyingGlass, MapPin } from '@phosphor-icons/react'
import { useMemo, useState } from 'react'
import { Chip, Field, Input, Skeleton, Slider, Switch } from '@/shared/ui'
import { cn } from '@/shared/lib/cn'
import { useSaveMarket } from '../api/mutations'
import { useCountries, useMarketDetection } from '../api/queries'
import type { MarketChoice, RemoteRegion } from '../api/types'
import { StepFrame } from '../components/step-frame'
import { useParts } from '../model/use-parts'
import type { StepProps } from './types'

const REGIONS: { value: RemoteRegion; label: string }[] = [
  { value: 'worldwide', label: 'Worldwide' },
  { value: 'africa', label: 'Africa' },
  { value: 'emea', label: 'EMEA' },
  { value: 'europe', label: 'Europe' },
  { value: 'americas', label: 'Americas' },
  { value: 'apac', label: 'APAC' },
]
const PARTS = ['local', 'remote', 'relocate'] as const
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

export function MarketStep({ state, onDone, onBack }: StepProps) {
  const detect = useMarketDetection()
  const countries = useCountries()
  const save = useSaveMarket()
  const parts = useParts(PARTS, onBack)
  const [edited, setEdited] = useState<MarketChoice | null>(state.market)
  const [q, setQ] = useState('')

  // User edits win; until then, defaults derive from detection (no effect needed).
  const choice: MarketChoice | null =
    edited ??
    (detect.data
      ? {
          countryCode: detect.data.country.code,
          city: detect.data.city,
          includeRemote: true,
          remoteRegions: ['worldwide', 'africa'],
          timezoneOverlapHours: 4,
          relocationCountries: [],
        }
      : null)
  const patch = (p: Partial<MarketChoice>) => choice && setEdited({ ...choice, ...p })
  const country = countries.data?.find((c) => c.code === choice?.countryCode) ?? detect.data?.country
  const filtered = useMemo(() => (countries.data ?? []).filter((c) => c.name.toLowerCase().includes(q.toLowerCase())), [countries.data, q])

  const copy = {
    local: {
      title: 'Where are you based?',
      description: 'Your local market decides which job boards we search, plus currency, phone format and privacy rules.',
      aside: detect.data && (
        <ul className="space-y-1.5 text-xs">
          <li className="font-medium text-fg-subtle">How we guessed</li>
          {detect.data.signals.map((s) => (
            <li key={s.label} className="flex justify-between gap-4">
              <span>{s.label}</span>
              <span className="font-medium text-fg">{s.value}</span>
            </li>
          ))}
        </ul>
      ),
    },
    remote: {
      title: 'International remote jobs',
      description: 'We only include remote roles open to people in your country, never "US only".',
      aside: null,
    },
    relocate: {
      title: 'Open to relocating?',
      description: "We'll also search these markets. Skip if you're staying put.",
      aside: null,
    },
  }[parts.part]

  return (
    <StepFrame
      step="market"
      partKey={parts.part}
      part={parts}
      {...copy}
      onBack={parts.back}
      disabled={!choice}
      loading={save.isPending}
      primaryLabel={parts.isLast ? (choice?.relocationCountries.length ? 'Continue' : 'Skip') : 'Continue'}
      onSubmit={(e) => {
        e.preventDefault()
        if (!choice) return
        if (!parts.isLast) return parts.next()
        save.mutate(choice, { onSuccess: onDone })
      }}
      error={detect.isError ? 'We could not detect your location. Pick your country below.' : save.isError ? save.error.message : null}
    >
      {parts.part === 'local' &&
        (!choice || !country ? (
          <Skeleton className="h-64 rounded-xl" />
        ) : (
          <>
            <div className="flex items-center gap-3 rounded-lg bg-primary-soft p-3.5">
              <span className="grid size-10 place-items-center rounded-md bg-surface-1 text-xl" aria-hidden>
                {country.flag}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-primary-soft-fg">
                  {choice.city ? `${choice.city}, ` : ''}
                  {country.name}
                </p>
                <p className="text-xs text-primary-soft-fg">
                  {country.sources} job sources · {country.currency} · {country.timezone}
                </p>
              </div>
            </div>
            <Field label="City">
              <Input value={choice.city} onChange={(e) => patch({ city: e.target.value })} leading={<MapPin className="size-4" />} />
            </Field>
            <div className="space-y-2">
              <p className="text-sm font-medium text-fg">Country</p>
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search countries" leading={<MagnifyingGlass className="size-4" />} />
              <div className="grid max-h-56 grid-cols-2 gap-1 overflow-y-auto sm:grid-cols-3">
                {filtered.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => patch({ countryCode: c.code })}
                    aria-pressed={c.code === choice.countryCode}
                    className={cn(
                      'flex items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm transition-colors',
                      c.code === choice.countryCode ? 'bg-primary-soft font-medium text-primary-soft-fg' : 'text-fg-muted hover:bg-surface-2 hover:text-fg',
                    )}
                  >
                    <span aria-hidden>{c.flag}</span>
                    <span className="truncate">{c.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </>
        ))}

      {parts.part === 'remote' && choice && (
        <>
          <div className="flex items-center gap-3 rounded-lg bg-surface-1 p-3.5">
            <span className="grid size-9 place-items-center rounded-md bg-surface-2 text-lg text-fg-muted">
              <Globe />
            </span>
            <div className="flex-1">
              <p className="text-sm font-semibold text-fg">Include remote jobs</p>
              <p className="text-xs text-fg-muted">Searches international remote boards and company sites</p>
            </div>
            <Switch label="Include remote jobs" checked={choice.includeRemote} onCheckedChange={(v) => patch({ includeRemote: v })} />
          </div>
          <fieldset disabled={!choice.includeRemote} className="space-y-5 transition-opacity disabled:opacity-40">
            <div className="space-y-2">
              <p className="text-sm font-medium text-fg">Regions that accept you</p>
              <div className="flex flex-wrap gap-1.5">
                {REGIONS.map((r) => (
                  <Chip
                    key={r.value}
                    selected={choice.remoteRegions.includes(r.value)}
                    onToggle={() =>
                      patch({
                        remoteRegions: toggle(choice.remoteRegions, r.value),
                      })
                    }
                  >
                    {r.label}
                  </Chip>
                ))}
              </div>
            </div>
            <div className="space-y-3">
              <div className="flex items-baseline justify-between text-sm">
                <p className="font-medium text-fg">Minimum working-hours overlap</p>
                <span className="tabular-nums text-fg-muted">{choice.timezoneOverlapHours} h</span>
              </div>
              <Slider label="Timezone overlap hours" min={0} max={8} step={1} value={choice.timezoneOverlapHours} onValueChange={(v) => patch({ timezoneOverlapHours: v })} />
            </div>
          </fieldset>
        </>
      )}

      {parts.part === 'relocate' && choice && countries.data && (
        <div className="flex flex-wrap gap-1.5">
          {countries.data
            .filter((c) => c.code !== choice.countryCode)
            .map((c) => (
              <Chip
                key={c.code}
                selected={choice.relocationCountries.includes(c.code)}
                onToggle={() =>
                  patch({
                    relocationCountries: toggle(choice.relocationCountries, c.code),
                  })
                }
                icon={<span aria-hidden>{c.flag}</span>}
              >
                {c.name}
              </Chip>
            ))}
        </div>
      )}
    </StepFrame>
  )
}
