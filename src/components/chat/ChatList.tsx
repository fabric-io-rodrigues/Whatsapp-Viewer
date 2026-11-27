import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Search, Settings, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, NavLink } from 'react-router';
import { db, type ChatRecord } from '@/core/db';
import { useGlobalMe } from '@/hooks/useMe';
import { formatListDate, searchKey } from '@/lib/chatUtils';
import { ChatAvatar } from './ChatAvatar';

const KIND_LABEL: Record<string, string> = {
  image: '📷 Foto',
  sticker: '🏷️ Figurinha',
  audio: '🎤 Áudio',
  video: '🎥 Vídeo',
  gif: 'GIF',
  document: '📄 Documento',
  contact: '👤 Contato',
};

/** Coluna com todas as conversas (de todos os zips importados). */
export function ChatList() {
  const chats = useLiveQuery(
    async () => (await db.chats.toArray()).sort((a, b) => (b.lastTs ?? 0) - (a.lastTs ?? 0)),
    [],
  );
  const me = useGlobalMe();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    if (!chats) return [];
    const q = searchKey(query.trim());
    if (!q) return chats;
    return chats.filter(
      (c) => searchKey(c.title).includes(q) || c.participants.some((p) => searchKey(p).includes(q)),
    );
  }, [chats, query]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 px-4 pt-4 pb-2">
        <h1 className="text-xl font-bold tracking-tight">Conversas</h1>
        <Link
          to="/configuracoes"
          className="ml-auto grid size-9 place-items-center rounded-full text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
          aria-label="Configurações e armazenamento"
          title="Configurações e armazenamento"
        >
          <Settings className="size-5" aria-hidden />
        </Link>
        <Link
          to="/importar"
          className="grid size-9 place-items-center rounded-full bg-brand-600 text-white hover:bg-brand-700"
          aria-label="Adicionar conversas"
          title="Adicionar conversas"
        >
          <Plus className="size-5" aria-hidden />
        </Link>
      </div>

      <div className="px-4 pb-2">
        <label className="relative block">
          <span className="sr-only">Buscar conversa</span>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
            aria-hidden
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar conversa"
            className="w-full rounded-lg bg-slate-100 py-2 pr-8 pl-9 text-sm outline-none focus:ring-2 focus:ring-brand-500 dark:bg-panel-2-dark"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute top-1/2 right-2 -translate-y-1/2 text-slate-400"
              aria-label="Limpar busca"
            >
              <X className="size-4" aria-hidden />
            </button>
          )}
        </label>
      </div>

      <nav
        aria-label="Lista de conversas"
        className="min-h-0 flex-1 overflow-y-auto pb-[env(safe-area-inset-bottom)]"
      >
        {chats && filtered.length === 0 && (
          <p className="px-4 py-8 text-center text-sm text-slate-500">
            Nenhuma conversa encontrada.
          </p>
        )}
        <ul>
          {filtered.map((chat) => (
            <li key={chat.id}>
              <ChatListItem chat={chat} me={me} />
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

function ChatListItem({ chat, me }: { chat: ChatRecord; me: string | undefined }) {
  const owner = chat.me ?? me;
  const last = chat.lastMessage;
  let preview = 'Nenhuma mensagem';
  if (last) {
    const prefix =
      owner && last.author === owner
        ? 'Você: '
        : chat.isGroup && last.author
          ? `${last.author}: `
          : '';
    preview = prefix + (last.text || (last.kind ? (KIND_LABEL[last.kind] ?? 'Anexo') : ''));
  }

  return (
    <NavLink
      to={`/conversas/${chat.id}`}
      className={({ isActive }) =>
        `flex items-center gap-3 px-4 py-3 hover:bg-slate-100 dark:hover:bg-white/5 ${
          isActive ? 'bg-slate-100 dark:bg-panel-2-dark' : ''
        }`
      }
    >
      <ChatAvatar title={chat.title} isGroup={chat.isGroup} />
      <div className="min-w-0 flex-1 border-b border-slate-100 pb-3 dark:border-white/5">
        <div className="flex items-baseline gap-2">
          <p className="truncate font-medium">{chat.title}</p>
          <span className="ml-auto shrink-0 text-xs text-slate-500 dark:text-slate-400">
            {formatListDate(chat.lastTs)}
          </span>
        </div>
        <p className="truncate text-sm text-slate-500 dark:text-slate-400">{preview}</p>
      </div>
    </NavLink>
  );
}
