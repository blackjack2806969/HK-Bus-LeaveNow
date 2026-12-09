import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: process.env.APP_BASE || '/HK-Bus-LeaveNow/',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      manifest: {
        id: './',
        scope: './',
        start_url: './',
        name: '留多陣 LeaveNow HK',
        short_name: '留多陣',
        description: '留多陣，唔使咁早出門。睇埋行路時間，知道幾時出門搭巴士。',
        lang: 'zh-Hant-HK',
        display: 'standalone',
        background_color: '#151716',
        theme_color: '#151716',
        icons: [
          { src: 'icon-mint-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-mint-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-mint-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        globPatterns: ['**/*.{js,css,html,png,svg,webmanifest}'],
        runtimeCaching: [{
          urlPattern: /^https:\/\/(?:data\.hkbus\.app\/|hkbus\.github\.io\/hk-bus-crawling\/)routeFareList\.min\.json$/,
          handler: 'StaleWhileRevalidate',
          options: {
            cacheName: 'hk-leavenow-catalog-v1',
            cacheableResponse: { statuses: [200] },
            expiration: { maxEntries: 2, maxAgeSeconds: 30 * 24 * 60 * 60 },
          },
        }],
      },
    }),
  ],
})
