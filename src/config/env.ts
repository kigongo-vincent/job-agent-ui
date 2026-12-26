import { z } from 'zod'

const schema = z.object({
  VITE_APP_NAME: z.string().min(1).default('Njia'),
  /** Empty = same origin as the app (dev proxies /api to the Go API). */
  VITE_API_URL: z
    .union([z.url(), z.literal('')])
    .default('')
    .transform((u) => u.replace(/\/+$/, '')),
  VITE_AUTH_GOOGLE_PATH: z.string().startsWith('/').default('/api/v1/auth/google/start'),
  /** The extension's Chrome Web Store page. Empty until it's listed. */
  VITE_EXTENSION_STORE_URL: z.union([z.url(), z.literal('')]).default(''),
  /** Where "Email support" writes to. Empty hides it. */
  VITE_SUPPORT_EMAIL: z.union([z.email(), z.literal('')]).default(''),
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
  googleAuthUrl: `${parsed.data.VITE_API_URL}${parsed.data.VITE_AUTH_GOOGLE_PATH}`,
  supportEmail: parsed.data.VITE_SUPPORT_EMAIL,
  extensionStoreUrl: parsed.data.VITE_EXTENSION_STORE_URL,
  isDev: import.meta.env.DEV,
} as const
