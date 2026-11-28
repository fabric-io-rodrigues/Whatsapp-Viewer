import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import type { ChatRecord } from '@/core/db';
import { searchInWorker, type SearchResult } from '@/core/import/client';
import type { SearchKind } from '@/core/search';
import { snippet } from '@/core/text';
import { formatListDate } from '@/lib/chatUtils';
import { formatCount } from '@/lib/format';
import { Highlighted } from './FormattedText';

const KIND_TEXT: Record<string, string> = {
  image: '📷 Foto',
  video: '🎥 Vídeo',
  gif: 'GIF',
  sticker: '🏷️ Figurinha',
  audio: '🎤 Áudio',
  document: '📄 Documento',
  contact: '👤 Contato',
  link: '🔗 Link',
};

/** Resultados de mensagens em todas as conversas (busca no worker, com atraso de digitação). */
export function MessageResults({
  query,
  kind,
  chats,
}: {
  query: string;
  kind: SearchKind;
  chats: ChatRecord[];
}) {
  const [state, setState] = useState<{ key: string; result: SearchResult } | null>(null);
  const q = query.trim();
  const key = `${q}|${kind}`;

  useEffect(() => {
    let active = true;
    const t = setTimeout(() => {
      void searchInWorker(q, { kind }, 200).then((result) => {
        if (active) setState({ key, result });
      });
    }, 250);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [q, kind, key]);

  const titles = new Map(chats.map((c) => [c.id, c.title]));
  const result = state?.key === key ? state.result : null;

  return (
    <section
      aria-label="Mensagens encontradas"
      className="border-t border-slate-100 dark:border-white/5"
    >
      <h2 className="flex items-center gap-2 px-4 pt-3 pb-1 text-xs font-semibold tracking-wide text-brand-700 uppercase dark:text-brand-400">
        Mensagens
        {!result && <Loader2 className="size-3.5 animate-spin" aria-label="Buscando" />}
        {result && (
          <span className="font-normal text-slate-500 normal-case">
            {result.total > result.hits.length
              ? `mostrando ${result.hits.length} de ${formatCount(result.total)}`
              : formatCount(result.total)}
          </span>
        )}
      </h2>
      {result?.total === 0 && (
        <p className="px-4 py-4 text-sm text-slate-500">Nenhuma mensagem encontrada.</p>
      )}
      <ul>
        {result?.hits.map((h) => {
          const text = h.text || h.attachmentName || '';
          const snip = q ? snippet(text, q) : null;
          return (
            <li key={`${h.chatId}:${h.seq}`}>
              <Link
                to={`/conversas/${h.chatId}?m=${h.seq}`}
                className="block px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-white/5"
              >
                <div className="flex items-baseline gap-2">
                  <span className="truncate text-sm font-medium">
                    {titles.get(h.chatId) ?? 'Conversa'}
                  </span>
                  <span className="ml-auto shrink-0 text-xs text-slate-500">
                    {formatListDate(h.ts)}
                  </span>
                </div>
                <p className="line-clamp-2 text-sm text-slate-600 dark:text-slate-300">
                  {h.author && <span className="text-slate-500">{h.author}: </span>}
                  {snip ? (
                    <>
                      {snip.before}
                      <Highlighted text={snip.match} query={q} />
                      {snip.after}
                    </>
                  ) : (
                    text || KIND_TEXT[kind] || ''
                  )}
                </p>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
