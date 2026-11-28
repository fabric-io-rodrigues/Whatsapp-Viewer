import { useLiveQuery } from 'dexie-react-hooks';
import { UserRound } from 'lucide-react';
import { db } from '@/core/db';
import { isSelfAlias, suggestMe } from '@/core/import/merge';
import { ME_KEY, setMe } from '@/core/storage';

/**
 * "Quem é você?" — define qual participante aparece à direita (como nas mensagens
 * enviadas). Sugere automaticamente o participante presente em todas as conversas.
 */
export function MePicker() {
  const chats = useLiveQuery(() => db.chats.toArray(), []);
  const saved = useLiveQuery(async () => (await db.kv.get(ME_KEY))?.value as string | undefined);

  if (!chats || chats.length === 0) return null;

  // Participantes ordenados por em quantas conversas aparecem.
  const freq = new Map<string, number>();
  for (const c of chats) {
    for (const p of c.participants) if (!isSelfAlias(p)) freq.set(p, (freq.get(p) ?? 0) + 1);
  }
  const options = [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name]) => name);

  const suggested = suggestMe(chats);
  // "Você" (de algumas ferramentas) já é reconhecido sozinho; não é uma escolha válida.
  const value = saved && !isSelfAlias(saved) ? saved : '';

  return (
    <div className="mt-6 rounded-2xl bg-white p-4 dark:bg-panel-dark">
      <label htmlFor="me-picker" className="flex items-center gap-2 font-medium">
        <UserRound className="size-5 text-brand-600" aria-hidden />
        Quem é você nas conversas?
      </label>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Suas mensagens aparecem à direita, como no WhatsApp.
        {!value && suggested && (
          <>
            {' '}
            Sugestão: <strong>{suggested}</strong> (aparece em todas as conversas).
          </>
        )}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <select
          id="me-picker"
          value={value}
          onChange={(e) => void setMe(e.target.value || null)}
          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 focus-visible:outline-brand-500 dark:border-white/15 dark:bg-white/5"
        >
          <option value="">— Não sei / escolher depois —</option>
          {options.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        {!value && suggested && (
          <button
            type="button"
            onClick={() => void setMe(suggested)}
            className="rounded-lg border border-brand-600 px-3 py-2 text-sm font-medium text-brand-700 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-white/5"
          >
            Usar sugestão
          </button>
        )}
      </div>
    </div>
  );
}
