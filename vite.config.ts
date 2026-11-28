/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const BASE = '/Whatsapp-Viewer/';

/**
 * Content-Security-Policy. O GitHub Pages não permite definir headers,
 * então a política vai numa <meta> injetada só no build (o servidor de dev
 * do Vite usa scripts inline que a CSP bloquearia).
 *
 * `connect-src 'self'` impede qualquer envio de dados para fora do site.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "media-src 'self' blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

function contentSecurityPolicy(): Plugin {
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP },
        injectTo: 'head-prepend',
      },
    ],
  };
}

// GitHub Pages serve o site em https://<usuario>.github.io/Whatsapp-Viewer/
export default defineConfig({
  base: BASE,
  plugins: [
    react(),
    tailwindcss(),
    contentSecurityPolicy(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'prompt',
      injectRegister: false,
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
      manifest: {
        id: BASE,
        name: 'WhatsApp Viewer',
        short_name: 'WA Viewer',
        description:
          'Visualize conversas exportadas do WhatsApp direto no aparelho. Nada é enviado para servidores.',
        lang: 'pt-BR',
        dir: 'ltr',
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        orientation: 'any',
        background_color: '#0b141a',
        theme_color: '#128c7e',
        categories: ['utilities', 'productivity'],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        // Android: "Exportar conversa" no WhatsApp → compartilhar com o app instalado.
        share_target: {
          action: `${BASE}compartilhar`,
          method: 'POST',
          enctype: 'multipart/form-data',
          params: {
            files: [
              {
                name: 'files',
                accept: [
                  'application/zip',
                  'application/x-zip-compressed',
                  '.zip',
                  'text/plain',
                  '.txt',
                ],
              },
            ],
          },
        },
        // Desktop (Chromium): abrir .zip/.txt com o app instalado.
        file_handlers: [
          {
            action: BASE,
            accept: {
              'application/zip': ['.zip'],
              'text/plain': ['.txt'],
            },
          },
        ],
        launch_handler: { client_mode: 'focus-existing' },
      },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
  },
  worker: {
    format: 'es',
  },
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
});
