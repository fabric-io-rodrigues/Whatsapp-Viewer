import type { ParsedMessage } from '@/core/parser/types';

/** Hash de 53 bits (cyrb53), rápido e com boa distribuição; não é criptográfico. */
export function hash53(str: string, seed = 0): number {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

/**
 * Remove o prefixo numérico do iOS ("00000012-"), que muda a cada exportação
 * — a mesma foto tem prefixos diferentes em exportações diferentes.
 */
export function stableFileName(fileName: string): string {
  return fileName.replace(/^\d{8}-/, '');
}

/**
 * Gera chaves de conteúdo para cada mensagem. Mensagens idênticas (mesmo horário,
 * autor e texto) recebem um contador de ocorrência para não serem tratadas como
 * duplicatas entre si.
 */
export function messageKeys(messages: readonly ParsedMessage[]): string[] {
  const seen = new Map<number, number>();
  return messages.map((m) => {
    const base = [
      m.ts,
      m.author ?? '',
      m.flags?.system ? 's' : '',
      m.attachment ? stableFileName(m.attachment.fileName) : '',
      m.text,
    ].join('\u0001');
    const h = hash53(base);
    const occ = seen.get(h) ?? 0;
    seen.set(h, occ + 1);
    return `${h.toString(36)}.${occ}`;
  });
}
