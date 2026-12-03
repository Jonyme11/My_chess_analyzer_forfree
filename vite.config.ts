import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

// Set BASE_PATH when hosting under a sub-path, e.g. GitHub Pages: BASE_PATH=/My_chess_analyzer_forfree/
const base = (process.env.BASE_PATH || '/').replace(/\/?$/, '/');

export default defineConfig(() => {
  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'serve-wasm-static',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const rawUrl = req.url?.split('?')[0];
            if (rawUrl && (rawUrl === '/stockfish.wasm' || rawUrl === '/stockfish.js' || rawUrl.startsWith('/stockfish-19-'))) {
              const cleanPath = rawUrl.replace(/^\//, '');
              const filePath = path.resolve(process.cwd(), 'public', cleanPath);
              if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
                if (rawUrl.endsWith('.wasm')) {
                  res.setHeader('Content-Type', 'application/wasm');
                } else if (rawUrl.endsWith('.js')) {
                  res.setHeader('Content-Type', 'application/javascript');
                }
                res.setHeader('Cache-Control', 'no-cache');
                const stat = fs.statSync(filePath);
                res.setHeader('Content-Length', stat.size);
                if (req.method === 'HEAD') {
                  res.end();
                  return;
                }
                return fs.createReadStream(filePath).pipe(res);
              }
            }
            next();
          });
        },
      },
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['apple-touch-icon.png', 'icon.svg', 'stockfish.js', 'stockfish.wasm'],
        manifest: {
          id: base,
          name: 'Review Lens - Chess Game Review',
          short_name: 'ReviewLens',
          description: 'Post-game chess review with eval graph, per-move classifications, and accuracy powered by on-device Stockfish.',
          theme_color: '#0f172a',
          background_color: '#090d16',
          display: 'standalone',
          start_url: base,
          scope: base,
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          // Precache the engine (stockfish.js + .wasm) so analysis works offline.
          // The 3 MB ASM fallback and the duplicate lite wasm are fetched on demand only.
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2,wasm}'],
          globIgnores: ['**/stockfish-19-asm.js', '**/stockfish-19-lite-single.wasm'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        },
        devOptions: {
          // A dev service worker caches stale modules and confuses local development.
          enabled: false,
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve('.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
