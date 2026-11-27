import { hash53 } from '@/core/import/keys';

/** Cores de nome de autor em grupos (classes literais para o Tailwind encontrá-las). */
const AUTHOR_COLORS = [
  'text-rose-600 dark:text-rose-400',
  'text-orange-600 dark:text-orange-400',
  'text-amber-700 dark:text-amber-400',
  'text-lime-700 dark:text-lime-400',
  'text-emerald-600 dark:text-emerald-400',
  'text-teal-600 dark:text-teal-400',
  'text-cyan-700 dark:text-cyan-400',
  'text-sky-600 dark:text-sky-400',
  'text-indigo-600 dark:text-indigo-400',
  'text-violet-600 dark:text-violet-400',
  'text-fuchsia-600 dark:text-fuchsia-400',
  'text-pink-600 dark:text-pink-400',
] as const;

export function authorColor(name: string): string {
  return AUTHOR_COLORS[hash53(name) % AUTHOR_COLORS.length]!;
}

export function initials(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .split(/\s+/)
    .filter(Boolean);
  const letters = (words[0]?.[0] ?? '') + (words.length > 1 ? (words.at(-1)?.[0] ?? '') : '');
  return letters.toUpperCase() || '?';
}

/** Chave do dia local (AAAA-MM-DD) para agrupar mensagens. */
export function dayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

const DAY = 86_400_000;

/** Rótulo do separador de data: "Hoje", "Ontem" ou "3 de fevereiro de 2026". */
export function formatDayLabel(ts: number, now = Date.now(), locale = 'pt-BR'): string {
  const diff = Math.round((startOfDay(now) - startOfDay(ts)) / DAY);
  if (diff === 0) return 'Hoje';
  if (diff === 1) return 'Ontem';
  return new Date(ts).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/** Data na lista de conversas: hora (hoje), "Ontem", dia da semana ou dd/mm/aaaa. */
export function formatListDate(ts: number | null, now = Date.now(), locale = 'pt-BR'): string {
  if (ts === null) return '';
  const diff = Math.round((startOfDay(now) - startOfDay(ts)) / DAY);
  if (diff === 0) return formatTime(ts, locale);
  if (diff === 1) return 'Ontem';
  if (diff > 1 && diff < 7) return new Date(ts).toLocaleDateString(locale, { weekday: 'long' });
  return new Date(ts).toLocaleDateString(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatTime(ts: number, locale = 'pt-BR'): string {
  return new Date(ts).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
}

/** Normaliza para busca: minúsculas, sem acentos. */
export function searchKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}
