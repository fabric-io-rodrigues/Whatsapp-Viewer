import { normalizeSpaces } from './normalize';
import type { DateOrder } from './types';

type Triple = [number, number, number];

export function splitDate(date: string): Triple | null {
  const parts = date.split(/[./-]/);
  if (parts.length !== 3) return null;
  const nums = parts.map((p) => Number.parseInt(p, 10));
  if (nums.some((n) => !Number.isFinite(n))) return null;
  return nums as Triple;
}

/** Converte data + hora em epoch ms (fuso local). Retorna NaN se inválida. */
export function toTimestamp(date: string, time: string, order: DateOrder): number {
  const parts = splitDate(date);
  if (!parts) return Number.NaN;

  let year: number;
  let month: number;
  let day: number;
  if (order === 'ymd') [year, month, day] = parts;
  else if (order === 'mdy') [month, day, year] = parts;
  else [day, month, year] = parts;
  if (year < 100) year += 2000;

  const t = parseTime(time);
  if (!t) return Number.NaN;
  if (month < 1 || month > 12 || day < 1 || day > 31) return Number.NaN;

  const d = new Date(year, month - 1, day, t.hours, t.minutes, t.seconds);
  // Rejeita datas que "transbordam" (ex.: 31/02).
  if (d.getMonth() !== month - 1) return Number.NaN;
  return d.getTime();
}

export function parseTime(
  time: string,
): { hours: number; minutes: number; seconds: number } | null {
  const m = /^(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*(?:([AaPp])\.?\s?[Mm]\.?)?$/.exec(
    normalizeSpaces(time).trim(),
  );
  if (!m) return null;
  let hours = Number(m[1]);
  const minutes = Number(m[2]);
  const seconds = m[3] ? Number(m[3]) : 0;
  const meridiem = m[4]?.toLowerCase();
  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    if (meridiem === 'a') hours = hours === 12 ? 0 : hours;
    else hours = hours === 12 ? 12 : hours + 12;
  }
  if (hours > 23 || minutes > 59 || seconds > 59) return null;
  return { hours, minutes, seconds };
}

/** Idiomas que usam mês/dia/ano por padrão. */
const MDY_LOCALES = /^en-(US|PH|CA)$|^en$/i;

export interface DateOrderResult {
  order: DateOrder;
  ambiguous: boolean;
}

/**
 * Descobre se as datas são dd/mm, mm/dd ou aaaa-mm-dd.
 *
 * 1. Ano com 4 dígitos no início → ymd.
 * 2. Algum 1º campo > 12 → dmy; algum 2º campo > 12 → mdy.
 * 3. Ambíguo: escolhe a ordem em que as datas ficam mais "em sequência" (menos voltas no tempo).
 * 4. Empate: usa o idioma informado (padrão dmy).
 */
export function detectDateOrder(
  entries: readonly { date: string; time: string }[],
  locale?: string,
): DateOrderResult {
  let firstOver12 = false;
  let secondOver12 = false;
  let yearFirst = false;

  for (const { date } of entries) {
    const p = splitDate(date);
    if (!p) continue;
    if (date.split(/[./-]/)[0]!.length === 4) yearFirst = true;
    if (p[0] > 12) firstOver12 = true;
    if (p[1] > 12) secondOver12 = true;
  }

  if (yearFirst) return { order: 'ymd', ambiguous: false };
  if (firstOver12 && !secondOver12) return { order: 'dmy', ambiguous: false };
  if (secondOver12 && !firstOver12) return { order: 'mdy', ambiguous: false };

  const dmyJumps = countBackwardJumps(entries, 'dmy');
  const mdyJumps = countBackwardJumps(entries, 'mdy');
  if (dmyJumps !== mdyJumps) {
    return { order: dmyJumps < mdyJumps ? 'dmy' : 'mdy', ambiguous: true };
  }
  return { order: locale && MDY_LOCALES.test(locale) ? 'mdy' : 'dmy', ambiguous: true };
}

/** Conta quantas vezes a data (sem hora) volta para trás, considerando a ordem dada. */
function countBackwardJumps(
  entries: readonly { date: string; time: string }[],
  order: DateOrder,
): number {
  let jumps = 0;
  let prev = -Infinity;
  for (const { date } of entries) {
    const ts = toTimestamp(date, '00:00', order);
    if (Number.isNaN(ts)) {
      jumps++;
      continue;
    }
    if (ts < prev) jumps++;
    prev = ts;
  }
  return jumps;
}
