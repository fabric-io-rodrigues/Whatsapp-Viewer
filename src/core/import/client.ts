import * as Comlink from 'comlink';
import type { SearchFilters, SearchResult } from '@/core/search';
import type { ImportFileResult, ImportProgress } from './importer';
import type { ImportWorkerApi } from './import.worker';

let api: Comlink.Remote<ImportWorkerApi> | null = null;

function worker(): Comlink.Remote<ImportWorkerApi> {
  if (!api) {
    const w = new Worker(new URL('./import.worker.ts', import.meta.url), {
      type: 'module',
      name: 'importador',
    });
    api = Comlink.wrap<ImportWorkerApi>(w);
  }
  return api;
}

let persistRequested = false;

/** Pede ao navegador para não apagar os dados automaticamente quando faltar espaço. */
async function requestPersistence(): Promise<void> {
  if (persistRequested) return;
  persistRequested = true;
  try {
    if (navigator.storage?.persisted && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch {
    // navegador não suporta: segue sem persistência garantida
  }
}

/** Importa um arquivo no worker, reportando o progresso. */
export async function importInWorker(
  file: File,
  onProgress: (p: ImportProgress) => void,
): Promise<ImportFileResult> {
  void requestPersistence();
  return worker().importFile(file, navigator.language, Comlink.proxy(onProgress));
}

/** Busca mensagens no worker. */
export async function searchInWorker(
  query: string,
  filters: SearchFilters = {},
  limit?: number,
): Promise<SearchResult> {
  return worker().search(query, filters, limit);
}

export type { ImportFileResult, ImportProgress, ImportedChat } from './importer';
export type { SearchFilters, SearchHit, SearchResult } from '@/core/search';
