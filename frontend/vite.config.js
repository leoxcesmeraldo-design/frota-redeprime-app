import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// This is the piece that was IMPOSSIBLE inside a Claude Artifact: a real service worker
// and web app manifest, so the app can actually be installed and opened without network,
// not just "keep working while the tab happens to still be open".
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Central da Frota — Redeprime',
        short_name: 'Central da Frota',
        description: 'Gestão de frota da Redeprime: veículos, motoristas, uso, manutenção e multas.',
        theme_color: '#c0392b',
        background_color: '#f7f5f3',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        // Cache the app shell so it opens with no network at all. API calls are handled
        // separately by the app's own offline queue (see src/lib/offlineQueue.js) — they
        // are NOT cached here, since a cached API response could show stale fleet data.
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        navigateFallback: '/index.html',
      },
    }),
  ],
  server: { port: 5173 },
});
