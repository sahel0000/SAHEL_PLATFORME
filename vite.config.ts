/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'node:path';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  plugins: [
    react(),
    VitePWA({
      strategies: 'injectManifest', srcDir: 'src', filename: 'sw.ts',
      registerType: 'prompt', // user is told when an update is ready
      injectManifest: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], globIgnores: ['**/exceljs*.js'], maximumFileSizeToCacheInBytes: 3 * 1024 * 1024 },
      includeAssets: ['favicon.png', 'images/*.png', 'icons/*.png', 'offline.html'],
      manifest: {
        name: 'Sahel — منصة المتاجر',
        short_name: 'Sahel',
        description: 'أنشئ متجرك الإلكتروني في الجزائر — Créez votre boutique en ligne',
        lang: 'ar', dir: 'rtl', start_url: '/', scope: '/', display: 'standalone', orientation: 'portrait',
        theme_color: '#F28C28', background_color: '#F8F9FB',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Dashboard / لوحة التحكم', url: '/merchant', icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }] },
          { name: 'Orders / الطلبات', url: '/merchant/orders', icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }] },
        ],
      },
    }),
  ],
  build: { rollupOptions: { output: { manualChunks: { react: ['react','react-dom','react-router-dom'], supabase: ['@supabase/supabase-js'], i18n: ['i18next','react-i18next'], query: ['@tanstack/react-query'] } } } },
  test: { globals: true, environment: 'jsdom', setupFiles: ['tests/unit/setup.ts'], include: ['tests/unit/**/*.test.{ts,tsx}'] },
});
