import { env } from '@/config/env'
import { ApiError, type ApiErrorBody } from './errors'

type Query = Record<string, string | number | boolean | undefined | null>

export type RequestOptions = {
  query?: Query
  body?: unknown
  signal?: AbortSignal
  headers?: Record<string, string>
  /** Default 20s. React Query's signal still cancels earlier. */
  timeoutMs?: number
  /** Don't trigger the global 401 handler (e.g. the session probe itself). */
  ignoreUnauthorized?: boolean
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

let onUnauthorized: (() => void) | undefined
/** The auth feature registers what a 401 means (clear session, go to sign-in). */
export const setUnauthorizedHandler = (fn: () => void) => {
  onUnauthorized = fn
}

const buildUrl = (path: string, query?: Query) => {
  const url = new URL(`${env.apiBase}${path}`, window.location.origin)
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v))
  }
  return url.toString()
}

async function request<T>(method: Method, path: string, opts: RequestOptions = {}): Promise<T> {
  const timeout = AbortSignal.timeout(opts.timeoutMs ?? 20_000)
  const signal = opts.signal ? AbortSignal.any([opts.signal, timeout]) : timeout
  const isForm = opts.body instanceof FormData

  let res: Response
  try {
    res = await fetch(buildUrl(path, opts.query), {
      method,
      signal,
      credentials: 'include', // session cookie set by the Go API
      headers: {
        Accept: 'application/json',
        ...(opts.body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : {}),
        ...(method !== 'GET' ? { 'Idempotency-Key': crypto.randomUUID(), ...csrfHeader() } : {}),
        ...opts.headers,
      },
      body: opts.body === undefined ? undefined : isForm ? (opts.body as FormData) : JSON.stringify(opts.body),
    })
  } catch (e) {
    if (opts.signal?.aborted) throw e // let React Query treat it as a cancel
    throw new ApiError(0, undefined, 'You appear to be offline. We will retry when you are back.')
  }

  if (res.status === 204) return undefined as T

  const data = (await res.json().catch(() => undefined)) as unknown
  if (!res.ok) {
    if (res.status === 401 && !opts.ignoreUnauthorized) onUnauthorized?.()
    throw new ApiError(res.status, data as ApiErrorBody, res.statusText || 'Request failed')
  }
  return data as T
}

/**
 * The API's CSRF check reads X-XSRF-TOKEN, which it compares with the XSRF-TOKEN
 * cookie it set. Browsers that send Sec-Fetch-Site pass without it; this covers the rest.
 */
function csrfHeader(): Record<string, string> {
  const cookie = document.cookie.split('; ').find((c) => c.startsWith('XSRF-TOKEN='))
  return cookie ? { 'X-XSRF-TOKEN': decodeURIComponent(cookie.slice('XSRF-TOKEN='.length)) } : {}
}

/** The single HTTP entry point. Feature api modules wrap it; components never call it. */
export const http = {
  get: <T>(path: string, o?: Omit<RequestOptions, 'body'>) => request<T>('GET', path, o),
  post: <T>(path: string, body?: unknown, o?: RequestOptions) => request<T>('POST', path, { ...o, body }),
  put: <T>(path: string, body?: unknown, o?: RequestOptions) => request<T>('PUT', path, { ...o, body }),
  patch: <T>(path: string, body?: unknown, o?: RequestOptions) => request<T>('PATCH', path, { ...o, body }),
  delete: <T>(path: string, o?: RequestOptions) => request<T>('DELETE', path, o),
}
