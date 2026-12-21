import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const rootDir = fileURLToPath(new URL('../..', import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, rootDir, '');
  const apiTarget =
    env.API_PROXY_TARGET ?? `http://localhost:${env.PORT ?? 3000}`;
  const port = Number(env.WEB_PORT ?? 5173);
  const authOrigin = env.WEB_ORIGIN ?? `http://localhost:${port}`;

  return {
    envDir: rootDir,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.png', 'icons/apple-touch-icon.png'],
        manifest: {
          name: 'Money',
          short_name: 'Money',
          description:
            'Student money app: imports bank data and shows what is safe to spend',
          theme_color: '#004627',
          background_color: '#FBFBFB',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/icons/icon-192.png',
              sizes: '192x192',
              type: 'image/png',
            },
            {
              src: '/icons/icon-512.png',
              sizes: '512x512',
              type: 'image/png',
            },
            {
              src: '/icons/maskable-512.png',
              sizes: '512x512',
              purpose: 'maskable',
            },
          ],
          share_target: {
            action: '/share',
            method: 'GET',
            enctype: 'application/x-www-form-urlencoded',
            params: { title: 'title', text: 'text', url: 'url' },
          },
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
          navigateFallback: 'index.html',
          navigateFallbackDenylist: [/^\/api\//],
        },
      }),
    ],
    server: {
      port,
      strictPort: true,
      proxy: {
        '/api': apiTarget,
      },
    },
    define: {
      __AUTH_ORIGIN__: JSON.stringify(authOrigin),
    },
  };
});
