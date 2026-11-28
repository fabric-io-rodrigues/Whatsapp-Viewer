import { Dexie, type EntityTable } from 'dexie';
import { searchKey } from '@/core/text';
import type {
  Attachment,
  DateOrder,
  ExportFormat,
  MediaKind,
  MessageFlags,
} from '@/core/parser/types';

/** Arquivo de origem importado (para detectar reimportação). */
export interface SourceInfo {
  name: string;
  size: number;
  lastModified: number;
  importedAt: number;
}

export interface ChatRecord {
  /** UUID gerado na primeira importação (estável). */
  id: string;
  title: string;
  /** Título normalizado (minúsculas, sem acentos) para comparações. */
  titleKey: string;
  participants: string[];
  isGroup: boolean;
  /** Participante que é "eu" nesta conversa (override; senão usa o global). */
  me?: string;
  format: ExportFormat;
  dateOrder: DateOrder;
  dateOrderAmbiguous: boolean;
  messageCount: number;
  mediaCount: number;
  firstTs: number | null;
  lastTs: number | null;
  lastMessage?: { author: string | null; text: string; kind?: MediaKind };
  sources: SourceInfo[];
  warnings: string[];
  createdAt: number;
  updatedAt: number;
}

export interface MessageRecord {
  chatId: string;
  seq: number;
  ts: number;
  author: string | null;
  text: string;
  attachment?: Attachment;
  flags?: MessageFlags;
  /** Chave de conteúdo (para mesclar exportações repetidas). */
  key: string;
  /** Texto normalizado para busca (sem acentos, minúsculo), inclui nome do anexo. */
  norm?: string;
}

export type MediaBackend = 'opfs' | 'idb';

export interface MediaRecord {
  chatId: string;
  fileName: string;
  size: number;
  kind: MediaKind;
  backend: MediaBackend;
  /** Áudio: barras da onda sonora (0..1), calculadas na primeira exibição. */
  peaks?: number[];
  /** Áudio/vídeo: duração em segundos. */
  duration?: number;
}

export interface MediaBlobRecord {
  chatId: string;
  fileName: string;
  blob: Blob;
}

export interface KeyValueRecord {
  key: string;
  value: unknown;
}

export type AppDB = Dexie & {
  chats: EntityTable<ChatRecord, 'id'>;
  messages: Dexie.Table<MessageRecord, [string, number]>;
  media: Dexie.Table<MediaRecord, [string, string]>;
  mediaBlobs: Dexie.Table<MediaBlobRecord, [string, string]>;
  kv: EntityTable<KeyValueRecord, 'key'>;
};

export const DB_NAME = 'whatsapp-viewer';

export function createDB(name = DB_NAME): AppDB {
  const db = new Dexie(name) as AppDB;
  db.version(1).stores({
    chats: 'id, titleKey, lastTs',
    messages: '[chatId+seq], chatId',
    media: '[chatId+fileName], chatId',
    mediaBlobs: '[chatId+fileName], chatId',
    kv: 'key',
  });
  // v2: campo "norm" para busca rápida (calculado para as mensagens já salvas).
  db.version(2)
    .stores({})
    .upgrade((tx) =>
      tx
        .table<MessageRecord>('messages')
        .toCollection()
        .modify((m) => {
          m.norm = messageSearchText(m);
        }),
    );
  return db;
}

/** Texto pesquisável de uma mensagem: texto + nome do anexo, normalizados. */
export function messageSearchText(m: Pick<MessageRecord, 'text' | 'attachment'>): string {
  const name = m.attachment
    ? (m.attachment.displayName ?? m.attachment.fileName.replace(/^\d{8}-/, ''))
    : '';
  return searchKey(name ? `${m.text}\n${name}` : m.text);
}

export function titleKey(title: string): string {
  return title
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}
