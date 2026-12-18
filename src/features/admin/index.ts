// Public API of the admin feature (data layer + shell). Route components live in ./pages.ts (lazy-loaded).
export { AdminShell } from './components/admin-shell'
export { overviewQuery, systemQuery, adminKeys } from './api/queries'
