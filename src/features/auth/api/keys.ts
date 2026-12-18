/** Query-key factory: every auth cache entry lives under ['auth', ...]. */
export const authKeys = {
  all: ['auth'] as const,
  session: () => [...authKeys.all, 'session'] as const,
}
