import { useVirtualizer } from '@tanstack/react-virtual';
import { ArrowDown } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ChatRecord, MessageRecord } from '@/core/db';
import { formatDayLabel } from '@/lib/chatUtils';
import { MessageBubble } from './MessageBubble';
import { buildRows, type Row } from './rows';

/** Pedido para rolar até uma mensagem (nonce permite repetir a mesma). */
export interface FocusRequest {
  seq: number;
  nonce: string;
}

interface Props {
  chat: ChatRecord;
  messages: MessageRecord[];
  me: string | undefined;
  highlight?: string;
  focus: FocusRequest | null;
}

export function MessageList({ chat, messages, me, highlight, focus }: Props) {
  const parentRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const rows = useMemo(() => buildRows(messages, me), [messages, me]);
  const rowIndexBySeq = useMemo(() => {
    const map = new Map<number, number>();
    rows.forEach((r, i) => r.kind === 'message' && map.set(r.message.seq, i));
    return map;
  }, [rows]);
  const [atBottom, setAtBottom] = useState(true);
  const [flashSeq, setFlashSeq] = useState<number | null>(null);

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

  // Abre na mensagem mais recente (ou na mensagem pedida) e continua "grudado" no fim
  // enquanto o usuário estiver lá: as alturas reais (texto, fotos, vídeos) só são
  // conhecidas depois que as linhas são medidas ou as mídias carregam.
  const stick = useRef(focus === null);
  const userScrolling = useRef(false);
  useLayoutEffect(() => {
    const el = parentRef.current;
    const inner = innerRef.current;
    if (!el || !inner || rows.length === 0) return;
    // Não usa virtualizer.scrollToIndex aqui: ele reajusta nos quadros seguintes com
    // alturas estimadas e "briga" com as medições reais (fotos carregando).
    if (stick.current) el.scrollTop = el.scrollHeight;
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

  // Rola até a mensagem pedida (resultado de busca, data, link de outra tela).
  const focusSeq = focus?.seq;
  const focusNonce = focus?.nonce;
  useEffect(() => {
    if (focusSeq === undefined) return;
    const index = rowIndexBySeq.get(focusSeq);
    if (index === undefined) return;
    stick.current = false;
    virtualizer.scrollToIndex(index, { align: 'center' });
    const raf = requestAnimationFrame(() => virtualizer.scrollToIndex(index, { align: 'center' }));
    setFlashSeq(focusSeq);
    const t = setTimeout(() => setFlashSeq(null), 2500);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
  }, [focusSeq, focusNonce, rowIndexBySeq, virtualizer]);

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
                    highlight={highlight}
                    focused={flashSeq === row.message.seq}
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
