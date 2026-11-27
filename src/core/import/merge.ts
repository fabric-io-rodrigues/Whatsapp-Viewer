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

/**
 * Sugere quem é "eu": o único participante presente em todas as conversas.
 * Precisa de pelo menos 2 conversas para ter alguma confiança.
 */
export function suggestMe(chats: readonly { participants: readonly string[] }[]): string | null {
  if (chats.length < 2) return null;
  let common = new Set(chats[0]!.participants);
  for (const chat of chats.slice(1)) {
    const next = new Set(chat.participants);
    common = new Set([...common].filter((p) => next.has(p)));
    if (common.size === 0) return null;
  }
  return common.size === 1 ? [...common][0]! : null;
}
