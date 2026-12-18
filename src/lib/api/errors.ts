/** Error shape the Go API returns: { error: { code, message, fields? } } */
export type ApiErrorBody = {
  error?: { code?: string; message?: string; fields?: Record<string, string> }
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fields: Record<string, string>

  constructor(status: number, body: ApiErrorBody | undefined, fallback: string) {
    super(body?.error?.message ?? fallback)
    this.name = 'ApiError'
    this.status = status
    this.code = body?.error?.code ?? (status === 0 ? 'network_error' : `http_${status}`)
    this.fields = body?.error?.fields ?? {}
  }

  get isUnauthorized() {
    return this.status === 401
  }
  get isNetwork() {
    return this.status === 0
  }
  get isRetryable() {
    return this.status === 0 || this.status === 408 || this.status === 429 || this.status >= 500
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError
