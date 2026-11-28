/// <reference lib="webworker" />
/**
 * Service worker do app:
 * - guarda todos os arquivos do site em cache → funciona 100% offline;
 * - recebe arquivos compartilhados de outros apps (Web Share Target, Android):
 *   o WhatsApp manda o .zip por POST, guardamos no Cache Storage local e abrimos a
 *   tela de importação, que lê de lá. Nada sai do aparelho.
 */
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { SHARED_CACHE, SHARE_TARGET_PATH } from './pwa/constants';

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: (string | { url: string; revision: string | null })[];
};

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')));

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'POST' || !url.pathname.endsWith(SHARE_TARGET_PATH)) return;

  event.respondWith(
    (async () => {
      const base = self.registration.scope;
      try {
        const form = await event.request.formData();
        const files = form.getAll('files').filter((f): f is File => f instanceof File);
        const cache = await caches.open(SHARED_CACHE);
        await Promise.all(
          files.map((file, i) =>
            cache.put(
              `${base}__compartilhado__/${Date.now()}-${i}`,
              new Response(file, {
                headers: {
                  'content-type': file.type || 'application/octet-stream',
                  'x-file-name': encodeURIComponent(file.name),
                  'x-last-modified': String(file.lastModified || Date.now()),
                },
              }),
            ),
          ),
        );
      } catch (err) {
        console.warn('Falha ao receber arquivos compartilhados', err);
      }
      return Response.redirect(`${base}#/importar`, 303);
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') void self.skipWaiting();
});
