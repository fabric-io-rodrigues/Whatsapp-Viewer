import type { AppDB, MessageRecord } from '@/core/db/schema';
import { messageSearchText } from '@/core/db/schema';
import type { MediaKind } from '@/core/parser/types';
import { searchKey } from '@/core/text';

/** Filtro por tipo de mensagem. */
export type SearchKind = 'all' | 'text' | 'link' | MediaKind;

export interface SearchFilters {
  chatId?: string;
  author?: string;
  kind?: SearchKind;
  /** Intervalo de datas (epoch ms, inclusive). */
  from?: number;
  to?: number;
}

export interface SearchHit {
  chatId: string;
  seq: number;
  ts: number;
  author: string | null;
  text: string;
  attachmentName?: string;
}

export interface SearchResult {
  hits: SearchHit[];
  /** Total de mensagens encontradas (pode ser maior que hits.length). */
  total: number;
}

const LINK = /https?:\/\/|www\./i;

/** Testa uma mensagem contra a busca normalizada e os filtros. */
export function matchesMessage(m: MessageRecord, q: string, f: SearchFilters): boolean {
  if (m.flags?.system) return false;
  if (f.author && m.author !== f.author) return false;
  if (f.from !== undefined && m.ts < f.from) return false;
  if (f.to !== undefined && m.ts > f.to) return false;
  const kind = f.kind ?? 'all';
  if (kind === 'text' && (m.attachment || !m.text)) return false;
  if (kind === 'link' && !LINK.test(m.text)) return false;
  if (kind !== 'all' && kind !== 'text' && kind !== 'link' && m.attachment?.kind !== kind) {
    return false;
  }
  if (!q) return true;
  return (m.norm ?? messageSearchText(m)).includes(q);
}

/**
 * Busca em todas as conversas (ou numa só). Resultados do mais recente para o mais
 * antigo. Sem termo, só os filtros valem (ex.: todos os documentos).
 */
export async function searchMessages(
  db: AppDB,
  query: string,
  filters: SearchFilters = {},
  limit = 300,
): Promise<SearchResult> {
  const q = searchKey(query.trim());
  if (!q && (filters.kind ?? 'all') === 'all' && !filters.author) return { hits: [], total: 0 };

  const source = filters.chatId
    ? db.messages.where('chatId').equals(filters.chatId)
    : db.messages.toCollection();
  const all = await source.toArray();

  const found = all.filter((m) => matchesMessage(m, q, filters));
  found.sort((a, b) => b.ts - a.ts || b.seq - a.seq);
  return {
    total: found.length,
    hits: found.slice(0, limit).map((m) => ({
      chatId: m.chatId,
      seq: m.seq,
      ts: m.ts,
      author: m.author,
      text: m.text,
      ...(m.attachment
        ? {
            attachmentName:
              m.attachment.displayName ?? m.attachment.fileName.replace(/^\d{8}-/, ''),
          }
        : {}),
    })),
  };
}
