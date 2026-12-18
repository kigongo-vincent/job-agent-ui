export const profileKeys = {
  all: ['profile'] as const,
  details: () => [...profileKeys.all, 'details'] as const,
  documents: () => [...profileKeys.all, 'documents'] as const,
  preferences: () => [...profileKeys.all, 'preferences'] as const,
}
