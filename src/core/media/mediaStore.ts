import type { AppDB, MediaBackend, MediaRecord } from '@/core/db/schema';
import { mimeTypeFromFileName } from '@/core/parser/media';

/**
 * Armazenamento das mídias importadas.
 *
 * - OPFS (Origin Private File System): preferido. Grava em stream direto do zip para
 *   o disco (via FileSystemSyncAccessHandle, disponível só dentro de Web Workers),
 *   sem carregar vídeos grandes na memória.
 * - IndexedDB (Blob): fallback quando OPFS não está disponível (e nos testes).
 */

const ROOT_DIR = 'media';

/** Nome seguro para arquivo/pasta no OPFS. */
const safeName = (name: string) => encodeURIComponent(name);

export interface MediaWriter {
  readonly backend: MediaBackend;
  /** Cria um destino para gravar a mídia em stream. */
  open(chatId: string, fileName: string): Promise<MediaSink>;
}

export interface MediaSink {
  /** Stream para o zip.js escrever o conteúdo descompactado. */
  writable: WritableStream<Uint8Array>;
  /** Chamado depois que o stream terminou com sucesso. */
  commit(): Promise<void>;
  /** Descarta o que foi gravado (erro/cancelamento). */
  abort(): Promise<void>;
}

/** Diretório raiz das mídias no OPFS, ou null se indisponível. */
async function opfsRoot(create: boolean): Promise<FileSystemDirectoryHandle | null> {
  try {
    if (!('storage' in navigator) || typeof navigator.storage.getDirectory !== 'function') {
      return null;
    }
    const root = await navigator.storage.getDirectory();
    return await root.getDirectoryHandle(ROOT_DIR, { create });
  } catch {
    return null;
  }
}

/** OPFS com escrita síncrona — só funciona dentro de um Web Worker. */
export async function createOpfsWriter(): Promise<MediaWriter | null> {
  const root = await opfsRoot(true);
  if (!root) return null;
  if (
    typeof FileSystemFileHandle === 'undefined' ||
    !('createSyncAccessHandle' in FileSystemFileHandle.prototype)
  ) {
    return null;
  }

  return {
    backend: 'opfs',
    async open(chatId, fileName) {
      // O registro em db.media só é criado depois do commit, então um arquivo
      // incompleto (erro no meio) nunca é exibido e é sobrescrito na próxima importação.
      const dir = await root.getDirectoryHandle(safeName(chatId), { create: true });
      const name = safeName(fileName);
      const file = await dir.getFileHandle(name, { create: true });
      const handle = await file.createSyncAccessHandle();
      handle.truncate(0);
      let offset = 0;
      let closed = false;
      const close = () => {
        if (closed) return;
        closed = true;
        handle.flush();
        handle.close();
      };

      return {
        writable: new WritableStream<Uint8Array>({
          write(chunk) {
            offset += handle.write(chunk, { at: offset });
          },
          close,
          abort: close,
        }),
        async commit() {
          close();
        },
        async abort() {
          close();
          await dir.removeEntry(name).catch(() => undefined);
        },
      };
    },
  };
}

/** IndexedDB: acumula o stream em memória e grava como Blob. */
export function createIdbWriter(db: AppDB): MediaWriter {
  return {
    backend: 'idb',
    async open(chatId, fileName) {
      const chunks: Uint8Array[] = [];
      return {
        writable: new WritableStream<Uint8Array>({
          write(chunk) {
            chunks.push(chunk.slice());
          },
        }),
        async commit() {
          const blob = new Blob(chunks as BlobPart[], { type: mimeTypeFromFileName(fileName) });
          await db.mediaBlobs.put({ chatId, fileName, blob });
        },
        async abort() {
          chunks.length = 0;
        },
      };
    },
  };
}

/** Lê uma mídia salva (funciona na thread principal). */
export async function readMedia(db: AppDB, chatId: string, fileName: string): Promise<Blob | null> {
  const record = await db.media.get([chatId, fileName]);
  if (!record) return null;
  const type = mimeTypeFromFileName(fileName);

  if (record.backend === 'idb') {
    const row = await db.mediaBlobs.get([chatId, fileName]);
    return row ? row.blob.slice(0, row.blob.size, type) : null;
  }

  const root = await opfsRoot(false);
  if (!root) return null;
  try {
    const dir = await root.getDirectoryHandle(safeName(chatId));
    const handle = await dir.getFileHandle(safeName(fileName));
    const file = await handle.getFile();
    // slice com tipo: não copia os dados, só define o MIME.
    return file.slice(0, file.size, type);
  } catch {
    return null;
  }
}

/** O arquivo de uma mídia registrada ainda existe (com o tamanho esperado)? */
export async function mediaFileExists(db: AppDB, record: MediaRecord): Promise<boolean> {
  if (record.backend === 'idb') {
    return !!(await db.mediaBlobs.get([record.chatId, record.fileName]));
  }
  const root = await opfsRoot(false);
  if (!root) return false;
  try {
    const dir = await root.getDirectoryHandle(safeName(record.chatId));
    const file = await (await dir.getFileHandle(safeName(record.fileName))).getFile();
    return file.size === record.size;
  } catch {
    return false;
  }
}

/** Mídias registradas da conversa cujo arquivo sumiu (ex.: navegador limpou o armazenamento). */
export async function lostMedia(db: AppDB, chatId: string): Promise<MediaRecord[]> {
  const rows = await db.media.where('chatId').equals(chatId).toArray();
  const lost: MediaRecord[] = [];
  for (const r of rows) if (!(await mediaFileExists(db, r))) lost.push(r);
  return lost;
}

/** Remove arquivos de mídia de uma conversa (todos ou só os informados). */
export async function deleteMediaFiles(
  db: AppDB,
  chatId: string,
  fileNames?: readonly string[],
): Promise<void> {
  if (fileNames) {
    await db.mediaBlobs.bulkDelete(fileNames.map((f) => [chatId, f] as [string, string]));
  } else {
    await db.mediaBlobs.where('chatId').equals(chatId).delete();
  }

  const root = await opfsRoot(false);
  if (!root) return;
  try {
    if (!fileNames) {
      await root.removeEntry(safeName(chatId), { recursive: true });
      return;
    }
    const dir = await root.getDirectoryHandle(safeName(chatId));
    for (const f of fileNames) await dir.removeEntry(safeName(f)).catch(() => undefined);
  } catch {
    // pasta inexistente: nada a remover
  }
}

/** Remove todas as mídias do OPFS. */
export async function clearAllMediaFiles(): Promise<void> {
  try {
    const root = await navigator.storage.getDirectory();
    await root.removeEntry(ROOT_DIR, { recursive: true });
  } catch {
    // OPFS indisponível ou vazio
  }
}
