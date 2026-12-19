import { CheckCircle, Lightning, WarningCircle } from '@phosphor-icons/react'
import { useState } from 'react'
import { Badge, Button, Combobox, Field, Input } from '@/shared/ui'
import { cn } from '@/shared/lib/cn'
import { useDebouncedValue } from '@/shared/hooks/use-debounced-value'
import { useAIModels, useTestAI, useUpdateAI } from '../api/queries'
import type { AIProvider, AIProviderName, AITestResult } from '../api/types'
import { Panel } from './kit'

/** Ready-made links, each with its recommended model; any OpenAI-compatible URL works. Prices are a starting point to check against the provider's page. */
const PRESETS: { label: string; provider: AIProviderName; baseUrl: string; model: string; priceInput: number; priceOutput: number; keyUrl?: string }[] = [
  { label: 'Anthropic', provider: 'anthropic', baseUrl: '', model: '', priceInput: 0, priceOutput: 0, keyUrl: 'https://console.anthropic.com/settings/keys' },
  { label: 'Groq', provider: 'openai', baseUrl: 'https://api.groq.com/openai/v1', model: 'openai/gpt-oss-120b', priceInput: 0.33, priceOutput: 0.71, keyUrl: 'https://console.groq.com/keys' },
  { label: 'OpenRouter', provider: 'openai', baseUrl: 'https://openrouter.ai/api/v1', model: 'openai/gpt-oss-120b', priceInput: 0.04, priceOutput: 0.17, keyUrl: 'https://openrouter.ai/keys' },
  { label: 'Together', provider: 'openai', baseUrl: 'https://api.together.xyz/v1', model: 'openai/gpt-oss-120b', priceInput: 0.15, priceOutput: 0.6, keyUrl: 'https://api.together.ai/settings/api-keys' },
  { label: 'Ollama', provider: 'openai', baseUrl: 'http://localhost:11434/v1', model: 'llama3.1', priceInput: 0, priceOutput: 0 },
  { label: 'Custom link', provider: 'openai', baseUrl: '', model: '', priceInput: 0, priceOutput: 0 },
]

const KEY_SOURCE = { app: 'Saved', env: 'From the server .env', '': 'Not set yet' } as const
const DEFAULT_CLAUDE = 'claude-opus-5-5'
const LINK_RE = /^https?:\/\/\S+$/

/** Links whose API can search the web. Keep in step with CanSearch in the API. */
const SEARCHES_WEB = /^https?:\/\/(api\.groq\.com|openrouter\.ai)(\/|$)/i

/** Speech, embedding and moderation models, which can't read CVs or write letters. */
const NOT_CHAT = /whisper|orpheus|tts|embed|guard|rerank|moderation/i

/** Says what to do about the provider errors admins meet most; anything else is shown as it came. */
const explain = (error = 'No answer') => {
  if (/credit balance|insufficient.*(quota|credit|balance)/i.test(error)) return 'The key works, but its account has no API credit.'
  if (/\b401\b|invalid.*api.?key/i.test(error)) return 'That key was rejected. Check it and paste it again.'
  if (/connection refused/i.test(error)) return "Nothing is answering at that link. If it's Ollama, start it first."
  return error
}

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
  // Whether the admin chose the model themselves; until then we pick a good one.
  const [picked, setPicked] = useState(false)
  const [result, setResult] = useState<AITestResult | null>(null)
  const openai = form.provider === 'openai'
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }))

  const choose = (label: string) => {
    const p = PRESETS.find((x) => x.label === label)
    if (!p) return
    setPreset(label)
    setPicked(false)
    setResult(null)
    set(p.provider === 'anthropic' ? { provider: 'anthropic', baseUrl: '', model: '', apiKey: '' } : { provider: 'openai', baseUrl: p.baseUrl, model: p.model, priceInput: String(p.priceInput), priceOutput: String(p.priceOutput), apiKey: '' })
  }

  // The model list follows the link and key as they're typed.
  const link = useDebouncedValue(form.baseUrl.trim(), 500)
  const key = useDebouncedValue(form.apiKey.trim(), 500)
  const savedKey = form.provider === provider.name && provider.keySource !== ''
  const custom = preset === 'Custom link'
  const keyless = preset === 'Ollama'
  const chosen = PRESETS.find((p) => p.label === preset)
  const keyUrl = chosen?.keyUrl
  // The app holds one key for all OpenAI-compatible links, so a saved key only counts for the saved link.
  const hasKey = savedKey && (!openai || form.baseUrl.trim() === provider.baseUrl)
  const canList = keyUrl ? hasKey || Boolean(key) : LINK_RE.test(link)
  const models = useAIModels({ provider: form.provider, baseUrl: openai ? link : '', apiKey: key, enabled: canList })
  const recommended = openai && !custom ? chosen?.model : undefined
  const options = (models.data?.models ?? []).filter((m) => !NOT_CHAT.test(m.id)).map((m) => ({ value: m.id, label: m.name, hint: m.id === recommended ? 'Recommended' : undefined }))
  // Providers retire models. When the current one isn't offered, use the
  // recommended one, or whatever Ollama has installed.
  const offered = (id?: string) => options.some((o) => o.value === id)
  const replacement = offered(recommended) ? recommended : keyless ? options[0]?.value : undefined
  const model = (openai && !picked && options.length > 0 && !offered(form.model) && replacement) || form.model.trim()
  const listError = models.data?.error ?? (models.error ? models.error.message : '')
  const modelFooter = models.isFetching
    ? null
    : listError
      ? `Couldn't list models. You can still type a name.`
      : models.data
        ? `${options.length} ${options.length === 1 ? 'model' : 'models'} on this link`
        : custom
          ? 'Add the link to see its models.'
          : 'Add the key to see the models.'

  const prices = chosen && model === recommended ? { priceInput: chosen.priceInput, priceOutput: chosen.priceOutput } : { priceInput: Number(form.priceInput), priceOutput: Number(form.priceOutput) }
  const invalid = openai && (!LINK_RE.test(form.baseUrl.trim()) || !model || Number.isNaN(prices.priceInput) || Number.isNaN(prices.priceOutput))

  const payload = () => ({ provider: form.provider, baseUrl: openai ? form.baseUrl.trim() : '', model, ...(openai ? prices : {}), ...(form.apiKey.trim() ? { apiKey: form.apiKey.trim() } : {}) })
  // One button: it saves any changes, then checks the setup answers.
  const dirty =
    form.provider !== provider.name ||
    (openai && form.baseUrl.trim() !== provider.baseUrl) ||
    model !== provider.model ||
    form.apiKey.trim() !== '' ||
    (openai && (prices.priceInput !== provider.priceInput || prices.priceOutput !== provider.priceOutput))

  const [testing, setTesting] = useState(false)
  const runTest = async () => {
    setResult(null)
    setTesting(true)
    try {
      if (dirty) {
        await update.mutateAsync(payload())
        set({ apiKey: '', model, priceInput: String(prices.priceInput), priceOutput: String(prices.priceOutput) })
      }
      setResult(await test.mutateAsync())
    } catch (e) {
      setResult({ ok: false, model: '', latencyMs: 0, error: e instanceof Error ? e.message : String(e) })
    } finally {
      setTesting(false)
    }
  }
  const needsKey = Boolean(keyUrl) && !hasKey && !form.apiKey.trim()
  const keyNote = hasKey ? (
    `${KEY_SOURCE[provider.keySource]}${provider.keyHint ? ` · ${provider.keyHint}` : ''}. Leave empty to keep it.`
  ) : keyUrl ? (
    <a href={keyUrl} target="_blank" rel="noreferrer" className="font-medium text-primary hover:underline">
      Get your {preset} key
    </a>
  ) : (
    'Only if your link needs one.'
  )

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
          {custom && <Input aria-label="Link URL" value={form.baseUrl} placeholder="https://api.example.com/v1" onChange={(e) => set({ baseUrl: e.target.value })} />}
        </div>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        {!keyless && <Field label="API key" hint={keyNote}>
          <Input type="password" autoComplete="new-password" data-1p-ignore value={form.apiKey} placeholder={hasKey ? '••••••••' : keyUrl ? 'Paste your key' : 'Optional'} onChange={(e) => set({ apiKey: e.target.value })} />
        </Field>}
        <Field label="Model" hint={modelFooter ?? 'Loading models…'}>
          <Combobox
            aria-label="Model"
            value={model}
            onChange={(id) => {
              setPicked(true)
              set({ model: id })
            }}
            options={openai ? options : [{ value: '', label: `Default (${DEFAULT_CLAUDE})` }, ...options.filter((o) => o.value !== '')]}
            placeholder={openai ? 'Choose a model' : `Default (${DEFAULT_CLAUDE})`}
            loading={models.isFetching}
            empty={listError ? 'No list from this link. Type a model name.' : 'No models match'}
            allowCustom
          />
        </Field>
        {custom && (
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
        <Button variant={dirty ? 'primary' : 'secondary'} leading={dirty ? undefined : <Lightning />} loading={testing} disabled={dirty ? invalid || needsKey : !provider.ready} onClick={runTest}>
          {dirty ? 'Save' : 'Test again'}
        </Button>
        {result && (
          <p className={cn('flex items-center gap-1.5 text-sm', result.ok ? 'text-success-fg' : 'text-danger-fg')} role="status">
            {result.ok ? <CheckCircle className="size-4" /> : <WarningCircle className="size-4" />}
            {result.ok ? `${result.model} answered in ${(result.latencyMs / 1000).toFixed(1)}s` : explain(result.error)}
          </p>
        )}
      </div>
      {openai && <p className="text-sm text-fg-muted">These models read CVs as plain text, so complex layouts may lose detail. {SEARCHES_WEB.test(form.baseUrl.trim()) ? 'Web job search works on this link.' : 'This link can’t search the web for jobs; Anthropic, Groq and OpenRouter can.'}</p>}
    </Panel>
  )
}
