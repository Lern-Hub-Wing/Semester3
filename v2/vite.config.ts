/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/*
 * StudySpace V2 – eigener Ordner, eigener Link (/…/v2/ und /…/v2/app/).
 * Gleiche Daten wie die bisherige Seite und App, aber eigenes Design.
 * Wird V2 übernommen, ersetzt v2/src einfach src/.
 */
const ROOT = fileURLToPath(new URL('.', import.meta.url));
const REPO = fileURLToPath(new URL('..', import.meta.url));

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };

/** Normalisiert den Basispfad auf die Form "/" oder "/repo/". */
function normalizeBase(raw: string | undefined): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed || trimmed === '/') return '/';
  return `/${trimmed.replace(/^\/+|\/+$/g, '')}/`;
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, REPO, '');
  const base = normalizeBase(env.VITE_BASE_PATH);
  // „app“: kommerzielle App (eigener Ordner dist-v2-app, eigener PWA-Bereich)
  const isApp = (process.env.VITE_EDITION ?? env.VITE_EDITION) === 'app';

  return {
    root: ROOT,
    envDir: REPO,
    base,
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        // Eigener Service Worker (src/sw.ts): Offline-Cache + Push-Benachrichtigungen
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.ts',
        registerType: 'autoUpdate',
        injectRegister: false,
        includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png', 'icons/badge-96.png', 'splash/*.png'],
        manifest: {
          id: base,
          name: isApp ? 'StudySpace App V2' : 'StudySpace V2',
          short_name: 'StudySpace 2', // zum Vergleichen neben der bisherigen Version; beim Übernehmen wieder „StudySpace“
          description: 'Gemeinsam lernen. Gemeinsam Fortschritte machen. Gemeinsam 100 Prozent erreichen.',
          lang: 'de',
          dir: 'ltr',
          start_url: base,
          scope: base,
          display: 'standalone',
          orientation: 'any',
          background_color: '#111315',
          theme_color: '#111315',
          categories: ['education', 'productivity'],
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
          shortcuts: [
            { name: 'Lernplan', short_name: 'Lernplan', url: `${base}#/lernplan`, icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }] },
            { name: 'Fokus-Timer', short_name: 'Fokus', url: `${base}#/fokus`, icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }] },
          ],
        },
        injectManifest: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}'],
          globIgnores: ['splash/**', 'einrichtung/**', 'admin/**', 'assets/admin-*', '**/*-{cyrillic,cyrillic-ext,greek,greek-ext,vietnamese}-*.woff2'],
        },
      }),
    ],
    build: {
      target: 'es2022',
      sourcemap: false,
      chunkSizeWarningLimit: 700,
      outDir: isApp ? '../dist-v2-app' : '../dist-v2',
      emptyOutDir: true,
      rollupOptions: {
        // Die App hat zusätzlich den Admin-Bereich unter /app/admin/
        // V2 hat keinen eigenen Admin-Bereich (der bleibt unter /app/admin/)
        input: undefined,
        output: {
          // Stabile Vendor-Chunks: ändern sich selten und bleiben im Browser-Cache.
          manualChunks(id: string) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('@supabase')) return 'vendor-supabase';
            if (id.includes('/motion') || id.includes('framer-motion')) return 'vendor-motion';
            if (id.includes('/react-dom/') || id.includes('/react/') || id.includes('/scheduler/')) return 'vendor-react';
            return undefined;
          },
        },
      },
    },
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    },
  };
});
