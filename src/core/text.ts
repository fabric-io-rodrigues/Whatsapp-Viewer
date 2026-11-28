/**
 * Normalização de texto para busca: minúsculas e sem acentos
 * ("Ação" → "acao"), para que "acao" encontre "Ação".
 */
export function searchKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/**
 * Posições ([início, fim) no texto ORIGINAL) onde a busca aparece, ignorando acentos e
 * maiúsculas. Usado para destacar o trecho encontrado.
 */
export function findMatches(text: string, query: string): [number, number][] {
  const q = searchKey(query.trim());
  if (!q) return [];

  // Texto normalizado + mapa de cada caractere normalizado para o índice original.
  let norm = '';
  const map: number[] = [];
  let i = 0;
  for (const ch of text) {
    const n = searchKey(ch);
    for (let k = 0; k < n.length; k++) map.push(i);
    norm += n;
    i += ch.length;
  }
  map.push(i);

  const out: [number, number][] = [];
  let from = 0;
  for (;;) {
    const at = norm.indexOf(q, from);
    if (at < 0) break;
    const start = map[at]!;
    const lastChar = map[at + q.length - 1]!;
    // fim = início do próximo caractere original
    const end = text.codePointAt(lastChar)! > 0xffff ? lastChar + 2 : lastChar + 1;
    out.push([start, end]);
    from = at + q.length;
  }
  return out;
}

/** Trecho curto em volta da primeira ocorrência (para resultados de busca). */
export function snippet(
  text: string,
  query: string,
  radius = 40,
): { before: string; match: string; after: string } | null {
  const [m] = findMatches(text, query);
  if (!m) return null;
  const [s, e] = m;
  const start = Math.max(0, s - radius);
  const end = Math.min(text.length, e + radius * 2);
  return {
    before: (start > 0 ? '…' : '') + text.slice(start, s).replace(/\s+/g, ' '),
    match: text.slice(s, e),
    after: text.slice(e, end).replace(/\s+/g, ' ') + (end < text.length ? '…' : ''),
  };
}
