import { CheckCircle, Lightning, WarningCircle } from '@phosphor-icons/react'
import { useState } from 'react'
import { Badge, Button, Field, Input } from '@/shared/ui'
import { cn } from '@/shared/lib/cn'
import { toast } from '@/shared/lib/toast'
import { useTestAI, useUpdateAI } from '../api/queries'
import type { AIProvider, AIProviderName, AITestResult } from '../api/types'
import { Panel } from './kit'

/** Ready-made links; any OpenAI-compatible URL works. Prices are a starting point to check against the provider's page. */
const PRESETS: { label: string; provider: AIProviderName; baseUrl: string; model: string; priceInput: number; priceOutput: number }[] = [
  { label: 'Anthropic', provider: 'anthropic', baseUrl: '', model: '', priceInput: 0, priceOutput: 0 },
  { label: 'Groq', provider: 'openai', baseUrl: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile', priceInput: 0.59, priceOutput: 0.79 },
  { label: 'OpenRouter', provider: 'openai', baseUrl: 'https://openrouter.ai/api/v1', model: 'meta-llama/llama-3.3-70b-instruct', priceInput: 0.13, priceOutput: 0.4 },
  { label: 'Together', provider: 'openai', baseUrl: 'https://api.together.xyz/v1', model: 'meta-llama/Llama-3.3-70B-Instruct-Turbo', priceInput: 0.88, priceOutput: 0.88 },
  { label: 'Ollama', provider: 'openai', baseUrl: 'http://localhost:11434/v1', model: 'llama3.1', priceInput: 0, priceOutput: 0 },
  { label: 'Custom link', provider: 'openai', baseUrl: '', model: '', priceInput: 0, priceOutput: 0 },
]

const KEY_SOURCE = { app: 'Saved here', env: 'From the server .env', '': 'Not set' } as const

export function AIProviderPanel({ provider }: { provider: AIProvider }) {
  const update = useUpdateAI()
  const test = useTestAI()
  const [form, setForm] = useState({
    provider: provider.name,
    baseUrl: provider.baseUrl,
    model: provider.model,
    priceInput: String(provider.priceInput),
    priceOutput: String(provider.priceOutput),
    apiKey: '',
  })
  const [preset, setPreset] = useState(() => (provider.name === 'anthropic' ? 'Anthropic' : (PRESETS.find((p) => p.baseUrl && p.baseUrl === provider.baseUrl)?.label ?? 'Custom link')))
  const [result, setResult] = useState<AITestResult | null>(null)
  const openai = form.provider === 'openai'
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }))

  const choose = (label: string) => {
    const p = PRESETS.find((x) => x.label === label)
    if (!p) return
    setPreset(label)
    setResult(null)
    set(p.provider === 'anthropic' ? { provider: 'anthropic', baseUrl: '', model: '' } : { provider: 'openai', baseUrl: p.baseUrl, model: p.model, priceInput: String(p.priceInput), priceOutput: String(p.priceOutput) })
  }

  const prices = { priceInput: Number(form.priceInput), priceOutput: Number(form.priceOutput) }
  const invalid = openai && (!/^https?:\/\/\S+$/.test(form.baseUrl.trim()) || !form.model.trim() || Number.isNaN(prices.priceInput) || Number.isNaN(prices.priceOutput))

  const save = () =>
    update.mutate(
      { provider: form.provider, baseUrl: openai ? form.baseUrl.trim() : '', model: form.model.trim(), ...(openai ? prices : {}), ...(form.apiKey.trim() ? { apiKey: form.apiKey.trim() } : {}) },
      {
        onSuccess: () => {
          set({ apiKey: '' })
          setResult(null)
          toast.success('AI provider saved')
        },
        onError: (e) => toast.error("Couldn't save that", { body: e.message }),
      },
    )

  const runTest = () => test.mutate(undefined, { onSuccess: setResult, onError: (e) => setResult({ ok: false, model: '', latencyMs: 0, error: e.message }) })

  return (
    <Panel
      title="Provider"
      sub="Which AI answers. Keys are stored encrypted and never shown again."
      aside={
        <Badge tone={provider.ready ? 'success' : 'warning'} dot>
          {provider.ready ? 'Ready' : 'Not set up'}
        </Badge>
      }
    >
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Provider">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            role="radio"
            aria-checked={preset === p.label}
            onClick={() => choose(p.label)}
            className={cn(
              'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
              preset === p.label ? 'bg-primary-soft text-primary-soft-fg' : 'bg-surface-2 text-fg-muted hover:bg-surface-3 hover:text-fg',
            )}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {openai && (
          <Field label="Link" hint="The API's base URL, ending before /chat/completions.">
            <Input value={form.baseUrl} placeholder="https://api.example.com/v1" onChange={(e) => set({ baseUrl: e.target.value })} />
          </Field>
        )}
        <Field label="Model" hint={openai ? 'Exactly as the provider names it.' : 'Leave empty for claude-opus-5-5.'}>
          <Input value={form.model} placeholder={openai ? 'llama-3.3-70b-versatile' : 'claude-opus-5-5'} onChange={(e) => set({ model: e.target.value })} />
        </Field>
        <Field label="API key" hint={`${KEY_SOURCE[form.provider === provider.name ? provider.keySource : '']}${form.provider === provider.name && provider.keyHint ? ` · ${provider.keyHint}` : ''}. Leave empty to keep it.`}>
          <Input type="password" autoComplete="new-password" data-1p-ignore value={form.apiKey} placeholder={openai ? 'Not needed for a local Ollama' : 'sk-ant-…'} onChange={(e) => set({ apiKey: e.target.value })} />
        </Field>
        {openai && (
          <>
            <Field label="Input price" hint="US dollars per million tokens, for caps.">
              <Input inputMode="decimal" leading={<span className="text-sm text-fg-muted">$</span>} value={form.priceInput} onChange={(e) => set({ priceInput: e.target.value })} />
            </Field>
            <Field label="Output price" hint="US dollars per million tokens.">
              <Input inputMode="decimal" leading={<span className="text-sm text-fg-muted">$</span>} value={form.priceOutput} onChange={(e) => set({ priceOutput: e.target.value })} />
            </Field>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button loading={update.isPending} disabled={invalid} onClick={save}>
          Save
        </Button>
        <Button variant="secondary" leading={<Lightning />} loading={test.isPending} disabled={!provider.ready} onClick={runTest}>
          Test connection
        </Button>
        {result && (
          <p className={cn('flex items-center gap-1.5 text-sm', result.ok ? 'text-success-fg' : 'text-danger-fg')} role="status">
            {result.ok ? <CheckCircle className="size-4" /> : <WarningCircle className="size-4" />}
            {result.ok ? `${result.model} answered in ${(result.latencyMs / 1000).toFixed(1)}s` : (result.error ?? 'No answer')}
          </p>
        )}
      </div>
      {openai && <p className="text-sm text-fg-muted">These models read CVs as plain text, so complex layouts may lose detail.</p>}
    </Panel>
  )
}
