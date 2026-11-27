import { useVirtualizer } from '@tanstack/react-virtual';
import { Dexie } from 'dexie';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowDown, ArrowLeft, Trash2 } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { db, type ChatRecord, type MessageRecord } from '@/core/db';
import { deleteChat } from '@/core/storage';
import { useGlobalMe } from '@/hooks/useMe';
import { formatDayLabel } from '@/lib/chatUtils';
import { formatDateRange, plural } from '@/lib/format';
import { ChatAvatar } from './ChatAvatar';
import { MessageBubble } from './MessageBubble';
import { buildRows, type Row } from './rows';

export function ChatView({ chatId }: { chatId: string }) {
  const chat = useLiveQuery(async () => (await db.chats.get(chatId)) ?? null, [chatId]);
  const globalMe = useGlobalMe();
  const messages = useMessages(chatId, chat?.updatedAt);

  if (chat === null) return <Navigate to="/conversas" replace />;
  if (!chat) return <div className="h-full bg-chat-bg dark:bg-chat-bg-dark" />;

  const me = chat.me ?? globalMe;
  return (
    <div className="flex h-full flex-col bg-chat-bg dark:bg-chat-bg-dark">
      <ChatHeader chat={chat} />
      {messages ? (
        <MessageList key={chatId} chat={chat} messages={messages} me={me} />
      ) : (
        <div className="flex-1" />
      )}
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

function ChatHeader({ chat }: { chat: ChatRecord }) {
  const navigate = useNavigate();
  const subtitle = chat.isGroup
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

  // Abre na mensagem mais recente. As alturas reais só são conhecidas depois que as
  // linhas são medidas, então mantém o scroll no fim por alguns quadros (até o usuário
  // rolar ou a altura total estabilizar).
  useLayoutEffect(() => {
    const el = parentRef.current;
    if (!el || rows.length === 0) return;
    virtualizer.scrollToIndex(rows.length - 1, { align: 'end' });

    let raf = 0;
    let frames = 0;
    let stable = 0;
    let lastHeight = -1;
    let userScrolled = false;
    const stop = () => (userScrolled = true);
    el.addEventListener('wheel', stop, { passive: true });
    el.addEventListener('touchstart', stop, { passive: true });
    el.addEventListener('keydown', stop);

    const tick = () => {
      if (userScrolled) return;
      el.scrollTop = el.scrollHeight;
      stable = el.scrollHeight === lastHeight ? stable + 1 : 0;
      lastHeight = el.scrollHeight;
      if (++frames < 60 && stable < 5) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('wheel', stop);
      el.removeEventListener('touchstart', stop);
      el.removeEventListener('keydown', stop);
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
          setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 300);
        }}
        role="log"
        aria-label={`Mensagens de ${chat.title}`}
      >
        <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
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
          onClick={() => virtualizer.scrollToIndex(rows.length - 1, { align: 'end' })}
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
    <span className="rounded-lg bg-white/95 px-3 py-1 text-xs font-medium text-slate-600 shadow-sm dark:bg-panel-2-dark dark:text-slate-300">
      {formatDayLabel(ts)}
    </span>
  );
}
