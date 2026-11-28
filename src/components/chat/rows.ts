import type { MessageRecord } from '@/core/db/schema';
import { isSelfAlias } from '@/core/import/merge';
import { dayKey } from '@/lib/chatUtils';

export type Row =
  | { kind: 'day'; key: string; ts: number }
  | {
      kind: 'message';
      key: string;
      message: MessageRecord;
      /** Enviada por "mim" (balão à direita). */
      mine: boolean;
      /** Primeira de uma sequência do mesmo autor (mostra nome e "rabinho"). */
      groupStart: boolean;
    };

/** Mensagens do mesmo autor com até este intervalo ficam agrupadas. */
const GROUP_GAP_MS = 5 * 60_000;

/**
 * Transforma as mensagens em linhas para a lista virtualizada:
 * separadores de dia + mensagens com informação de agrupamento.
 *
 * Os horários podem vir fora de ordem no arquivo (mensagens de sistema), então
 * um separador só é inserido quando o dia avança.
 */
export function buildRows(messages: readonly MessageRecord[], me: string | undefined): Row[] {
  const rows: Row[] = [];
  let lastDay = '';
  let prev: MessageRecord | undefined;

  for (const m of messages) {
    const day = m.ts > 0 ? dayKey(m.ts) : lastDay;
    let newDay = false;
    if (day && day > lastDay) {
      rows.push({ kind: 'day', key: `day-${day}`, ts: m.ts });
      lastDay = day;
      newDay = true;
    }

    const system = !!m.flags?.system;
    const groupStart =
      system ||
      newDay ||
      !prev ||
      !!prev.flags?.system ||
      prev.author !== m.author ||
      Math.abs(m.ts - prev.ts) > GROUP_GAP_MS;

    rows.push({
      kind: 'message',
      key: `m-${m.seq}`,
      message: m,
      mine: !system && (isSelfAlias(m.author) || (!!me && m.author === me)),
      groupStart,
    });
    prev = m;
  }
  return rows;
}
