import { Dexie } from 'dexie';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, Images, MessageSquareOff, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { Lightbox, type LightboxItem } from '@/components/media/Lightbox';
import { MediaGallery } from '@/components/media/MediaGallery';
import { db, type ChatRecord, type MessageRecord } from '@/core/db';
import { matchesMessage } from '@/core/search';
import { deleteChat } from '@/core/storage';
import { searchKey } from '@/core/text';
import { useGlobalMe } from '@/hooks/useMe';
import { dayKey } from '@/lib/chatUtils';
import { formatDateRange, plural } from '@/lib/format';
import { ChatAvatar } from './ChatAvatar';
import { ChatInfo } from './ChatInfo';
import { ChatSearchBar } from './ChatSearchBar';
import { MessageBubble } from './MessageBubble';
import { MessageList, type FocusRequest } from './MessageList';

type Panel = 'none' | 'gallery' | 'info';

export function ChatView({ chatId, initialSeq }: { chatId: string; initialSeq?: number }) {
  const chat = useLiveQuery(async () => (await db.chats.get(chatId)) ?? null, [chatId]);
  const globalMe = useGlobalMe();
  const messages = useMessages(chatId, chat?.updatedAt);
  const [panel, setPanel] = useState<Panel>('none');
  // Foco "manual": mensagem do link (?m=) ou data escolhida.
  const [manualFocus, setManualFocus] = useState<FocusRequest | null>(
    initialSeq !== undefined ? { seq: initialSeq, nonce: 'link' } : null,
  );
  /** pick = índice do resultado escolhido (null = o mais recente). */
  const [search, setSearch] = useState<{
    query: string;
    author: string;
    pick: number | null;
  } | null>(null);
  const [focusSource, setFocusSource] = useState<'search' | 'manual'>('manual');
  const lightboxItems = useMemo(() => (messages ? toLightboxItems(messages) : null), [messages]);

  // Resultados da busca na conversa (do mais antigo para o mais recente).
  const query = search?.query.trim() ?? '';
  const author = search?.author ?? '';
  const matches = useMemo(() => {
    if (!messages || (!query && !author)) return [];
    const q = searchKey(query);
    return messages.filter((m) => matchesMessage(m, q, { author })).map((m) => m.seq);
  }, [messages, query, author]);
  const current =
    matches.length === 0 ? -1 : Math.min(search?.pick ?? matches.length - 1, matches.length - 1);
  const searchFocus: FocusRequest | null =
    current >= 0 ? { seq: matches[current]!, nonce: `${query}|${author}|${current}` } : null;
  const focus = focusSource === 'search' && searchFocus ? searchFocus : manualFocus;

  if (chat === null) return <Navigate to="/conversas" replace />;
  if (!chat) return <div className="h-full bg-chat-bg dark:bg-chat-bg-dark" />;

  const me = chat.me ?? globalMe;
  const updateSearch = (patch: Partial<{ query: string; author: string; pick: number | null }>) => {
    setFocusSource('search');
    setSearch((s) => (s ? { ...s, ...patch } : s));
  };
  const hasMessages = !!messages && messages.some((m) => !m.flags?.system);

  return (
    <div className="relative flex h-full flex-col bg-chat-bg dark:bg-chat-bg-dark">
      <ChatHeader
        chat={chat}
        onOpenGallery={() => setPanel('gallery')}
        onOpenInfo={() => setPanel('info')}
        onSearch={hasMessages ? () => setSearch({ query: '', author: '', pick: null }) : undefined}
      />
      {search && messages && (
        <ChatSearchBar
          query={search.query}
          onQuery={(q) => updateSearch({ query: q, pick: null })}
          author={search.author}
          onAuthor={(a) => updateSearch({ author: a, pick: null })}
          participants={chat.participants}
          current={current >= 0 ? matches.length - current : 0}
          total={matches.length}
          onOlder={() => current > 0 && updateSearch({ pick: current - 1 })}
          onNewer={() =>
            current >= 0 && updateSearch({ pick: Math.min(matches.length - 1, current + 1) })
          }
          onDate={(dayStart) => {
            const target = messages.find((m) => !m.flags?.system && m.ts >= dayStart);
            const seq = target?.seq ?? messages.at(-1)?.seq;
            if (seq === undefined) return;
            setFocusSource('manual');
            setManualFocus({ seq, nonce: `data:${dayStart}:${Date.now()}` });
          }}
          minDate={chat.firstTs ? dayKey(chat.firstTs) : undefined}
          maxDate={chat.lastTs ? dayKey(chat.lastTs) : undefined}
          onClose={() => setSearch(null)}
        />
      )}
      {!messages ? (
        <div className="flex-1" />
      ) : hasMessages ? (
        <MessageList
          key={chatId}
          chat={chat}
          messages={messages}
          me={me}
          highlight={query || undefined}
          focus={focus}
        />
      ) : (
        <EmptyChat messages={messages} />
      )}
      {panel === 'gallery' && messages && (
        <MediaGallery
          chatId={chatId}
          messages={messages}
          me={me}
          onClose={() => setPanel('none')}
        />
      )}
      {panel === 'info' && messages && (
        <ChatInfo
          chat={chat}
          messages={messages}
          globalMe={globalMe}
          onClose={() => setPanel('none')}
        />
      )}
      {lightboxItems && <Lightbox chatId={chatId} items={lightboxItems} />}
    </div>
  );
}

/** Exportação sem mensagens: mostra os avisos de sistema (se houver) e uma explicação. */
function EmptyChat({ messages }: { messages: MessageRecord[] }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-3 overflow-y-auto px-4 py-6">
      {messages.map((m) => (
        <MessageBubble key={m.seq} message={m} mine={false} groupStart showAuthor={false} />
      ))}
      <div className="mt-6 max-w-sm text-center text-slate-500 dark:text-slate-400">
        <MessageSquareOff className="mx-auto size-10 opacity-60" aria-hidden />
        <p className="mt-2 font-medium text-slate-700 dark:text-slate-200">Nenhuma mensagem</p>
        <p className="mt-1 text-sm">
          O arquivo exportado desta conversa não contém mensagens. Se ela tiver mensagens no
          celular, exporte de novo e importe aqui: a conversa será atualizada.
        </p>
      </div>
    </div>
  );
}

/** Carrega as mensagens da conversa (recarrega quando a conversa é atualizada). */
function useMessages(chatId: string, version: number | undefined) {
  const [state, setState] = useState<{ id: string; messages: MessageRecord[] } | null>(null);
  useEffect(() => {
    let cancelled = false;
    void db.messages
      .where('[chatId+seq]')
      .between([chatId, Dexie.minKey], [chatId, Dexie.maxKey])
      .toArray()
      .then((messages) => {
        if (!cancelled) setState({ id: chatId, messages });
      });
    return () => {
      cancelled = true;
    };
  }, [chatId, version]);
  return state?.id === chatId ? state.messages : null;
}

function ChatHeader({
  chat,
  onOpenGallery,
  onOpenInfo,
  onSearch,
}: {
  chat: ChatRecord;
  onOpenGallery: () => void;
  onOpenInfo: () => void;
  onSearch?: () => void;
}) {
  const navigate = useNavigate();
  const subtitle = !chat.lastMessage
    ? 'Sem mensagens'
    : chat.isGroup
      ? chat.participants.join(', ')
      : `${plural(chat.messageCount, 'mensagem', 'mensagens')} · ${formatDateRange(chat.firstTs, chat.lastTs)}`;
  const iconBtn =
    'grid size-10 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10';

  return (
    <header className="flex shrink-0 items-center gap-1 border-b border-slate-200 bg-white px-2 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] sm:gap-2 sm:px-4 dark:border-white/10 dark:bg-panel-dark">
      <Link
        to="/conversas"
        className={`${iconBtn} md:hidden`}
        aria-label="Voltar para a lista de conversas"
      >
        <ArrowLeft className="size-5" aria-hidden />
      </Link>
      <button
        type="button"
        onClick={onOpenInfo}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-1 py-0.5 text-left hover:bg-slate-50 dark:hover:bg-white/5"
        aria-label={`Dados da conversa ${chat.title}`}
      >
        <ChatAvatar title={chat.title} isGroup={chat.isGroup} size="sm" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{chat.title}</span>
          <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
            {subtitle}
          </span>
        </span>
      </button>
      {onSearch && (
        <button
          type="button"
          onClick={onSearch}
          className={iconBtn}
          aria-label="Buscar nesta conversa"
          title="Buscar"
        >
          <Search className="size-5" aria-hidden />
        </button>
      )}
      {chat.mediaCount > 0 && (
        <button
          type="button"
          onClick={onOpenGallery}
          className={iconBtn}
          aria-label="Mídia, documentos e links"
          title="Mídia, documentos e links"
        >
          <Images className="size-5" aria-hidden />
        </button>
      )}
      <button
        type="button"
        onClick={() => {
          if (confirm(`Remover a conversa "${chat.title}" deste dispositivo?`)) {
            void deleteChat(chat.id).then(() => navigate('/conversas'));
          }
        }}
        className={`${iconBtn} hover:text-red-600`}
        aria-label="Remover conversa deste dispositivo"
        title="Remover conversa"
      >
        <Trash2 className="size-5" aria-hidden />
      </button>
    </header>
  );
}

/** Fotos, vídeos e GIFs da conversa, em ordem, para navegar em tela cheia. */
function toLightboxItems(messages: readonly MessageRecord[]): LightboxItem[] {
  const items: LightboxItem[] = [];
  for (const m of messages) {
    const kind = m.attachment?.kind;
    if (kind === 'image' || kind === 'video' || kind === 'gif') {
      items.push({
        fileName: m.attachment!.fileName,
        kind,
        ts: m.ts,
        author: m.author,
        caption: m.text,
      });
    }
  }
  return items;
}
