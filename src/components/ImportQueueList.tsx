import {
  AlertTriangle,
  CheckCircle2,
  FileArchive,
  FileText,
  Info,
  Loader2,
  XCircle,
  X,
} from 'lucide-react';
import type { ImportedChat } from '@/core/import/client';
import { EMPTY_CHAT_WARNING } from '@/core/parser/parseChat';
import { formatBytes, formatDateRange, plural } from '@/lib/format';
import { useImportQueue, type QueueItem } from '@/state/importQueue';

const PHASE_LABEL: Record<NonNullable<QueueItem['phase']>, string> = {
  reading: 'Lendo arquivo…',
  parsing: 'Lendo conversa…',
  saving: 'Salvando mensagens…',
  media: 'Salvando mídias…',
};

export function ImportQueueList() {
  const items = useImportQueue((s) => s.items);
  const remove = useImportQueue((s) => s.remove);
  if (items.length === 0) return null;

  return (
    <ul className="mt-6 divide-y divide-slate-200 overflow-hidden rounded-2xl bg-white dark:divide-white/10 dark:bg-panel-dark">
      {items.map((item) => (
        <li key={item.id} className="p-4">
          <div className="flex items-start gap-3">
            <StatusIcon item={item} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium" title={item.file.name}>
                {item.file.name}
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {formatBytes(item.file.size)} · <StatusText item={item} />
              </p>
            </div>
            {item.status !== 'processing' && (
              <button
                type="button"
                onClick={() => remove(item.id)}
                className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
                aria-label={`Remover ${item.file.name} da lista`}
              >
                <X className="size-5" aria-hidden />
              </button>
            )}
          </div>

          {(item.status === 'processing' || item.status === 'queued') && (
            <div
              className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"
              role="progressbar"
              aria-label={`Progresso de ${item.file.name}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(item.progress * 100)}
            >
              <div
                className="h-full rounded-full bg-brand-500 transition-[width] duration-200"
                style={{ width: `${Math.round(item.progress * 100)}%` }}
              />
            </div>
          )}

          {item.status === 'error' && (
            <p className="mt-2 text-sm text-red-600 dark:text-red-400">{item.error}</p>
          )}

          {item.result && (
            <ul className="mt-3 space-y-2">
              {item.result.chats.map((chat) => (
                <ChatSummary
                  key={chat.chatId}
                  chat={chat}
                  alreadyImported={item.result?.status === 'already-imported'}
                />
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}

function StatusIcon({ item }: { item: QueueItem }) {
  const cls = 'mt-0.5 size-6 shrink-0';
  switch (item.status) {
    case 'processing':
      return <Loader2 className={`${cls} animate-spin text-brand-600`} aria-hidden />;
    case 'done':
      return <CheckCircle2 className={`${cls} text-brand-600`} aria-hidden />;
    case 'error':
      return <XCircle className={`${cls} text-red-500`} aria-hidden />;
    default:
      return /\.txt$/i.test(item.file.name) ? (
        <FileText className={`${cls} text-slate-400`} aria-hidden />
      ) : (
        <FileArchive className={`${cls} text-slate-400`} aria-hidden />
      );
  }
}

function StatusText({ item }: { item: QueueItem }) {
  switch (item.status) {
    case 'queued':
      return <>na fila</>;
    case 'processing':
      return (
        <>
          {item.phase ? PHASE_LABEL[item.phase] : 'Iniciando…'} {Math.round(item.progress * 100)}%
        </>
      );
    case 'error':
      return <>erro</>;
    case 'done':
      return item.result?.status === 'already-imported' ? <>já importado</> : <>pronto</>;
  }
}

function ChatSummary({ chat, alreadyImported }: { chat: ImportedChat; alreadyImported: boolean }) {
  const badge = alreadyImported
    ? {
        text: 'Já importado',
        cls: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300',
      }
    : chat.empty
      ? {
          text: 'Sem mensagens',
          cls: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300',
        }
      : chat.outcome === 'created'
        ? {
            text: 'Nova',
            cls: 'bg-brand-100 text-brand-900 dark:bg-brand-900/50 dark:text-brand-100',
          }
        : chat.outcome === 'merged'
          ? {
              text: `Mesclada · +${plural(chat.addedMessages, 'mensagem', 'mensagens')}`,
              cls: 'bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-100',
            }
          : {
              text: 'Sem novidades',
              cls: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300',
            };

  return (
    <li className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-white/5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{chat.title}</span>
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${badge.cls}`}>
          {badge.text}
        </span>
      </div>
      {chat.empty ? (
        <p className="mt-1 flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
          <Info className="size-4 shrink-0" aria-hidden />
          Esta exportação não contém mensagens.
        </p>
      ) : (
        <p className="mt-1 text-slate-500 dark:text-slate-400">
          {plural(chat.messageCount, 'mensagem', 'mensagens')} ·{' '}
          {plural(chat.mediaCount, 'mídia', 'mídias')} ·{' '}
          {formatDateRange(chat.firstTs, chat.lastTs)}
        </p>
      )}
      {chat.mediaRestored > 0 && (
        <p className="mt-1 text-brand-700 dark:text-brand-400">
          {plural(chat.mediaRestored, 'mídia recuperada', 'mídias recuperadas')} deste arquivo.
        </p>
      )}
      {chat.mediaMissing > 0 && (
        <p className="mt-1 text-slate-500 dark:text-slate-400">
          {plural(chat.mediaMissing, 'anexo não veio', 'anexos não vieram')} no arquivo (exportação
          sem mídia?).
        </p>
      )}
      {chat.warnings
        .filter((w) => w !== EMPTY_CHAT_WARNING)
        .map((w) => (
          <p key={w} className="mt-1 flex items-start gap-1.5 text-amber-700 dark:text-amber-400">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            {w}
          </p>
        ))}
    </li>
  );
}
