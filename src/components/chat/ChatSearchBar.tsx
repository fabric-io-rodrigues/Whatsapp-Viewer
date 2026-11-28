import { CalendarDays, ChevronDown, ChevronUp, Search, X } from 'lucide-react';
import { useEffect, useRef } from 'react';

interface Props {
  query: string;
  onQuery: (q: string) => void;
  author: string;
  onAuthor: (a: string) => void;
  participants: string[];
  /** Posição atual (1 = mais recente) e total de resultados. */
  current: number;
  total: number;
  onOlder: () => void;
  onNewer: () => void;
  onDate: (dayStart: number) => void;
  minDate?: string;
  maxDate?: string;
  onClose: () => void;
}

/** Barra de busca dentro da conversa: termo, autor, navegação entre resultados e data. */
export function ChatSearchBar(props: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => inputRef.current?.focus(), []);
  const searching = props.query.trim() !== '' || props.author !== '';

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-2 py-2 sm:px-4 dark:border-white/10 dark:bg-panel-dark">
      <label className="relative min-w-0 flex-1 basis-48">
        <span className="sr-only">Buscar nesta conversa</span>
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
          aria-hidden
        />
        <input
          ref={inputRef}
          type="search"
          value={props.query}
          onChange={(e) => props.onQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (e.shiftKey) props.onNewer();
              else props.onOlder();
            } else if (e.key === 'Escape') props.onClose();
          }}
          placeholder="Buscar nesta conversa"
          className="w-full rounded-lg bg-slate-100 py-2 pr-3 pl-9 text-sm outline-none focus:ring-2 focus:ring-brand-500 dark:bg-panel-2-dark"
        />
      </label>

      {props.participants.length > 1 && (
        <select
          value={props.author}
          onChange={(e) => props.onAuthor(e.target.value)}
          className="max-w-40 rounded-lg bg-slate-100 px-2 py-2 text-sm dark:bg-panel-2-dark"
          aria-label="Filtrar por autor"
        >
          <option value="">Todos</option>
          {props.participants.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      )}

      <div className="flex items-center gap-1">
        <span
          className="min-w-16 text-center text-xs text-slate-500 tabular-nums dark:text-slate-400"
          aria-live="polite"
        >
          {searching ? (props.total > 0 ? `${props.current} de ${props.total}` : 'nenhum') : ''}
        </span>
        <button
          type="button"
          onClick={props.onOlder}
          disabled={props.total === 0}
          className="grid size-9 place-items-center rounded-full hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-white/10"
          aria-label="Resultado anterior (mais antigo)"
        >
          <ChevronUp className="size-5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={props.onNewer}
          disabled={props.total === 0}
          className="grid size-9 place-items-center rounded-full hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-white/10"
          aria-label="Próximo resultado (mais recente)"
        >
          <ChevronDown className="size-5" aria-hidden />
        </button>
        <label
          className="relative grid size-9 cursor-pointer place-items-center rounded-full hover:bg-slate-100 dark:hover:bg-white/10"
          title="Ir para data"
        >
          <CalendarDays className="size-5" aria-hidden />
          <span className="sr-only">Ir para data</span>
          <input
            type="date"
            min={props.minDate}
            max={props.maxDate}
            onChange={(e) => {
              const [y, m, d] = e.target.value.split('-').map(Number);
              if (y && m && d) props.onDate(new Date(y, m - 1, d).getTime());
            }}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
        <button
          type="button"
          onClick={props.onClose}
          className="grid size-9 place-items-center rounded-full hover:bg-slate-100 dark:hover:bg-white/10"
          aria-label="Fechar busca"
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>
    </div>
  );
}
