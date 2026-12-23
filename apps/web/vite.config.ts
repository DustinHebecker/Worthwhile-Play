import { readFileSync } from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { legalFromEnv } from '../../scripts/legal-env.mjs';
import { aiGuidePlugin } from './ai-guide-plugin';
import { cataloguePlugin } from './catalogue-plugin';

const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string };

/** Legal-notice data comes from the environment at build time and is never committed (docs/deployment.md). */
const legalConfig = (mode: string) => legalFromEnv({ ...loadEnv(mode, new URL('../..', import.meta.url).pathname, 'WP_'), ...process.env });

export default defineConfig(({ mode }) => ({
  define: {
    __WP_LEGAL__: JSON.stringify(legalConfig(mode)),
    __WP_VERSION__: JSON.stringify(pkg.version)
  },
  // Hashed build files live in /static/ (2026-12-23, was /assets/): a missing file there used to come back as the app's
  // HTML with a one-year immutable cache header (the host's single-page fallback), which then stuck in browsers as a
  // "script" and broke loading after a deploy. The new folder name leaves any such poisoned entries behind.
  build: { target: 'es2022', sourcemap: true, assetsDir: 'static' },
  plugins: [
    cataloguePlugin(),
    aiGuidePlugin(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.ico', 'favicon-32.png', 'apple-touch-icon.png', 'logo.png', 'robots.txt'],
      manifest: {
        id: '/',
        name: 'Worthwhile Play',
        short_name: 'Worthwhile',
        description: 'Games worth your attention: logic, memory, strategy and communication. Offline, ad-free, no streaks.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#f6f4ef',
        theme_color: '#2f5d50',
        categories: ['games', 'education'],
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        // Core app, all bundled games and the card preview photos (webp) are precached: they must work offline after the
        // first visit.
        // Large optional packs (audio, AI models) will use separate, explicitly user-triggered caches.
        globPatterns: ['**/*.{js,css,html,svg,png,webp,ico,webmanifest,txt}'],
        // The link-preview image is only fetched by link unfurlers, never by the app.
        globIgnores: ['og-image.png', 'favicon-16.png', 'favicon-48.png'],
        // Navigations are answered with "/" (precached per build below), not "/index.html": the host redirects
        // /index.html to / (308), and Chrome refuses a redirected answer for a navigation (ERR_FAILED on deep links
        // whenever the precached copy was missing, 2026-12-23).
        navigateFallback: '/',
        additionalManifestEntries: [{ url: '/', revision: process.env.GITHUB_SHA ?? `${pkg.version}-${Date.now()}` }],
        // The guides for AIs (/ai/deck-guide.<locale>.md) are files, not app routes.
        navigateFallbackDenylist: [/^\/ai\//],
        cleanupOutdatedCaches: true
      },
      devOptions: { enabled: false }
    })
  ]
}));
