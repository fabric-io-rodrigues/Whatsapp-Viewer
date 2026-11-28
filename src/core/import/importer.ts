import {
  BlobReader,
  TextWriter,
  ZipReader,
  type FileEntry,
} from '@zip.js/zip.js/lib/zip-core-native.js';
import type { AppDB, ChatRecord, MediaRecord, MessageRecord } from '@/core/db/schema';
import { messageSearchText, titleKey } from '@/core/db/schema';
import type { MediaWriter } from '@/core/media/mediaStore';
import { deleteMediaFiles, lostMedia, mediaFileExists } from '@/core/media/mediaStore';
import { chatTitleForZipEntry, chatTitleFromFileName } from '@/core/parser/chatTitle';
import { mediaKindFromFileName } from '@/core/parser/media';
import { parseChat } from '@/core/parser/parseChat';
import { ChatParseError, type ParsedChat } from '@/core/parser/types';
import { messageKeys } from './keys';
import { SAME_CHAT_MIN_OVERLAP, overlapRatio, planMerge, type MergePlan } from './merge';

export type ImportPhase = 'reading' | 'parsing' | 'saving' | 'media';

export interface ImportProgress {
  phase: ImportPhase;
  /** 0..1 */
  progress: number;
}

export interface ImportedChat {
  chatId: string;
  title: string;
  participants: string[];
  messageCount: number;
  mediaCount: number;
  firstTs: number | null;
  lastTs: number | null;
  /** created = conversa nova; merged = mesclada em uma existente; unchanged = nada novo. */
  outcome: 'created' | 'merged' | 'unchanged';
  /** Mensagens novas acrescentadas na mesclagem. */
  addedMessages: number;
  /** Anexos citados na conversa que não vieram no zip. */
  mediaMissing: number;
  /** Mídias cujo arquivo tinha sumido do aparelho e foram recuperadas deste zip. */
  mediaRestored: number;
  /** A conversa não tem nenhuma mensagem (só avisos de sistema, ou nada). */
  empty: boolean;
  warnings: string[];
}

export interface ImportFileResult {
  status: 'imported' | 'already-imported';
  chats: ImportedChat[];
}

export interface ImportLimits {
  /** Tamanho máximo do .txt da conversa. */
  maxTextBytes: number;
  /** Tamanho máximo de uma mídia descompactada. */
  maxEntryBytes: number;
  /** Razão de compressão acima da qual uma entrada grande é suspeita (zip bomb). */
  maxCompressionRatio: number;
}

export const DEFAULT_LIMITS: ImportLimits = {
  maxTextBytes: 512 * 1024 * 1024,
  maxEntryBytes: 4 * 1024 * 1024 * 1024,
  maxCompressionRatio: 1000,
};

export interface ImportDeps {
  db: AppDB;
  media: MediaWriter;
  locale?: string;
  limits?: ImportLimits;
  now?: () => number;
  newId?: () => string;
}

export class ImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImportError';
  }
}

interface ChatSource {
  text: string;
  title: string | null;
}

const BATCH = 5000;

/**
 * Importa um arquivo (.zip exportado do WhatsApp ou .txt avulso) para o banco local.
 * Usado dentro do Web Worker; não depende de DOM.
 */
export async function importFile(
  file: File,
  deps: ImportDeps,
  onProgress: (p: ImportProgress) => void = () => undefined,
): Promise<ImportFileResult> {
  const { db } = deps;
  const limits = deps.limits ?? DEFAULT_LIMITS;
  const now = deps.now ?? Date.now;
  const newId = deps.newId ?? (() => crypto.randomUUID());

  // Reimportação do mesmo arquivo: nada a fazer.
  const existingChats = await db.chats.toArray();
  const already = existingChats.filter((c) =>
    c.sources.some(
      (s) => s.name === file.name && s.size === file.size && s.lastModified === file.lastModified,
    ),
  );
  if (already.length > 0) {
    // Se o navegador apagou arquivos de mídia, reimportar o mesmo zip os recupera.
    const lost = await Promise.all(already.map((c) => lostMedia(db, c.id)));
    if (lost.every((l) => l.length === 0)) {
      return { status: 'already-imported', chats: already.map((c) => summarize(c, 'unchanged')) };
    }
  }

  onProgress({ phase: 'reading', progress: 0 });
  const isZip = /\.zip$/i.test(file.name);
  let reader: ZipReader<Blob> | null = null;
  const mediaEntries = new Map<string, FileEntry>();
  const sources: ChatSource[] = [];

  try {
    if (isZip) {
      reader = new ZipReader(new BlobReader(file), { useWebWorkers: false });
      const entries = await reader.getEntries().catch(() => {
        throw new ImportError(
          'Não foi possível abrir o arquivo: ele não é um .zip válido ou está corrompido.',
        );
      });
      const files = entries.filter(
        (e): e is FileEntry => !e.directory && !e.filename.startsWith('__MACOSX/'),
      );
      for (const entry of files) {
        const base = entry.filename.split('/').pop() ?? entry.filename;
        if (/\.txt$/i.test(base)) {
          if (entry.uncompressedSize > limits.maxTextBytes) {
            throw new ImportError(`O arquivo de conversa "${base}" é grande demais.`);
          }
          const text = await entry.getData(new TextWriter());
          const title = chatTitleForZipEntry(base, file.name);
          sources.push({ text, title });
        } else {
          mediaEntries.set(base, entry);
        }
      }
      if (sources.length === 0) {
        throw new ImportError('Nenhuma conversa (.txt) encontrada dentro do zip.');
      }
    } else if (/\.txt$/i.test(file.name)) {
      if (file.size > limits.maxTextBytes) throw new ImportError('Arquivo grande demais.');
      sources.push({ text: await file.text(), title: chatTitleFromFileName(file.name) });
    } else {
      throw new ImportError('Formato não suportado. Use .zip ou .txt exportados do WhatsApp.');
    }

    const results: ImportedChat[] = [];
    const share = 1 / sources.length;
    for (const [i, src] of sources.entries()) {
      const base = i * share;
      const result = await importChat(src, file, mediaEntries, {
        ...deps,
        limits,
        now,
        newId,
        onProgress: (p) => onProgress({ phase: p.phase, progress: base + p.progress * share }),
      });
      results.push(result);
    }
    return { status: 'imported', chats: results };
  } catch (err) {
    if (err instanceof ChatParseError) throw new ImportError(err.message);
    throw err;
  } finally {
    await reader?.close().catch(() => undefined);
  }
}

interface ChatDeps extends ImportDeps {
  limits: ImportLimits;
  now: () => number;
  newId: () => string;
  onProgress: (p: ImportProgress) => void;
}

async function importChat(
  src: ChatSource,
  file: File,
  mediaEntries: Map<string, FileEntry>,
  deps: ChatDeps,
): Promise<ImportedChat> {
  const { db, onProgress } = deps;

  onProgress({ phase: 'parsing', progress: 0.05 });
  const parsed = parseChat(src.text, { locale: deps.locale });
  const keys = messageKeys(parsed.messages);
  const incoming: Omit<MessageRecord, 'chatId'>[] = parsed.messages.map((m, i) => ({
    ...m,
    key: keys[i]!,
  }));
  const title = src.title ?? (parsed.participants.join(' & ') || 'Conversa sem nome');

  onProgress({ phase: 'saving', progress: 0.15 });
  const target = await findSameChat(db, title, parsed, incoming);
  const ts = deps.now();

  let chat: ChatRecord;
  let outcome: ImportedChat['outcome'];
  let addedMessages: number;

  if (target) {
    const existing = await db.messages.where('chatId').equals(target.id).sortBy('seq');
    const toKeyed = (m: Omit<MessageRecord, 'chatId'>) => ({ ...m, system: !!m.flags?.system });
    const hasUserMessages = (list: readonly { flags?: { system?: boolean } }[]) =>
      list.some((m) => !m.flags?.system);
    // Exportação vazia nunca apaga mensagens; uma existente vazia é substituída.
    const plan: MergePlan<ReturnType<typeof toKeyed>> = !hasUserMessages(incoming)
      ? { kind: 'keep' }
      : !hasUserMessages(existing)
        ? { kind: 'replace', messages: incoming.map(toKeyed) }
        : planMerge(existing.map(toKeyed), incoming.map(toKeyed));

    let finalMessages: Omit<MessageRecord, 'chatId'>[] | null = null;
    if (plan.kind === 'replace') {
      finalMessages = plan.messages;
      addedMessages = Math.max(0, incoming.length - existing.length);
    } else if (plan.kind === 'union') {
      finalMessages = plan.messages;
      addedMessages = plan.added;
    } else {
      addedMessages = 0;
    }
    outcome = addedMessages > 0 ? 'merged' : 'unchanged';

    const participants = [...new Set([...target.participants, ...parsed.participants])];
    chat = {
      ...target,
      participants,
      isGroup: target.isGroup || parsed.isGroup || participants.length > 2,
      updatedAt: ts,
      warnings: [...new Set([...target.warnings, ...parsed.warnings])],
    };
    if (finalMessages) {
      await writeMessages(db, chat, finalMessages, onProgress);
    }
  } else {
    outcome = 'created';
    addedMessages = incoming.length;
    chat = {
      id: deps.newId(),
      title,
      titleKey: titleKey(title),
      participants: parsed.participants,
      isGroup: parsed.isGroup,
      format: parsed.format,
      dateOrder: parsed.dateOrder,
      dateOrderAmbiguous: parsed.dateOrderAmbiguous,
      messageCount: 0,
      mediaCount: 0,
      firstTs: null,
      lastTs: null,
      sources: [],
      warnings: parsed.warnings,
      createdAt: ts,
      updatedAt: ts,
    };
    await writeMessages(db, chat, incoming, onProgress);
  }

  // Mídias referenciadas pela versão final da conversa.
  const finalMessages = await db.messages.where('chatId').equals(chat.id).toArray();
  const referenced = new Set(
    finalMessages.flatMap((m) => (m.attachment ? [m.attachment.fileName] : [])),
  );
  const {
    missing,
    restored,
    warnings: mediaWarnings,
  } = await saveMedia(chat.id, referenced, mediaEntries, deps);
  await collectUnusedMedia(db, chat.id, referenced);

  // Estatísticas finais + registro da origem (só no fim: se algo falhar no meio,
  // o mesmo arquivo pode ser importado de novo).
  const stats = computeStats(finalMessages);
  chat = {
    ...chat,
    ...stats,
    mediaCount: await db.media.where('chatId').equals(chat.id).count(),
    sources: [
      // Reimportar o mesmo arquivo (ex.: para recuperar mídias) não duplica a origem.
      ...chat.sources.filter(
        (s) =>
          !(s.name === file.name && s.size === file.size && s.lastModified === file.lastModified),
      ),
      {
        name: file.name,
        size: file.size,
        lastModified: file.lastModified,
        importedAt: deps.now(),
      },
    ],
    warnings: [...new Set([...chat.warnings, ...mediaWarnings])],
  };
  await db.chats.put(chat);
  onProgress({ phase: 'media', progress: 1 });

  return {
    ...summarize(chat, outcome),
    addedMessages,
    mediaMissing: missing,
    mediaRestored: restored,
  };
}

/** Procura uma conversa já importada que seja a mesma (outra exportação dela). */
async function findSameChat(
  db: AppDB,
  title: string,
  parsed: ParsedChat,
  incoming: readonly Omit<MessageRecord, 'chatId'>[],
): Promise<ChatRecord | null> {
  const key = titleKey(title);
  const participants = new Set(parsed.participants);
  const candidates = (await db.chats.toArray()).filter((c) => {
    if (c.titleKey === key) return true;
    const shares = c.participants.filter((p) => participants.has(p)).length;
    const rangeOverlap =
      c.firstTs !== null &&
      c.lastTs !== null &&
      parsed.firstTs !== null &&
      parsed.lastTs !== null &&
      c.firstTs <= parsed.lastTs &&
      parsed.firstTs <= c.lastTs;
    return shares > 0 && rangeOverlap;
  });

  const incomingKeyed = incoming.map((m) => ({
    key: m.key,
    ts: m.ts,
    system: !!m.flags?.system,
  }));
  const incomingIsEmpty = incomingKeyed.every((m) => m.system);
  let best: { chat: ChatRecord; ratio: number } | null = null;
  for (const chat of candidates) {
    const msgs = await db.messages.where('chatId').equals(chat.id).toArray();
    const keyed = msgs.map((m) => ({ key: m.key, ts: m.ts, system: !!m.flags?.system }));
    // Exportação vazia (de qualquer um dos lados): não há conteúdo para comparar,
    // então vale o nome da conversa.
    const ratio =
      incomingIsEmpty || keyed.every((m) => m.system)
        ? chat.titleKey === key
          ? 1
          : 0
        : overlapRatio(keyed, incomingKeyed);
    if (ratio >= SAME_CHAT_MIN_OVERLAP && (!best || ratio > best.ratio)) best = { chat, ratio };
  }
  return best?.chat ?? null;
}

async function writeMessages(
  db: AppDB,
  chat: ChatRecord,
  messages: readonly Omit<MessageRecord, 'chatId'>[],
  onProgress: (p: ImportProgress) => void,
): Promise<void> {
  // Copia só os campos persistidos (as mensagens podem trazer campos auxiliares da mesclagem).
  const records: MessageRecord[] = messages.map((m, seq) => {
    const record: MessageRecord = {
      chatId: chat.id,
      seq,
      ts: m.ts,
      author: m.author,
      text: m.text,
      key: m.key,
    };
    if (m.attachment) record.attachment = m.attachment;
    if (m.flags) record.flags = m.flags;
    record.norm = messageSearchText(record);
    return record;
  });

  await db.transaction('rw', db.messages, db.chats, async () => {
    await db.messages.where('chatId').equals(chat.id).delete();
    await db.chats.put(chat);
  });
  for (let i = 0; i < records.length; i += BATCH) {
    await db.messages.bulkPut(records.slice(i, i + BATCH));
    onProgress({
      phase: 'saving',
      progress: 0.15 + 0.1 * Math.min(1, (i + BATCH) / records.length),
    });
  }
}

async function saveMedia(
  chatId: string,
  referenced: ReadonlySet<string>,
  entries: Map<string, FileEntry>,
  deps: ChatDeps,
): Promise<{ missing: number; restored: number; warnings: string[] }> {
  const { db, media, limits, onProgress } = deps;
  const warnings: string[] = [];
  let missing = 0;
  let restored = 0;
  const lostNames = new Set<string>();

  const toSave: FileEntry[] = [];
  for (const name of referenced) {
    const entry = entries.get(name);
    if (!entry) {
      missing++;
      continue;
    }
    const existing = await db.media.get([chatId, name]);
    if (
      existing &&
      existing.size === entry.uncompressedSize &&
      (await mediaFileExists(db, existing))
    ) {
      continue;
    }
    if (existing) lostNames.add(name);

    const ratio = entry.compressedSize > 0 ? entry.uncompressedSize / entry.compressedSize : 1;
    if (
      entry.uncompressedSize > limits.maxEntryBytes ||
      (entry.uncompressedSize > 50 * 1024 * 1024 && ratio > limits.maxCompressionRatio)
    ) {
      warnings.push(`Mídia ignorada por segurança (tamanho suspeito): ${name}`);
      continue;
    }
    toSave.push(entry);
  }

  const totalBytes = toSave.reduce((sum, e) => sum + e.uncompressedSize, 0) || 1;
  let doneBytes = 0;
  const report = (extra: number) =>
    onProgress({
      phase: 'media',
      progress: 0.25 + 0.74 * Math.min(1, (doneBytes + extra) / totalBytes),
    });

  for (const entry of toSave) {
    const fileName = entry.filename.split('/').pop() ?? entry.filename;
    const sink = await media.open(chatId, fileName);
    try {
      await entry.getData(sink.writable, {
        // `progress`/`total` medem os bytes lidos do zip (compactados): usa a fração.
        onprogress: (progress: number, total: number) =>
          report(total > 0 ? (progress / total) * entry.uncompressedSize : 0),
      });
      await sink.commit();
    } catch (err) {
      await sink.abort();
      warnings.push(`Não foi possível ler a mídia: ${fileName}`);
      console.warn('Falha ao extrair mídia', err);
      continue;
    }
    const record: MediaRecord = {
      chatId,
      fileName,
      size: entry.uncompressedSize,
      kind: mediaKindOf(fileName),
      backend: media.backend,
    };
    await db.media.put(record);
    if (lostNames.has(fileName)) restored++;
    doneBytes += entry.uncompressedSize;
    report(0);
  }
  return { missing, restored, warnings };
}

async function collectUnusedMedia(
  db: AppDB,
  chatId: string,
  referenced: ReadonlySet<string>,
): Promise<void> {
  const rows = await db.media.where('chatId').equals(chatId).toArray();
  const unused = rows.filter((r) => !referenced.has(r.fileName)).map((r) => r.fileName);
  if (unused.length === 0) return;
  await db.media.bulkDelete(unused.map((f) => [chatId, f] as [string, string]));
  await deleteMediaFiles(db, chatId, unused);
}

function computeStats(messages: readonly MessageRecord[]) {
  let firstTs: number | null = null;
  let lastTs: number | null = null;
  let last: MessageRecord | undefined;
  for (const m of messages) {
    if (m.ts > 0) {
      firstTs = firstTs === null ? m.ts : Math.min(firstTs, m.ts);
      lastTs = lastTs === null ? m.ts : Math.max(lastTs, m.ts);
    }
    if (!m.flags?.system && (!last || m.seq > last.seq)) last = m;
  }
  return {
    messageCount: messages.length,
    firstTs,
    lastTs,
    lastMessage: last
      ? {
          author: last.author,
          text: last.text.slice(0, 200),
          ...(last.attachment ? { kind: last.attachment.kind } : {}),
        }
      : undefined,
  };
}

function summarize(chat: ChatRecord, outcome: ImportedChat['outcome']): ImportedChat {
  return {
    chatId: chat.id,
    title: chat.title,
    participants: chat.participants,
    messageCount: chat.messageCount,
    mediaCount: chat.mediaCount,
    firstTs: chat.firstTs,
    lastTs: chat.lastTs,
    outcome,
    addedMessages: 0,
    mediaMissing: 0,
    mediaRestored: 0,
    empty: !chat.lastMessage,
    warnings: chat.warnings,
  };
}

const mediaKindOf = (fileName: string) => mediaKindFromFileName(fileName).kind;
