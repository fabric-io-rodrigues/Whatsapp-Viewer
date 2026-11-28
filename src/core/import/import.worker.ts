/// <reference lib="webworker" />
import * as Comlink from 'comlink';
import { db } from '@/core/db';
import { createIdbWriter, createOpfsWriter, type MediaWriter } from '@/core/media/mediaStore';
import { searchMessages, type SearchFilters, type SearchResult } from '@/core/search';
import { importFile, type ImportFileResult, type ImportProgress } from './importer';

let writer: Promise<MediaWriter> | null = null;
const mediaWriter = () =>
  (writer ??= createOpfsWriter().then((opfs) => opfs ?? createIdbWriter(db)));

const api = {
  async importFile(
    file: File,
    locale: string | undefined,
    onProgress: (p: ImportProgress) => void,
  ): Promise<ImportFileResult> {
    return importFile(file, { db, media: await mediaWriter(), locale }, onProgress);
  },
  /** Busca fora da thread principal (pode varrer centenas de milhares de mensagens). */
  async search(query: string, filters: SearchFilters, limit?: number): Promise<SearchResult> {
    return searchMessages(db, query, filters, limit);
  },
  async backend(): Promise<string> {
    return (await mediaWriter()).backend;
  },
};

export type ImportWorkerApi = typeof api;

Comlink.expose(api);
