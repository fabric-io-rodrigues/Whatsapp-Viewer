/**
 * Regras para mesclar duas exportações da mesma conversa.
 * Funções puras: recebem listas de chaves/mensagens e decidem o resultado.
 */

export interface KeyedMessage {
  key: string;
  ts: number;
  /** Mensagem de sistema não conta para identificar a mesma conversa. */
  system: boolean;
}

/** Fração mínima de mensagens em comum para considerar a mesma conversa. */
export const SAME_CHAT_MIN_OVERLAP = 0.5;

/**
 * Fração das mensagens (não-sistema) da menor conversa que também existem na outra.
 * 0 = nada em comum; 1 = uma contém a outra.
 */
export function overlapRatio(a: readonly KeyedMessage[], b: readonly KeyedMessage[]): number {
  const userA = a.filter((m) => !m.system);
  const userB = b.filter((m) => !m.system);
  if (userA.length === 0 || userB.length === 0) return 0;
  const [small, large] = userA.length <= userB.length ? [userA, userB] : [userB, userA];
  const keys = new Set(large.map((m) => m.key));
  let common = 0;
  for (const m of small) if (keys.has(m.key)) common++;
  return common / small.length;
}

export type MergePlan<T> =
  /** A nova exportação contém tudo da antiga: substitui. */
  | { kind: 'replace'; messages: T[] }
  /** A antiga já contém tudo da nova: nada muda nas mensagens. */
  | { kind: 'keep' }
  /** Cada uma tem mensagens que a outra não tem: une e ordena por data. */
  | { kind: 'union'; messages: T[]; added: number };

export function planMerge<T extends KeyedMessage>(
  existing: readonly T[],
  incoming: readonly T[],
): MergePlan<T> {
  const existingKeys = new Set(existing.map((m) => m.key));
  const incomingKeys = new Set(incoming.map((m) => m.key));

  if (existing.every((m) => incomingKeys.has(m.key))) {
    return { kind: 'replace', messages: [...incoming] };
  }
  if (incoming.every((m) => existingKeys.has(m.key))) {
    return { kind: 'keep' };
  }

  const extra = incoming.filter((m) => !existingKeys.has(m.key));
  // Ordenação estável: em empate de horário, a ordem original (antiga, depois nova) é mantida.
  const messages = [...existing, ...extra]
    .map((m, i) => ({ m, i }))
    .sort((x, y) => x.m.ts - y.m.ts || x.i - y.i)
    .map(({ m }) => m);
  return { kind: 'union', messages, added: extra.length };
}

/** Autores que algumas ferramentas de exportação usam para o próprio usuário. */
const SELF_ALIASES = /^(você|voce|you|tú|tu|yo|vous|du)$/i;

export function isSelfAlias(name: string | null | undefined): boolean {
  return !!name && SELF_ALIASES.test(name.trim());
}

/**
 * Sugere quem é "eu": o participante que aparece em mais conversas — em pelo menos 2,
 * em mais da metade das conversas com mensagens e em mais conversas que qualquer outro.
 * Conversas vazias (sem participantes) são ignoradas.
 */
export function suggestMe(chats: readonly { participants: readonly string[] }[]): string | null {
  // Conversas em que o próprio export já marca o usuário como "Você" não ajudam a descobrir o nome.
  const withPeople = chats.filter(
    (c) => c.participants.length > 0 && !c.participants.some(isSelfAlias),
  );
  if (withPeople.length < 2) return null;
  const freq = new Map<string, number>();
  for (const c of withPeople)
    for (const p of new Set(c.participants)) freq.set(p, (freq.get(p) ?? 0) + 1);
  const ranked = [...freq.entries()].sort((x, y) => y[1] - x[1]);
  const [first, second] = ranked;
  if (!first || first[1] < 2 || first[1] <= withPeople.length / 2) return null;
  if (second && second[1] === first[1]) return null;
  return first[0];
}
