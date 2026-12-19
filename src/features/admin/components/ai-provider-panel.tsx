import { CheckCircle, Lightning, WarningCircle } from '@phosphor-icons/react'
import { useState } from 'react'
import { Badge, Button, Combobox, Field, Input } from '@/shared/ui'
import { cn } from '@/shared/lib/cn'
import { toast } from '@/shared/lib/toast'
import { useDebouncedValue } from '@/shared/hooks/use-debounced-value'
import { useAIModels, useTestAI, useUpdateAI } from '../api/queries'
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

const KEY_SOURCE = { app: 'Saved', env: 'From the server .env', '': 'Not set yet' } as const
const DEFAULT_CLAUDE = 'claude-opus-5-5'
const LINK_RE = /^https?:\/\/\S+$/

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
    set(p.provider === 'anthropic' ? { provider: 'anthropic', baseUrl: '', model: '', apiKey: '' } : { provider: 'openai', baseUrl: p.baseUrl, model: p.model, priceInput: String(p.priceInput), priceOutput: String(p.priceOutput), apiKey: '' })
  }

  // The model list follows the link and key as they're typed.
  const link = useDebouncedValue(form.baseUrl.trim(), 500)
  const key = useDebouncedValue(form.apiKey.trim(), 500)
  const savedKey = form.provider === provider.name && provider.keySource !== ''
  const models = useAIModels({ provider: form.provider, baseUrl: openai ? link : '', apiKey: key, enabled: openai ? LINK_RE.test(link) : Boolean(key) || savedKey })
  const options = (models.data?.models ?? []).map((m) => ({ value: m.id, label: m.name }))
  const listError = models.data?.error ?? (models.error ? models.error.message : '')
  const modelFooter = models.isFetching
    ? null
    : listError
      ? `Couldn't list models: ${listError}. You can still type a name.`
      : models.data
        ? `${options.length} ${options.length === 1 ? 'model' : 'models'} on this link`
        : openai
          ? 'Add the link to see its models.'
          : 'Add the key to see the models.'

  const prices = { priceInput: Number(form.priceInput), priceOutput: Number(form.priceOutput) }
  const invalid = openai && (!LINK_RE.test(form.baseUrl.trim()) || !form.model.trim() || Number.isNaN(prices.priceInput) || Number.isNaN(prices.priceOutput))

  const payload = () => ({ provider: form.provider, baseUrl: openai ? form.baseUrl.trim() : '', model: form.model.trim(), ...(openai ? prices : {}), ...(form.apiKey.trim() ? { apiKey: form.apiKey.trim() } : {}) })
  // Test checks the saved setup, so unsaved changes are saved first.
  const dirty =
    form.provider !== provider.name ||
    (openai && form.baseUrl.trim() !== provider.baseUrl) ||
    form.model.trim() !== provider.model ||
    form.apiKey.trim() !== '' ||
    (openai && (prices.priceInput !== provider.priceInput || prices.priceOutput !== provider.priceOutput))

  const save = () =>
    update.mutate(payload(), {
      onSuccess: () => {
        set({ apiKey: '' })
        setResult(null)
        toast.success('AI setup saved')
      },
      onError: (e) => toast.error("Couldn't save that", { body: e.message }),
    })

  const [testing, setTesting] = useState(false)
  const runTest = async () => {
    setResult(null)
    setTesting(true)
    try {
      if (dirty) {
        await update.mutateAsync(payload())
        set({ apiKey: '' })
      }
      setResult(await test.mutateAsync())
    } catch (e) {
      setResult({ ok: false, model: '', latencyMs: 0, error: e instanceof Error ? e.message : String(e) })
    } finally {
      setTesting(false)
    }
  }
  const keyNote = savedKey ? `${KEY_SOURCE[provider.keySource]}${provider.keyHint ? ` · ${provider.keyHint}` : ''}. Leave empty to keep it.` : openai ? 'Not needed for a local Ollama.' : 'From console.anthropic.com → API keys.'

  return (
    <Panel
      title="Model setup"
      sub="Where AI requests go: the link, its key and the model. The key is stored encrypted and never shown again."
      aside={
        <Badge tone={provider.ready ? 'success' : 'warning'} dot>
          {provider.ready ? 'Ready' : 'Not set up'}
        </Badge>
      }
    >
      <Field label="Link">
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Link">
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
          {openai && <Input aria-label="Link URL" value={form.baseUrl} placeholder="https://api.example.com/v1" onChange={(e) => set({ baseUrl: e.target.value })} />}
        </div>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="API key" hint={keyNote}>
          <Input type="password" autoComplete="new-password" data-1p-ignore value={form.apiKey} placeholder={savedKey ? '••••••••' : openai ? 'Optional' : 'sk-ant-…'} onChange={(e) => set({ apiKey: e.target.value })} />
        </Field>
        <Field label="Model" hint={modelFooter ?? 'Loading models…'}>
          <Combobox
            aria-label="Model"
            value={form.model}
            onChange={(model) => set({ model })}
            options={openai ? options : [{ value: '', label: `Default (${DEFAULT_CLAUDE})` }, ...options.filter((o) => o.value !== '')]}
            placeholder={openai ? 'Choose a model' : `Default (${DEFAULT_CLAUDE})`}
            loading={models.isFetching}
            empty={listError ? 'No list from this link. Type a model name.' : 'No models match'}
            allowCustom
          />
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
        <Button variant="secondary" leading={<Lightning />} loading={testing} disabled={dirty ? invalid : !provider.ready} onClick={runTest}>
          {dirty ? 'Save and test' : 'Test connection'}
        </Button>
        {result && (
          <p className={cn('flex items-center gap-1.5 text-sm', result.ok ? 'text-success-fg' : 'text-danger-fg')} role="status">
            {result.ok ? <CheckCircle className="size-4" /> : <WarningCircle className="size-4" />}
            {result.ok ? `${result.model} answered in ${(result.latencyMs / 1000).toFixed(1)}s` : (result.error ?? 'No answer')}
          </p>
        )}
      </div>
      {openai && <p className="text-sm text-fg-muted">These models read CVs as plain text, so complex layouts may lose detail. Web job search needs Anthropic.</p>}
    </Panel>
  )
}
