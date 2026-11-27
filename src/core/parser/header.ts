import type { ExportFormat } from './types';

/** Data com 3 campos numéricos: 27/11/2026, 11/27/26, 27.11.26, 2026-11-27. */
const DATE = String.raw`\d{1,4}[./-]\d{1,2}[./-]\d{1,4}`;

/** Hora: 17:51, 17:51:03, 5:51 PM, 5:51\u202fp. m., 17.51 */
const TIME = String.raw`\d{1,2}[:.]\d{2}(?:[:.]\d{2})?(?:[\s\u00a0\u202f]*[AaPp]\.?\s?[Mm]\.?)?`;

/** iOS: "[27/11/2026, 17:51:03] Autor: texto" (pode começar com LRM). */
const IOS_HEADER = new RegExp(String.raw`^\u200e?\[(${DATE}),?\s(${TIME})\]\s(.*)$`);

/** Android: "27/11/2026 17:51 - Autor: texto" ou "11/27/26, 5:51 PM - Autor: texto". */
const ANDROID_HEADER = new RegExp(String.raw`^\u200e?(${DATE}),?\s(${TIME})\s[-–]\s(.*)$`);

const HEADERS: Record<ExportFormat, RegExp> = { ios: IOS_HEADER, android: ANDROID_HEADER };

export interface HeaderMatch {
  date: string;
  time: string;
  /** Restante da linha: "Autor: texto" ou texto de sistema. */
  rest: string;
}

export function matchHeader(line: string, format: ExportFormat): HeaderMatch | null {
  const m = HEADERS[format].exec(line);
  if (!m) return null;
  return { date: m[1]!, time: m[2]!, rest: m[3]! };
}

/**
 * Detecta o formato olhando as primeiras linhas.
 * Retorna null se nenhuma linha parecer uma mensagem do WhatsApp.
 */
export function detectFormat(lines: readonly string[], sample = 200): ExportFormat | null {
  let ios = 0;
  let android = 0;
  let seen = 0;
  for (const line of lines) {
    if (!line) continue;
    if (IOS_HEADER.test(line)) ios++;
    else if (ANDROID_HEADER.test(line)) android++;
    if (++seen >= sample) break;
  }
  if (ios === 0 && android === 0) return null;
  return ios >= android ? 'ios' : 'android';
}

/**
 * Separa "Autor: texto". Retorna author null quando não há autor (sistema no Android,
 * ou linhas do iOS sem ": ").
 */
export function splitAuthor(rest: string): { author: string | null; text: string } {
  const idx = rest.indexOf(': ');
  if (idx <= 0) return { author: null, text: rest };
  return { author: rest.slice(0, idx), text: rest.slice(idx + 2) };
}
