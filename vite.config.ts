import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => {
  // A project site on GitHub Pages lives under /<repo>/, while Vercel and a
  // local build are served from the root. The Pages workflow sets
  // SITE_BASE=/study-quest/; everywhere else the app stays at '/'.
  // `src/lib/router.tsx` reads the result back from `import.meta.env.BASE_URL`.
  const { SITE_BASE } = loadEnv(mode, '.', 'SITE_')
  const base = SITE_BASE ? `${SITE_BASE.replace(/\/+$/, '')}/` : '/'

  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      cloudflare(),
      // The app is phone-first and used daily: it installs to the home screen
      // and keeps working offline. `autoUpdate` swaps the cache in the
      // background, so a deploy reaches installed copies without a prompt.
      VitePWA({
        registerType: 'autoUpdate',
        manifest: {
          name: 'Study Quest — objectifs, quêtes et personnage',
          short_name: 'Study Quest',
          description:
            'Transforme ce que tu veux devenir en quête : cinq domaines de vie, des cartes à écrire, une épreuve à passer et un personnage qui évolue.',
          lang: 'fr',
          dir: 'ltr',
          start_url: base,
          scope: base,
          display: 'standalone',
          orientation: 'portrait',
          theme_color: '#04332f',
          background_color: '#04332f',
          categories: ['education', 'productivity'],
          // Versioned names: an installed app only takes a new home-screen icon
          // when the manifest's icon URLs change. `ICON_VERSION` in
          // scripts/generate-icons.mjs names the files; keep the two in sync.
          icons: [
            { src: 'pwa-192-v2.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: 'pwa-512-v2.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: 'pwa-maskable-512-v2.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // Pulls the Web Push handlers into the generated service worker, so a
          // reminder can arrive with the app closed (public/push-sw.js).
          importScripts: ['push-sw.js'],
          globPatterns: ['**/*.{js,css,html,png,woff2}'],
          navigateFallback: `${base}index.html`,
          cleanupOutdatedCaches: true,
          // The pixel fonts come from Google; caching them keeps the look
          // offline. Everything else is already precached from the build.
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: { cacheName: 'google-fonts-stylesheets' },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-files',
                cacheableResponse: { statuses: [0, 200] },
                expiration: { maxEntries: 24, maxAgeSeconds: 60 * 60 * 24 * 365 },
              },
            },
          ],
        },
        devOptions: { enabled: false },
      }),
    ],
    server: { port: 5182, strictPort: false },
  }
})
