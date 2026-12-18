import { z } from 'zod'

const bool = z
  .enum(['true', 'false'])
  .default('false')
  .transform((v) => v === 'true')

const schema = z.object({
  VITE_APP_NAME: z.string().min(1).default('Njia'),
  /** Empty = same origin as the app (dev proxies /api to the Go API). */
  VITE_API_URL: z
    .union([z.url(), z.literal('')])
    .default('')
    .transform((u) => u.replace(/\/+$/, '')),
  VITE_API_MOCK: bool,
  VITE_MOCK_LATENCY_MS: z.coerce.number().int().min(0).default(0),
  VITE_AUTH_GOOGLE_PATH: z.string().startsWith('/').default('/api/v1/auth/google/start'),
})

const parsed = schema.safeParse(import.meta.env)

if (!parsed.success) {
  // Fail loudly at boot: a misconfigured build should never half-work.
  console.error('Invalid environment configuration', z.treeifyError(parsed.error))
  throw new Error('Invalid environment configuration: see console and .env.example')
}

/** Typed, validated runtime configuration. Import this, never import.meta.env directly. */
export const env = {
  appName: parsed.data.VITE_APP_NAME,
  apiUrl: parsed.data.VITE_API_URL,
  apiBase: `${parsed.data.VITE_API_URL}/api/v1`,
  mockApi: parsed.data.VITE_API_MOCK,
  mockLatencyMs: parsed.data.VITE_MOCK_LATENCY_MS,
  googleAuthUrl: `${parsed.data.VITE_API_URL}${parsed.data.VITE_AUTH_GOOGLE_PATH}`,
  isDev: import.meta.env.DEV,
} as const
