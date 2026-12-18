// Public API of the settings feature (data layer). Route components live in ./pages.ts (lazy-loaded).
export type { Settings, NotificationPrefs } from './api/types'
export { settingsKeys, settingsQuery, useSettings, useSaveSettings } from './api/queries'
