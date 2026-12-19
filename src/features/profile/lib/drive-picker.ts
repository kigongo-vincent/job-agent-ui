// Opens Google's own file picker on the user's Drive with a short-lived token
// that can only reach files the user picks. The API issues it from the access
// already granted; only when it can't does the browser ask Google itself.
import { http } from '@/lib/api'

type PickerConfig = { clientId: string; apiKey: string; appId: string; loginHint: string }

type PickerToken = { value: string; expiresIn: number }
export type PickOptions = { title: string; multiple?: boolean; only?: 'cv' }
type TokenResponse = { access_token?: string; error?: string }
type PickerDoc = { id: string }
type PickerData = { action: string; docs?: PickerDoc[] }
type PickerBuilder = {
  addView(view: unknown): PickerBuilder
  setOAuthToken(token: string): PickerBuilder
  setDeveloperKey(key: string): PickerBuilder
  setAppId(id: string): PickerBuilder
  enableFeature(feature: unknown): PickerBuilder
  setTitle(title: string): PickerBuilder
  setCallback(cb: (data: PickerData) => void): PickerBuilder
  build(): { setVisible(v: boolean): void }
}
type GoogleGlobal = {
  accounts: { oauth2: { initTokenClient(o: { client_id: string; scope: string; login_hint?: string; callback: (r: TokenResponse) => void; error_callback?: (e: { type: string }) => void }): { requestAccessToken(o?: { prompt?: string }): void } } }
  picker: {
    PickerBuilder: new () => PickerBuilder
    DocsView: new () => { setMimeTypes(m: string): unknown; setIncludeFolders(v: boolean): unknown }
    Feature: { MULTISELECT_ENABLED: unknown }
    Action: { PICKED: string; CANCEL: string }
  }
}
declare global {
  interface Window {
    google?: GoogleGlobal
    gapi?: { load(lib: string, cb: () => void): void }
  }
}

const loaded = new Map<string, Promise<void>>()
function script(src: string) {
  let p = loaded.get(src)
  if (!p) {
    p = new Promise<void>((resolve, reject) => {
      const el = document.createElement('script')
      el.src = src
      el.async = true
      el.onload = () => resolve()
      el.onerror = () => (loaded.delete(src), reject(new Error('Couldn’t reach Google. Check your connection and try again.')))
      document.head.append(el)
    })
    loaded.set(src, p)
  }
  return p
}

const CV_TYPES = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.google-apps.document']
const ALL_TYPES = [...CV_TYPES, 'image/png', 'image/jpeg']

// Kept for the session (not just this page), so a reload doesn't send people
// back through Google. It only reaches files the user picks or Njia made.
const TOKEN_KEY = 'njia.drive-token'
type Saved = { value: string; expires: number; hint: string }

function savedToken(hint: string) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(TOKEN_KEY) ?? 'null') as Saved | null
    return saved && saved.hint === hint && saved.expires > Date.now() ? saved.value : null
  } catch {
    return null
  }
}

function keep(value: string, seconds: number, hint: string) {
  sessionStorage.setItem(TOKEN_KEY, JSON.stringify({ value, hint, expires: Date.now() + Math.max(seconds - 300, 0) * 1000 } satisfies Saved))
  return value
}

async function accessToken(google: GoogleGlobal, config: PickerConfig) {
  const saved = savedToken(config.loginHint)
  if (saved) return saved
  const issued = await http.post<PickerToken>('/integrations/google/picker/token').catch(() => null)
  if (issued?.value) return keep(issued.value, issued.expiresIn, config.loginHint)
  return new Promise<string>((resolve, reject) => {
    google.accounts.oauth2
      .initTokenClient({
        client_id: config.clientId,
        scope: 'https://www.googleapis.com/auth/drive.file',
        // Same account as the one signed in: Google skips its account chooser and,
        // since Drive was already allowed in Connections, its consent screen too.
        login_hint: config.loginHint,
        callback: (r) => {
          if (!r.access_token) return reject(new Error(r.error ?? 'Google didn’t allow Drive access.'))
          resolve(keep(r.access_token, 3600, config.loginHint))
        },
        error_callback: (e) => reject(new Error(e.type === 'popup_closed' ? 'cancelled' : 'Google didn’t open. Allow pop-ups for this site and try again.')),
      })
      .requestAccessToken({ prompt: '' })
  })
}

/** Resolves with the IDs of the files picked, or an empty list when cancelled. */
export async function pickFromDrive({ title, multiple = false, only }: PickOptions): Promise<string[]> {
  const config = await http.get<PickerConfig>('/integrations/google/picker')
  await Promise.all([script('https://accounts.google.com/gsi/client'), script('https://apis.google.com/js/api.js')])
  await new Promise<void>((resolve) => window.gapi!.load('picker', resolve))
  const google = window.google!
  const oauth = await accessToken(google, config)

  return new Promise<string[]>((resolve) => {
    const view = new google.picker.DocsView()
    view.setMimeTypes((only === 'cv' ? CV_TYPES : ALL_TYPES).join(','))
    view.setIncludeFolders(true)
    const builder = new google.picker.PickerBuilder().addView(view)
    if (multiple) builder.enableFeature(google.picker.Feature.MULTISELECT_ENABLED)
    builder
      .setOAuthToken(oauth)
      .setDeveloperKey(config.apiKey)
      .setAppId(config.appId)
      .setTitle(title)
      .setCallback((data) => {
        if (data.action === google.picker.Action.PICKED) resolve((data.docs ?? []).map((d) => d.id))
        else if (data.action === google.picker.Action.CANCEL) resolve([])
      })
      .build()
      .setVisible(true)
  })
}
