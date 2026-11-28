import { useImportQueue } from '@/state/importQueue';
import { SHARED_CACHE } from './constants';

/**
 * Arquivos que chegam "de fora" do app:
 * - compartilhados pelo WhatsApp/gerenciador de arquivos (Android, app instalado);
 * - abertos com o app pelo sistema (File Handling API, desktop Chromium).
 * Em ambos os casos vão para a fila de importação.
 */

interface LaunchParams {
  files: FileSystemFileHandle[];
}
interface LaunchQueue {
  setConsumer(consumer: (params: LaunchParams) => void): void;
}

/** Lê e remove os arquivos que o service worker guardou ao receber um compartilhamento. */
async function consumeSharedFiles(): Promise<File[]> {
  if (!('caches' in window)) return [];
  try {
    if (!(await caches.has(SHARED_CACHE))) return [];
    const cache = await caches.open(SHARED_CACHE);
    const files: File[] = [];
    for (const request of await cache.keys()) {
      const response = await cache.match(request);
      if (response) {
        const name = decodeURIComponent(response.headers.get('x-file-name') ?? 'compartilhado.zip');
        const lastModified = Number(response.headers.get('x-last-modified')) || Date.now();
        const blob = await response.blob();
        files.push(new File([blob], name, { type: blob.type, lastModified }));
      }
      await cache.delete(request);
    }
    return files;
  } catch {
    return [];
  }
}

function enqueue(files: File[]): void {
  if (files.length === 0) return;
  useImportQueue.getState().addFiles(files);
  if (!location.hash.startsWith('#/importar')) location.hash = '#/importar';
}

export function setupIncomingFiles(): void {
  void consumeSharedFiles().then(enqueue);

  const launchQueue = (window as Window & { launchQueue?: LaunchQueue }).launchQueue;
  launchQueue?.setConsumer(async (params) => {
    if (!params.files?.length) return;
    const files = await Promise.all(params.files.map((handle) => handle.getFile()));
    enqueue(files);
  });
}
