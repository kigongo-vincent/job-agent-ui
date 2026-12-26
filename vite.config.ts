import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { packExtension } from './scripts/extension'

/** Serves extension/ as the download, packed from the same commit as the app. */
const extensionDownload = (): Plugin => ({
  name: 'njia-extension',
  configureServer(server) {
    server.middlewares.use('/njia-extension.zip', (_, res) => res.setHeader('content-type', 'application/zip').end(packExtension()))
  },
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'njia-extension.zip', source: packExtension() })
  },
})

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const appName = env.VITE_APP_NAME ?? 'Njia'

  return {
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    plugins: [
      react(),
      tailwindcss(),
      extensionDownload(),
      VitePWA({
        // Registered manually in src/app/pwa.ts, in production builds only.
        injectRegister: false,
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'apple-touch-icon.png', 'images/*.jpg'],
        manifest: {
          name: appName,
          short_name: appName,
          description: 'Njia finds jobs, applies for you, and keeps your search organized.',
          start_url: '/',
          display: 'standalone',
          theme_color: '#eff1f4',
          background_color: '#eff1f4',
          icons: [
            { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
            { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          navigateFallback: '/index.html',
          // Never precache dev-only code (MSW) into users' devices.
          // API data is cached by React Query (IndexedDB), not by the SW.
          navigateFallbackDenylist: [/^\/api\//, /\.zip$/, /^\/extension-privacy/],
        },
      }),
    ],
    build: {
      rolldownOptions: {
        output: {
          // Stable vendor chunks: they change rarely, so returning users re-download only app code.
          codeSplitting: {
            groups: [
              { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
              { name: 'tanstack', test: /node_modules[\\/]@tanstack[\\/]/ },
              { name: 'motion', test: /node_modules[\\/](motion|motion-dom|motion-utils|framer-motion)[\\/]/ },
              { name: 'radix', test: /node_modules[\\/]@radix-ui[\\/]/ },
              { name: 'forms', test: /node_modules[\\/](zod|react-hook-form|@hookform)[\\/]/ },
            ],
          },
        },
      },
    },
    server: {
      port: 5173,
      strictPort: true,
      // Same-origin API in development: the session cookie, CSRF check and Google's
      // callback all see localhost:5173, exactly as they would behind one domain in production.
      proxy: { '/api': { target: env.VITE_API_PROXY || 'http://localhost:8080' } },
    },
  }
})
