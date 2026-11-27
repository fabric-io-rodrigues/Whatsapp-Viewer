import { useLiveQuery } from 'dexie-react-hooks';
import { HardDrive, Plus, Trash2, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router';
import { db, type ChatRecord } from '@/core/db';
import {
  clearAllData,
  deleteChat,
  getStorageUsage,
  ME_KEY,
  type StorageUsage,
} from '@/core/storage';
import { formatBytes, formatDateRange, plural } from '@/lib/format';

const KIND_LABEL: Record<string, string> = {
  image: '📷 Foto',
  sticker: 'Figurinha',
  audio: '🎤 Áudio',
  video: '🎥 Vídeo',
  gif: 'GIF',
  document: '📄 Documento',
  contact: '👤 Contato',
};

/**
 * Lista de conversas importadas (provisória — o visualizador completo vem na Etapa 3).
 */
export function ChatsPage() {
  // Ordena em memória: o índice do IndexedDB ignora registros com lastTs nulo.
  const chats = useLiveQuery(
    async () => (await db.chats.toArray()).sort((a, b) => (b.lastTs ?? 0) - (a.lastTs ?? 0)),
    [],
  );
  const me = useLiveQuery(async () => (await db.kv.get(ME_KEY))?.value as string | undefined);
  const [usage, setUsage] = useState<StorageUsage | null>(null);
  const chatCount = chats?.length ?? 0;

  useEffect(() => {
    void getStorageUsage().then(setUsage);
  }, [chatCount]);

  if (chats === undefined) return null;
  if (chats.length === 0) return <Navigate to="/importar" replace />;

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Conversas</h1>
        <Link
          to="/importar"
          className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          <Plus className="size-4" aria-hidden /> Adicionar
        </Link>
      </div>

      <ul className="mt-6 divide-y divide-slate-200 overflow-hidden rounded-2xl bg-white dark:divide-white/10 dark:bg-panel-dark">
        {chats.map((chat) => (
          <ChatRow key={chat.id} chat={chat} me={me} />
        ))}
      </ul>

      <section className="mt-8 rounded-2xl border border-slate-200 p-4 text-sm dark:border-white/10">
        <h2 className="flex items-center gap-2 font-medium">
          <HardDrive className="size-4" aria-hidden /> Armazenamento neste dispositivo
        </h2>
        {usage && (
          <p className="mt-1 text-slate-500 dark:text-slate-400">
            {formatBytes(usage.usage)} usados de {formatBytes(usage.quota)} disponíveis
            {usage.persisted ? ' · protegido contra limpeza automática' : ''}.
          </p>
        )}
        <button
          type="button"
          onClick={() => {
            if (
              confirm(
                'Apagar todas as conversas e mídias guardadas neste navegador? Os arquivos .zip originais não são afetados.',
              )
            ) {
              void clearAllData();
            }
          }}
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-red-300 px-3 py-2 font-medium text-red-700 hover:bg-red-50 dark:border-red-500/40 dark:text-red-400 dark:hover:bg-red-500/10"
        >
          <Trash2 className="size-4" aria-hidden /> Apagar tudo
        </button>
      </section>
    </div>
  );
}

function ChatRow({ chat, me }: { chat: ChatRecord; me: string | undefined }) {
  const last = chat.lastMessage;
  let preview = '';
  if (last) {
    const prefix =
      me && last.author === me ? 'Você: ' : chat.isGroup && last.author ? `${last.author}: ` : '';
    const body = last.text || (last.kind ? (KIND_LABEL[last.kind] ?? 'Anexo') : '');
    preview = prefix + body;
  }

  return (
    <li className="flex items-start gap-3 p-4">
      <div
        className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-100 font-semibold text-brand-900 dark:bg-brand-900/50 dark:text-brand-100"
        aria-hidden
      >
        {chat.isGroup ? <Users className="size-5" /> : initials(chat.title)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <p className="truncate font-medium">{chat.title}</p>
        </div>
        <p className="truncate text-sm text-slate-500 dark:text-slate-400">{preview}</p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {plural(chat.messageCount, 'mensagem', 'mensagens')} ·{' '}
          {plural(chat.mediaCount, 'mídia', 'mídias')} ·{' '}
          {formatDateRange(chat.firstTs, chat.lastTs)}
        </p>
      </div>
      <button
        type="button"
        onClick={() => {
          if (confirm(`Remover a conversa "${chat.title}" deste dispositivo?`)) {
            void deleteChat(chat.id);
          }
        }}
        className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-red-600 dark:hover:bg-white/10"
        aria-label={`Remover a conversa ${chat.title}`}
      >
        <Trash2 className="size-4" aria-hidden />
      </button>
    </li>
  );
}

function initials(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .split(/\s+/)
    .filter(Boolean);
  const letters = (words[0]?.[0] ?? '') + (words.length > 1 ? (words.at(-1)?.[0] ?? '') : '');
  return letters.toUpperCase() || '?';
}
