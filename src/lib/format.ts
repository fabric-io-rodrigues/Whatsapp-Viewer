const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'] as const;

/** Formata bytes em unidade legível (base 1024), ex.: 1536 → "1,5 KB". */
export function formatBytes(bytes: number, locale = 'pt-BR'): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  const digits = unit === 0 || value >= 100 ? 0 : 1;
  return `${value.toLocaleString(locale, { maximumFractionDigits: digits })} ${UNITS[unit]}`;
}

/** Data curta: 03/02/2026. */
export function formatDate(ts: number | null, locale = 'pt-BR'): string {
  if (ts === null || !Number.isFinite(ts)) return '—';
  return new Date(ts).toLocaleDateString(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/** Período: "03/02/2026 – 13/02/2026" (ou uma data só, se for o mesmo dia). */
export function formatDateRange(
  first: number | null,
  last: number | null,
  locale = 'pt-BR',
): string {
  const a = formatDate(first, locale);
  const b = formatDate(last, locale);
  return a === b ? a : `${a} – ${b}`;
}

/** Número com separador de milhar: 12345 → "12.345". */
export function formatCount(n: number, locale = 'pt-BR'): string {
  return n.toLocaleString(locale);
}

/** "1 mensagem" / "2 mensagens". */
export function plural(n: number, one: string, many: string, locale = 'pt-BR'): string {
  return `${formatCount(n, locale)} ${n === 1 ? one : many}`;
}
