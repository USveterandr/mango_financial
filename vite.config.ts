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
      includeAssets: ['favicon.svg', 'icon.svg', 'apple-touch-icon.png'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        globDirectory: 'dist',
        skipWaiting: true,
        clientsClaim: true,
        navigateFallbackDenylist: [/^\/auth\//],
        runtimeCaching: [
          {
            urlPattern: /^\/auth\//,
            handler: 'NetworkOnly',
          },
          {
            urlPattern: /^\/api\//,
            handler: 'NetworkOnly',
          },
        ],
      },
      manifest: {
        name: 'BudgetWise AI',
        short_name: 'BudgetWise',
        description: 'AI-powered budget tracking and insights',
        theme_color: '#059669',
        background_color: '#F8F9FA',
        display: 'standalone',
        orientation: 'portrait-primary',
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
            purpose: 'any maskable'
          }
        ],
        screenshots: [
          {
            src: 'screenshot-wide.png',
            sizes: '1920x1080',
            type: 'image/png',
            form_factor: 'wide',
            label: 'Dashboard view'
          },
          {
            src: 'screenshot-narrow.png',
            sizes: '1080x1920',
            type: 'image/png',
            form_factor: 'narrow',
            label: 'Mobile dashboard'
          }
        ],
        shortcuts: [
          {
            name: 'Add Transaction',
            short_name: 'Add',
            description: 'Quick add a new transaction',
            url: '/?action=add',
            icons: [{ src: 'icon-192.png', sizes: '192x192' }]
          },
          {
            name: 'View Dashboard',
            short_name: 'Dashboard',
            description: 'Open your financial dashboard',
            url: '/',
            icons: [{ src: 'icon-192.png', sizes: '192x192' }]
          }
        ],
        related_applications: [
          {
            platform: 'play',
            url: 'https://play.google.com/store/apps/details?id=com.budgetwise.ai',
            id: 'com.budgetwise.ai'
          }
        ],
        prefer_related_applications: false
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
          },
        },
      },
    },
  };
});
