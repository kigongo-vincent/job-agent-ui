// Opens Google's own file picker on the user's Drive. The browser asks Google
// for a short-lived token that can only reach files the user picks; the API
// never hands its stored Google token to the page.

export type PickerConfig = { clientId: string; apiKey: string; appId: string; loginHint: string }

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

const MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/png',
  'image/jpeg',
  'application/vnd.google-apps.document',
].join(',')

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

function accessToken(google: GoogleGlobal, config: PickerConfig) {
  const saved = savedToken(config.loginHint)
  if (saved) return Promise.resolve(saved)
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
          sessionStorage.setItem(TOKEN_KEY, JSON.stringify({ value: r.access_token, expires: Date.now() + 50 * 60_000, hint: config.loginHint } satisfies Saved))
          resolve(r.access_token)
        },
        error_callback: (e) => reject(new Error(e.type === 'popup_closed' ? 'cancelled' : 'Google didn’t open. Allow pop-ups for this site and try again.')),
      })
      .requestAccessToken({ prompt: '' })
  })
}

/** Resolves with the IDs of the files picked, or an empty list when cancelled. */
export async function pickFromDrive(config: PickerConfig, title: string): Promise<string[]> {
  await Promise.all([script('https://accounts.google.com/gsi/client'), script('https://apis.google.com/js/api.js')])
  await new Promise<void>((resolve) => window.gapi!.load('picker', resolve))
  const google = window.google!
  const oauth = await accessToken(google, config)

  return new Promise<string[]>((resolve) => {
    const view = new google.picker.DocsView()
    view.setMimeTypes(MIME_TYPES)
    view.setIncludeFolders(true)
    new google.picker.PickerBuilder()
      .addView(view)
      .enableFeature(google.picker.Feature.MULTISELECT_ENABLED)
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
