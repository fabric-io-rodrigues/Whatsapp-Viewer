/// <reference lib="webworker" />
import * as Comlink from 'comlink';
import { db } from '@/core/db';
import { createIdbWriter, createOpfsWriter, type MediaWriter } from '@/core/media/mediaStore';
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
  async backend(): Promise<string> {
    return (await mediaWriter()).backend;
  },
};

export type ImportWorkerApi = typeof api;

Comlink.expose(api);
