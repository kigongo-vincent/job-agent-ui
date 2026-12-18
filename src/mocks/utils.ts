import { delay, HttpResponse } from 'msw'
import { env } from '@/config/env'

export const api = (path: string) => `${env.apiBase}${path}`
export const latency = () => delay(env.mockLatencyMs)
export const unauthorized = () => HttpResponse.json({ error: { code: 'unauthorized', message: 'Please sign in.' } }, { status: 401 })
