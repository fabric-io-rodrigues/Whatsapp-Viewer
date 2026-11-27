import { useVirtualizer } from '@tanstack/react-virtual';
import { Dexie } from 'dexie';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowDown, ArrowLeft, Images, MessageSquareOff, Trash2 } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { db, type ChatRecord, type MessageRecord } from '@/core/db';
import { deleteChat } from '@/core/storage';
import { useGlobalMe } from '@/hooks/useMe';
import { formatDayLabel } from '@/lib/chatUtils';
import { formatDateRange, plural } from '@/lib/format';
import { Lightbox, type LightboxItem } from '@/components/media/Lightbox';
import { MediaGallery } from '@/components/media/MediaGallery';
import { ChatAvatar } from './ChatAvatar';
import { MessageBubble } from './MessageBubble';
import { buildRows, type Row } from './rows';

export function ChatView({ chatId }: { chatId: string }) {
  const chat = useLiveQuery(async () => (await db.chats.get(chatId)) ?? null, [chatId]);
  const globalMe = useGlobalMe();
  const messages = useMessages(chatId, chat?.updatedAt);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const lightboxItems = useMemo(() => (messages ? toLightboxItems(messages) : null), [messages]);

  if (chat === null) return <Navigate to="/conversas" replace />;
  if (!chat) return <div className="h-full bg-chat-bg dark:bg-chat-bg-dark" />;

  const me = chat.me ?? globalMe;
  return (
    <div className="relative flex h-full flex-col bg-chat-bg dark:bg-chat-bg-dark">
      <ChatHeader chat={chat} onOpenGallery={() => setGalleryOpen(true)} />
      {!messages ? (
        <div className="flex-1" />
      ) : messages.some((m) => !m.flags?.system) ? (
        <MessageList key={chatId} chat={chat} messages={messages} me={me} />
      ) : (
        <EmptyChat messages={messages} />
      )}
      {galleryOpen && messages && (
        <MediaGallery
          chatId={chatId}
          messages={messages}
          me={me}
          onClose={() => setGalleryOpen(false)}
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

function ChatHeader({ chat, onOpenGallery }: { chat: ChatRecord; onOpenGallery: () => void }) {
  const navigate = useNavigate();
  const subtitle = !chat.lastMessage
    ? 'Sem mensagens'
    : chat.isGroup
      ? chat.participants.join(', ')
      : `${plural(chat.messageCount, 'mensagem', 'mensagens')} · ${formatDateRange(chat.firstTs, chat.lastTs)}`;

  return (
    <header className="flex shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-2 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] sm:px-4 dark:border-white/10 dark:bg-panel-dark">
      <Link
        to="/conversas"
        className="grid size-10 place-items-center rounded-full text-slate-600 hover:bg-slate-100 md:hidden dark:text-slate-300 dark:hover:bg-white/10"
        aria-label="Voltar para a lista de conversas"
      >
        <ArrowLeft className="size-5" aria-hidden />
      </Link>
      <ChatAvatar title={chat.title} isGroup={chat.isGroup} size="sm" />
      <div className="min-w-0 flex-1">
        <h2 className="truncate font-medium">{chat.title}</h2>
        <p className="truncate text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
      </div>
      {chat.mediaCount > 0 && (
        <button
          type="button"
          onClick={onOpenGallery}
          className="grid size-10 place-items-center rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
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
        className="grid size-10 place-items-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-red-600 dark:hover:bg-white/10"
        aria-label="Remover conversa deste dispositivo"
        title="Remover conversa"
      >
        <Trash2 className="size-5" aria-hidden />
      </button>
    </header>
  );
}

function MessageList({
  chat,
  messages,
  me,
}: {
  chat: ChatRecord;
  messages: MessageRecord[];
  me: string | undefined;
}) {
  const parentRef = useRef<HTMLDivElement>(null);
  const rows = useMemo(() => buildRows(messages, me), [messages, me]);
  const [atBottom, setAtBottom] = useState(true);

  // eslint-disable-next-line react-hooks/incompatible-library -- API do TanStack Virtual
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: (i) => (rows[i]?.kind === 'day' ? 44 : 56),
    getItemKey: (i) => rows[i]!.key,
    overscan: 12,
    paddingStart: 8,
    paddingEnd: 12,
  });

  // Abre na mensagem mais recente e continua "grudado" no fim enquanto o usuário
  // estiver lá: as alturas reais (texto, fotos, vídeos) só são conhecidas depois que
  // as linhas são medidas ou as mídias carregam.
  const innerRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const userScrolling = useRef(false);
  useLayoutEffect(() => {
    const el = parentRef.current;
    const inner = innerRef.current;
    if (!el || !inner || rows.length === 0) return;
    // Não usa virtualizer.scrollToIndex aqui: ele reajusta nos quadros seguintes com
    // alturas estimadas e "briga" com as medições reais (fotos carregando).
    el.scrollTop = el.scrollHeight;
    const ro = new ResizeObserver(() => {
      if (stick.current) el.scrollTop = el.scrollHeight;
    });
    ro.observe(inner);

    // Só a interação do usuário decide se continua no fim: os ajustes automáticos de
    // scroll do virtualizador (ao medir linhas) também disparam eventos "scroll".
    const onUserScroll = () => {
      userScrolling.current = true;
    };
    const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
    for (const ev of events) el.addEventListener(ev, onUserScroll, { passive: true });
    return () => {
      ro.disconnect();
      for (const ev of events) el.removeEventListener(ev, onUserScroll);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir a conversa
  }, []);

  const items = virtualizer.getVirtualItems();
  // Data "fixa" no topo: a da primeira linha visível (os itens incluem o overscan,
  // acima da tela). Some quando um separador de dia real está chegando ao topo.
  const offset = virtualizer.scrollOffset ?? 0;
  const firstVisible = items.find((it) => it.end > offset + 8);
  const firstRow = firstVisible ? rows[firstVisible.index] : undefined;
  const separatorNearTop = items.some(
    (it) => rows[it.index]?.kind === 'day' && it.start >= offset - 8 && it.start < offset + 48,
  );
  const stickyTs = firstRow && !separatorNearTop && offset > 0 ? rowTs(firstRow) : undefined;

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={parentRef}
        className="h-full overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]"
        onScroll={(e) => {
          const el = e.currentTarget;
          const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
          if (userScrolling.current) stick.current = distance < 40;
          setAtBottom(distance < 300);
        }}
        role="log"
        aria-label={`Mensagens de ${chat.title}`}
      >
        <div
          ref={innerRef}
          className="relative w-full"
          style={{ height: virtualizer.getTotalSize() }}
        >
          {items.map((item) => {
            const row = rows[item.index]!;
            return (
              <div
                key={item.key}
                data-index={item.index}
                ref={virtualizer.measureElement}
                className="absolute top-0 left-0 w-full"
                style={{ transform: `translateY(${item.start}px)` }}
              >
                {row.kind === 'day' ? (
                  <DaySeparator ts={row.ts} />
                ) : (
                  <MessageBubble
                    message={row.message}
                    mine={row.mine}
                    groupStart={row.groupStart}
                    showAuthor={chat.isGroup && !row.mine}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {stickyTs !== undefined && (
        <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2">
          <DayPill ts={stickyTs} />
        </div>
      )}

      {!atBottom && (
        <button
          type="button"
          onClick={() => {
            const el = parentRef.current;
            if (!el) return;
            stick.current = true;
            userScrolling.current = false;
            el.scrollTop = el.scrollHeight;
          }}
          className="absolute right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] grid size-11 place-items-center rounded-full bg-white text-slate-600 shadow-md hover:bg-slate-50 dark:bg-panel-2-dark dark:text-slate-200"
          aria-label="Ir para a mensagem mais recente"
        >
          <ArrowDown className="size-5" aria-hidden />
        </button>
      )}
    </div>
  );
}

function rowTs(row: Row): number {
  return row.kind === 'day' ? row.ts : row.message.ts;
}

function DaySeparator({ ts }: { ts: number }) {
  return (
    <div className="flex justify-center py-2">
      <DayPill ts={ts} />
    </div>
  );
}

function DayPill({ ts }: { ts: number }) {
  return (
    <span className="rounded-lg bg-white/95 px-3 py-1 text-xs font-medium whitespace-nowrap text-slate-600 shadow-sm dark:bg-panel-2-dark dark:text-slate-300">
      {formatDayLabel(ts)}
    </span>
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
