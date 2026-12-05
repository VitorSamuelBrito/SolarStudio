import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => {
  const appName = loadEnv(mode, '.', '').VITE_APP_NAME || 'Solar Studio'
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        manifest: {
          name: appName, short_name: appName, lang: 'pt-BR', display: 'standalone',
          start_url: '/', background_color: '#111111', theme_color: '#111111',
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
          ],
        },
        workbox: { globPatterns: ['**/*.{js,mjs,css,html,png,svg}'], maximumFileSizeToCacheInBytes: 5 * 1024 * 1024, navigateFallback: '/index.html' },
      }),
    ],
    build: { target: 'es2022' },
    test: { environment: 'node', include: ['src/**/*.test.ts'] },
  }
})
