import { ArrowLeft, BarChart3, FileArchive, UserRound } from 'lucide-react';
import { useMemo } from 'react';
import { db, type ChatRecord, type MessageRecord } from '@/core/db';
import { isSelfAlias } from '@/core/import/merge';
import type { MediaKind } from '@/core/parser/types';
import { dayKey, formatDayLabel } from '@/lib/chatUtils';
import { formatDate, formatDateRange, formatCount, plural } from '@/lib/format';
import { ChatAvatar } from './ChatAvatar';

const KIND_LABEL: Record<MediaKind, [string, string]> = {
  image: ['foto', 'fotos'],
  video: ['vídeo', 'vídeos'],
  gif: ['GIF', 'GIFs'],
  sticker: ['figurinha', 'figurinhas'],
  audio: ['áudio', 'áudios'],
  document: ['documento', 'documentos'],
  contact: ['contato', 'contatos'],
  other: ['arquivo', 'arquivos'],
};

/** Informações e estatísticas da conversa + "quem sou eu" só nesta conversa. */
export function ChatInfo({
  chat,
  messages,
  globalMe,
  onClose,
}: {
  chat: ChatRecord;
  messages: MessageRecord[];
  globalMe: string | undefined;
  onClose: () => void;
}) {
  const stats = useMemo(() => computeStats(messages), [messages]);
  const max = Math.max(1, ...stats.byAuthor.map(([, n]) => n));

  return (
    <div className="absolute inset-0 z-20 flex flex-col bg-white dark:bg-panel-dark">
      <header className="flex shrink-0 items-center gap-2 border-b border-slate-200 px-2 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] dark:border-white/10">
        <button
          type="button"
          onClick={onClose}
          className="grid size-10 place-items-center rounded-full hover:bg-slate-100 dark:hover:bg-white/10"
          aria-label="Voltar para a conversa"
        >
          <ArrowLeft className="size-5" aria-hidden />
        </button>
        <h2 className="font-medium">Dados da conversa</h2>
      </header>

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 py-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="flex flex-col items-center text-center">
          <ChatAvatar title={chat.title} isGroup={chat.isGroup} />
          <p className="mt-2 text-lg font-semibold">{chat.title}</p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {chat.isGroup ? 'Grupo' : 'Conversa individual'} ·{' '}
            {formatDateRange(chat.firstTs, chat.lastTs)}
          </p>
        </div>

        <section>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
            <UserRound className="size-4" aria-hidden /> Quem é você nesta conversa?
          </h3>
          <select
            value={chat.me ?? ''}
            onChange={(e) => void db.chats.update(chat.id, { me: e.target.value || undefined })}
            className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-white/15 dark:bg-white/5"
          >
            <option value="">
              Usar a escolha geral{globalMe ? ` (${globalMe})` : ' (não definida)'}
            </option>
            {chat.participants
              .filter((p) => !isSelfAlias(p))
              .map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
          </select>
        </section>

        <section>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
            <BarChart3 className="size-4" aria-hidden /> Estatísticas
          </h3>
          <dl className="mt-2 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
            <Stat label="Mensagens" value={formatCount(stats.total)} />
            <Stat label="Dias com conversa" value={formatCount(stats.activeDays)} />
            <Stat label="Média por dia ativo" value={stats.perDay} />
            {stats.busiest && (
              <Stat
                label="Dia mais movimentado"
                value={`${formatDayLabel(stats.busiest.ts)} (${stats.busiest.count})`}
              />
            )}
            {stats.busiestHour !== null && (
              <Stat label="Horário mais comum" value={`${stats.busiestHour}h`} />
            )}
            <Stat label="Apagadas / editadas" value={`${stats.deleted} / ${stats.edited}`} />
          </dl>

          {stats.byAuthor.length > 0 && (
            <ul className="mt-4 space-y-2">
              {stats.byAuthor.map(([author, n]) => (
                <li key={author} className="text-sm">
                  <div className="flex justify-between gap-2">
                    <span className="truncate">{author}</span>
                    <span className="shrink-0 text-slate-500 tabular-nums">
                      {formatCount(n)} ({Math.round((n / stats.total) * 100)}%)
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                    <div
                      className="h-full rounded-full bg-brand-500"
                      style={{ width: `${(n / max) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}

          {stats.kinds.length > 0 && (
            <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
              {stats.kinds.map(([kind, n]) => plural(n, ...KIND_LABEL[kind])).join(' · ')}
            </p>
          )}
        </section>

        <section>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
            <FileArchive className="size-4" aria-hidden /> Arquivos importados
          </h3>
          <ul className="mt-2 space-y-1 text-sm text-slate-600 dark:text-slate-300">
            {chat.sources.map((s) => (
              <li key={`${s.name}-${s.importedAt}`} className="truncate">
                {s.name}{' '}
                <span className="text-slate-400">· importado em {formatDate(s.importedAt)}</span>
              </li>
            ))}
          </ul>
          {chat.dateOrderAmbiguous && (
            <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
              As datas deste arquivo podiam ser dia/mês ou mês/dia; foi usada a ordem{' '}
              {chat.dateOrder === 'mdy' ? 'mês/dia' : 'dia/mês'}.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-white/5">
      <dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="mt-0.5 font-medium">{value}</dd>
    </div>
  );
}

function computeStats(messages: readonly MessageRecord[]) {
  const authors = new Map<string, number>();
  const days = new Map<string, { ts: number; count: number }>();
  const hours = new Array<number>(24).fill(0);
  const kinds = new Map<MediaKind, number>();
  let total = 0;
  let deleted = 0;
  let edited = 0;

  for (const m of messages) {
    if (m.flags?.system || !m.author) continue;
    total++;
    authors.set(m.author, (authors.get(m.author) ?? 0) + 1);
    if (m.ts > 0) {
      const key = dayKey(m.ts);
      const d = days.get(key) ?? { ts: m.ts, count: 0 };
      d.count++;
      days.set(key, d);
      hours[new Date(m.ts).getHours()]!++;
    }
    if (m.attachment) kinds.set(m.attachment.kind, (kinds.get(m.attachment.kind) ?? 0) + 1);
    if (m.flags?.deleted) deleted++;
    if (m.flags?.edited) edited++;
  }

  let busiest: { ts: number; count: number } | null = null;
  for (const d of days.values()) if (!busiest || d.count > busiest.count) busiest = d;
  const maxHour = Math.max(...hours);

  return {
    total,
    deleted,
    edited,
    activeDays: days.size,
    perDay: days.size
      ? (total / days.size).toLocaleString('pt-BR', { maximumFractionDigits: 1 })
      : '0',
    busiest,
    busiestHour: maxHour > 0 ? hours.indexOf(maxHour) : null,
    byAuthor: [...authors.entries()].sort((a, b) => b[1] - a[1]),
    kinds: [...kinds.entries()].sort((a, b) => b[1] - a[1]),
  };
}
