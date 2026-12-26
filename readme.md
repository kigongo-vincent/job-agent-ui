# Njia: UI

React 19 + TypeScript PWA. Vite, Tailwind v4, TanStack Router + Query, Radix primitives, Motion, Phosphor icons (filled).

```bash
pnpm install
pnpm dev        # http://localhost:5173, proxies /api to the Go API on :8080
pnpm build      # typecheck + production build + service worker
pnpm lint       # includes the design-system guardrails
```

## Environment

All config goes through `src/config/env.ts`, which validates it at boot (zod). See `.env.example`.

| Var | Purpose |
|---|---|
| `VITE_API_URL` | Go/Fiber API origin. Requests go to `${VITE_API_URL}/api/v1/...` with cookies. |
| `VITE_AUTH_GOOGLE_PATH` | API path that starts Google OAuth. |
| `VITE_APP_NAME` | Product name (used in UI and PWA manifest). |

## Browser extension

`extension/` fills in employers' forms opened from Njia, in the user's own browser. It presses send only while the user plays their applications (Applications → Play).
To try it: `chrome://extensions` → turn on Developer mode → Load unpacked → pick `extension/`.
`extension/page.js` is a copy of the API's `support/formfill/page.js`; change it there first.
After changing it, run `pnpm extension bump`. The version in its manifest is the only one: the build packs that version as the download, and Njia tells people whose copy is older. Chrome Web Store releases are in `docs/extension-store.md`.

## Structure (feature-based)

```
src/
  app/            providers, router (code-based), query client + IndexedDB persistence, PWA
  config/env.ts   validated env
  lib/api/        the ONLY fetch wrapper (http.ts) + ApiError
  shared/ui/      design-system components (token-only)
  shared/lib/     cn, motion tokens, semantic tones
  styles/         tokens.css (the only place raw colours live) + Tailwind theme
  features/<name>/
    api/          types, query-key factory, queryOptions/hooks, mutations
    components/   feature-private UI
    pages/        route components
    index.ts      public data API (types, queries)
    pages.ts      public route components (lazy-loaded by the router)
```

Rules (enforced by ESLint):
- Features import each other only via `@/features/<name>` or `@/features/<name>/pages`.
- No raw colours (`#333`, `rgb()`, `text-[#…]`), no `shadow-*`, no `border*` utilities. Use tokens and surface steps.

## Data layer (React Query)

- Each feature owns a key factory (`authKeys`, `onboardingKeys`, `homeKeys`) and exposes `queryOptions`. Components never call `http` directly.
- Route loaders prefetch with the same `queryOptions`, and guards use `ensureQueryData(sessionQuery())`.
- Mutations write server responses straight into the cache (`setQueryData`) and invalidate only their own feature keys.
- Offline: queries with `meta: { persist: true }` are persisted to IndexedDB and restored before the router runs. `networkMode: 'offlineFirst'`.
- A 401 from any request clears the session and redirects to sign-in (`registerAuthInterceptors`).

## Design system

- **Neutrals carry the UI** (cool-tinted, no pure black or white). **One primary** (indigo), used for the main action, selection and focus only.
- **Semantic tones** (`success`, `warning`, `danger`, `info`) only where colour means something.
- Radii max 14px; no shadows, borders or gradients; filled icons.
- Photos are self-hosted in `public/images` with credits (Pexels: Julio Lopez; Unsplash: Dhony Koswara).

## API contract used so far (`/api/v1`)

| Method | Path | Returns |
|---|---|---|
| GET | `/auth/session` | `Session` or 401 |
| POST | `/auth/logout` | 204 |
| GET | `{VITE_AUTH_GOOGLE_PATH}?redirect_uri=` | redirect to Google, then back to `/auth/callback` |
| GET | `/onboarding` | `OnboardingState` |
| PATCH | `/onboarding` `{ step }` | `OnboardingState` |
| POST | `/onboarding/cv` (multipart `file`) | `OnboardingState` with parsed `profile` |
| POST | `/onboarding/manual-profile` | `OnboardingState` |
| PUT | `/onboarding/profile` · `/market` · `/search-profile` · `/autonomy` | `OnboardingState` |
| POST | `/onboarding/complete` | `Session` |
| GET | `/markets` · `/markets/detect?tz=&locale=` | `Country[]` · `MarketDetection` |
| GET | `/roles/suggest?q=` | `{ titles, skills }` |
| POST | `/integrations/google/authorize` `{ scopes, returnTo }` | `{ redirectUrl, grants, state }` |
| GET | `/home/summary` | `HomeSummary` |

Errors use `{ "error": { "code", "message", "fields?" } }`. Mutations send an `Idempotency-Key` header. Types live in each feature's `api/types.ts`.
