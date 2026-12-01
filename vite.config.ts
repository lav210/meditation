import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Медитации',
        short_name: 'Медитации',
        description: 'Аудиопрактики: размещение внимания, дыхание кожей, стихии',
        lang: 'ru',
        display: 'standalone',
        start_url: './',
        scope: './',
        theme_color: '#0f0f14',
        background_color: '#0f0f14',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell and images are precached. Audio is not: it is ~160 MB and is
        // stored only when the user asks for it (see src/offline.ts).
        globPatterns: ['**/*.{js,css,html,webp,png,svg,woff2}'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.endsWith('.mp3'),
            handler: 'CacheFirst',
            options: {
              // Must match AUDIO_CACHE in src/offline.ts.
              cacheName: 'meditation-audio',
              // <audio> asks for byte ranges; this serves them from a full cached file.
              rangeRequests: true,
              cacheableResponse: { statuses: [200] },
              matchOptions: { ignoreSearch: true, ignoreVary: true },
            },
          },
        ],
      },
    }),
  ],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
  },
})
