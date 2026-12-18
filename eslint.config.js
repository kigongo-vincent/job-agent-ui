import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import globals from 'globals'
import tseslint from 'typescript-eslint'

/**
 * Design-system guardrails, checked on every string literal and template string:
 *  - no raw colours (hex, rgb, hsl, oklch) and no arbitrary colour utilities like text-[#333]
 *  - no shadow utilities
 *  - no border utilities (use tonal surfaces; a divider is `h-px bg-surface-3`)
 */
const guards = [
  {
    re: String.raw`(#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(|oklch\(|-\[(#|rgb|hsl|oklch|color:))`,
    message: 'Raw colour: use a semantic token from src/styles/tokens.css.',
  },
  {
    re: String.raw`(^|\s)([a-z0-9-]+:)*(drop-|inset-)?shadow(-|\s|$)`,
    message: 'No shadows in this design system: separate with surface tones.',
  },
  {
    re: String.raw`(^|\s)([a-z0-9-]+:)*border(-[xytblrse])?(-[0-9]+)?(\s|$)`,
    message: 'No borders: use surface tones or spacing (divider: h-px bg-surface-3).',
  },
]

const styleSelectors = guards.flatMap(({ re, message }) => [
  { selector: `Literal[value=/${re}/]`, message },
  { selector: `TemplateElement[value.raw=/${re}/]`, message },
])

export default tseslint.config(
  { ignores: ['dist', 'dev-dist', 'public', 'node_modules'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      'no-restricted-syntax': ['error', ...styleSelectors],
      // Features talk to each other only through their public index.ts.
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/features/*/*', '!@/features/*/pages'],
              message: "Import from the feature's public API ('@/features/<name>' or '@/features/<name>/pages'), not its internals.",
            },
          ],
        },
      ],
    },
  },
  {
    // Mock data is fixtures, not styling. Brand marks (Google) must keep their official colours.
    files: ['src/mocks/**', 'src/shared/ui/brand/google-logo.tsx', 'src/shared/ui/brand/google-app-logos.tsx'],
    rules: { 'no-restricted-syntax': 'off' },
  },
)
