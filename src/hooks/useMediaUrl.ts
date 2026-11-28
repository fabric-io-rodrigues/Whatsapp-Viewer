import { useEffect, useState } from 'react';
import { db } from '@/core/db';
import { readMedia } from '@/core/media/mediaStore';

/**
 * URLs `blob:` das mídias, com cache e contagem de uso. As URLs só são revogadas
 * quando ninguém mais as usa e o cache passa do limite — a lista virtualizada monta
 * e desmonta mensagens o tempo todo ao rolar.
 */
interface Entry {
  promise: Promise<string | null>;
  url: string | null;
  /** O registro existe, mas o arquivo sumiu do aparelho. */
  lost: boolean;
  refs: number;
  lastUsed: number;
}

const MAX_IDLE = 150;
const cache = new Map<string, Entry>();

const keyOf = (chatId: string, fileName: string) => `${chatId}\u0000${fileName}`;

function acquire(chatId: string, fileName: string): Entry {
  const key = keyOf(chatId, fileName);
  let entry = cache.get(key);
  if (!entry) {
    const created: Entry = {
      promise: Promise.resolve(null),
      url: null,
      lost: false,
      refs: 0,
      lastUsed: 0,
    };
    created.promise = readMedia(db, chatId, fileName)
      .then(async (blob) => {
        if (blob) return (created.url = URL.createObjectURL(blob));
        created.lost = !!(await db.media.get([chatId, fileName]));
        return null;
      })
      .catch(() => null);
    entry = created;
    cache.set(key, entry);
  }
  entry.refs++;
  entry.lastUsed = performance.now();
  return entry;
}

function release(entry: Entry): void {
  entry.refs = Math.max(0, entry.refs - 1);
  entry.lastUsed = performance.now();
  // Mídia ausente não fica em cache: pode ser recuperada reimportando o zip.
  if (entry.refs === 0 && entry.url === null) {
    for (const [key, e] of cache) if (e === entry) cache.delete(key);
    return;
  }
  const idle = [...cache.entries()].filter(([, e]) => e.refs === 0);
  if (idle.length <= MAX_IDLE) return;
  idle.sort((a, b) => a[1].lastUsed - b[1].lastUsed);
  for (const [key, e] of idle.slice(0, idle.length - MAX_IDLE)) {
    cache.delete(key);
    void e.promise.then((url) => url && URL.revokeObjectURL(url));
  }
}

/** Descarta todas as URLs (ex.: depois de "Apagar tudo"). */
export function clearMediaUrlCache(): void {
  for (const e of cache.values()) void e.promise.then((url) => url && URL.revokeObjectURL(url));
  cache.clear();
}

export type MediaUrlState =
  | { status: 'loading'; url?: undefined }
  | { status: 'ready'; url: string }
  | { status: 'missing'; url?: undefined }
  /** Estava salvo, mas o navegador apagou o arquivo: reimportar o zip recupera. */
  | { status: 'lost'; url?: undefined };

/** URL de uma mídia salva; `missing` se o arquivo não veio no zip. */
export function useMediaUrl(chatId: string, fileName: string | undefined): MediaUrlState {
  const [state, setState] = useState<{ key: string; value: MediaUrlState } | null>(null);
  const key = fileName ? keyOf(chatId, fileName) : '';

  useEffect(() => {
    if (!fileName) return;
    let active = true;
    const entry = acquire(chatId, fileName);
    void entry.promise.then((url) => {
      if (!active) return;
      setState({
        key,
        value: url ? { status: 'ready', url } : { status: entry.lost ? 'lost' : 'missing' },
      });
    });
    return () => {
      active = false;
      release(entry);
    };
  }, [chatId, fileName, key]);

  if (!fileName) return { status: 'missing' };
  if (state?.key === key) return state.value;
  const cached = cache.get(key);
  if (cached?.url) return { status: 'ready', url: cached.url };
  return { status: 'loading' };
}
