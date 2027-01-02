import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  // не "assets": ответ «файла нет» оттуда раньше запоминался в браузере на год, и карта или новая версия больше не ставились
  build: { assetsDir: 'files' },
  plugins: [
    react(),
    // Работа без интернета в браузере: сервис-воркер кэширует само приложение,
    // фото туров и ответы базы. Карта кэшируется отдельно (src/offlineMap.js).
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null, // регистрируем сами в main.jsx: отказ браузера (роботы, обрыв сети) — не ошибка
      manifest: false, // свой public/manifest.webmanifest
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff,woff2,mp3}'],
        // движок карты (≈1,7 МБ) не качаем при первом заходе — он кэшируется, когда карту впервые открыли (ниже osh-code)
        globIgnores: ['**/splash*.mp4', '**/map-engine-*', '**/maplibre-gl-worker-*'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/\.html$/], // about.html — обычная страница, не экран приложения
        // push-уведомления (public/push-sw.js)
        importScripts: ['push-sw.js'],
        runtimeCaching: [
          {
            // код карты, не попавший в precache: имена с хэшем, поэтому раз скачали — берём из кэша
            urlPattern: ({ url, sameOrigin }) => sameOrigin && /^\/files\/(map-engine|maplibre-gl-worker)-/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'osh-code', expiration: { maxEntries: 10, maxAgeSeconds: 90 * 24 * 3600 } },
          },
          {
            // фото туров: с сайтов агентств и из хранилища supabase
            urlPattern: ({ request }) => request.destination === 'image',
            handler: 'CacheFirst',
            options: { cacheName: 'osh-img', expiration: { maxEntries: 300, maxAgeSeconds: 60 * 24 * 3600 } },
          },
          {
            // каталог туров и факты: свежее из сети, без сети — последнее. Только опубликованное:
            // личное (брони, чаты, профиль) не кэшируем — осталось бы на устройстве после выхода
            urlPattern: ({ url, request }) => request.method === 'GET' && url.hostname.endsWith('.supabase.co') && /^\/rest\/v1\/tours$/.test(url.pathname) && url.searchParams.get('published') === 'eq.true',
            handler: 'NetworkFirst',
            options: { cacheName: 'osh-catalog', networkTimeoutSeconds: 5, expiration: { maxEntries: 100, maxAgeSeconds: 14 * 24 * 3600 } },
          },
          {
            urlPattern: ({ url }) => url.hostname === 'api.open-meteo.com',
            handler: 'NetworkFirst',
            options: { cacheName: 'osh-weather', networkTimeoutSeconds: 5, expiration: { maxEntries: 10, maxAgeSeconds: 2 * 24 * 3600 } },
          },
          {
            urlPattern: ({ url }) => url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com',
            handler: 'CacheFirst',
            options: { cacheName: 'osh-fonts', expiration: { maxEntries: 30, maxAgeSeconds: 365 * 24 * 3600 } },
          },
        ],
      },
    }),
  ],
  // воркер maplibre — ES-модуль (его создают с type: "module")
  worker: { format: "es" },
})
