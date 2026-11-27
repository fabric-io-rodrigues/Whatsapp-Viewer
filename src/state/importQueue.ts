import { create } from 'zustand';
import { importInWorker, type ImportFileResult, type ImportProgress } from '@/core/import/client';

export type QueueStatus = 'queued' | 'processing' | 'done' | 'error';

export interface QueueItem {
  id: string;
  file: File;
  status: QueueStatus;
  phase?: ImportProgress['phase'];
  progress: number;
  result?: ImportFileResult;
  error?: string;
}

interface ImportQueueState {
  items: QueueItem[];
  addFiles: (files: Iterable<File>) => void;
  remove: (id: string) => void;
  clearFinished: () => void;
}

const fileKey = (f: File) => `${f.name}|${f.size}|${f.lastModified}`;

export const isSupportedFile = (file: File) => /\.(zip|txt)$/i.test(file.name);

/**
 * Fila de importação. Vive fora dos componentes para continuar processando
 * enquanto o usuário navega pelo app. Processa um arquivo por vez (as gravações
 * no banco e a mesclagem de conversas precisam ser sequenciais).
 */
export const useImportQueue = create<ImportQueueState>((set, get) => {
  let running = false;

  const update = (id: string, patch: Partial<QueueItem>) =>
    set((s) => ({ items: s.items.map((it) => (it.id === id ? { ...it, ...patch } : it)) }));

  async function run() {
    if (running) return;
    running = true;
    try {
      for (;;) {
        const next = get().items.find((it) => it.status === 'queued');
        if (!next) break;
        update(next.id, { status: 'processing', progress: 0 });

        let lastEmit = 0;
        let lastPhase: string | undefined;
        const onProgress = (p: ImportProgress) => {
          const now = performance.now();
          if (p.phase === lastPhase && now - lastEmit < 100 && p.progress < 1) return;
          lastEmit = now;
          lastPhase = p.phase;
          update(next.id, { phase: p.phase, progress: p.progress });
        };

        try {
          const result = await importInWorker(next.file, onProgress);
          update(next.id, { status: 'done', progress: 1, result });
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          update(next.id, { status: 'error', error: message || 'Erro desconhecido.' });
        }
      }
    } finally {
      running = false;
    }
  }

  return {
    items: [],
    addFiles(files) {
      const known = new Set(get().items.map((it) => fileKey(it.file)));
      const fresh: QueueItem[] = [];
      for (const file of files) {
        if (!isSupportedFile(file) || known.has(fileKey(file))) continue;
        known.add(fileKey(file));
        fresh.push({ id: crypto.randomUUID(), file, status: 'queued', progress: 0 });
      }
      if (fresh.length === 0) return;
      set((s) => ({ items: [...s.items, ...fresh] }));
      void run();
    },
    remove(id) {
      set((s) => ({
        items: s.items.filter((it) => it.id !== id || it.status === 'processing'),
      }));
    },
    clearFinished() {
      set((s) => ({
        items: s.items.filter((it) => it.status === 'queued' || it.status === 'processing'),
      }));
    },
  };
});
