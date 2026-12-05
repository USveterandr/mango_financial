import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Only load Cloudflare plugin when building for Cloudflare Workers
// This prevents Vercel builds from failing
const isCloudflareBuild = process.env.CLOUDFLARE_BUILD === 'true';

export default defineConfig(() => {
  const plugins: any[] = [
    react(),
    tailwindcss(),
    VitePWA({
      srcDir: 'src',
      outDir: 'dist',
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        globDirectory: 'dist',
        // The legal pages always load fresh from the site.
        globIgnores: ['privacy.html', 'terms.html'],
        skipWaiting: true,
        clientsClaim: true,
        // Never answer API calls, sign-in callbacks or the legal pages with the app shell.
        navigateFallbackDenylist: [/^\/api\//, /^\/auth\//, /^\/(privacy|terms)(\.html)?\/?$/],
        runtimeCaching: [
          {
            // Workbox tests a RegExp against the full URL, so match the path instead.
            urlPattern: ({ url }) =>
              url.origin === self.location.origin &&
              (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/')),
            handler: 'NetworkOnly',
          },
        ],
      },
      manifest: {
        id: '/',
        name: 'Mango',
        short_name: 'Mango',
        description: 'AI-powered budget tracking and insights',
        theme_color: '#059669',
        background_color: '#F8F9FA',
        display: 'standalone',
        orientation: 'any',
        scope: '/',
        start_url: '/',
        categories: ['finance', 'productivity', 'utilities'],
        lang: 'en-US',
        dir: 'ltr',
        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: 'icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any'
          }
        ],
      }
    }),
  ];

  // Only add Cloudflare plugin when explicitly building for Cloudflare
  if (isCloudflareBuild) {
    try {
      const { cloudflare } = require('@cloudflare/vite-plugin');
      plugins.push(cloudflare());
    } catch {
      // Cloudflare plugin not available, skip it
    }
  }

  return {
    plugins,
    define: {},
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
    },
    build: {
      chunkSizeWarningLimit: 2000,
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom'],
            charts: ['recharts'],
            ui: ['lucide-react', 'motion'],
            supabase: ['@supabase/supabase-js'],
            pdf: ['jspdf'],
          },
        },
      },
    },
  };
});
