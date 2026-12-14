import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const basePath = process.env.VITE_BASE_PATH || '/';

export default defineConfig({
  base: basePath,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png', 'books/*.epub'],
      manifest: {
        name: 'READ – THINK – CREATE: оқырманнан шығармашыл тұлғаға дейін',
        short_name: 'READ CREATE',
        description:
          '5-сыныпқа арналған оқу, пікір жазу, сурет салу және шығармашылық платформасы',
        lang: 'kk',
        dir: 'ltr',
        start_url: basePath,
        scope: basePath,
        display: 'standalone',
        orientation: 'portrait-primary',
        background_color: '#F2F4FF',
        theme_color: '#2F54EB',
        categories: ['education', 'books'],
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        shortcuts: [
          {
            name: 'Кітапхана',
            short_name: 'Кітапхана',
            description: 'Кітаптарды ашу',
            url: `${basePath}#/library`,
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }],
          },
          {
            name: 'Оқырман күнделігі',
            short_name: 'Күнделік',
            description: 'Оқу тарихы мен әдеттер',
            url: `${basePath}#/diary`,
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }],
          },
        ],
      },
      workbox: {
        globPatterns: [
          '**/*.{js,css,html,ico,png,svg,woff2,epub,webmanifest}',
        ],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  server: {
    port: 5173,
  },
  preview: {
    port: 4173,
  },
  build: {
    // The demo provider + teacher panel share one offline-cached entry chunk.
    chunkSizeWarningLimit: 800,
  },
});
