import { describe, expect, it } from 'vitest';
import type { MessageRecord } from '@/core/db/schema';
import { buildRows } from './rows';

const at = (d: number, h: number, mi = 0) => new Date(2026, 1, d, h, mi).getTime();
let seq = 0;
const m = (
  ts: number,
  author: string | null,
  extra: Partial<MessageRecord> = {},
): MessageRecord => ({
  chatId: 'c',
  seq: seq++,
  ts,
  author,
  text: 'x',
  key: String(seq),
  ...extra,
});

describe('buildRows', () => {
  it('insere separadores de dia e agrupa mensagens do mesmo autor', () => {
    const rows = buildRows(
      [
        m(at(3, 9), 'Ana'),
        m(at(3, 9, 2), 'Ana'),
        m(at(3, 9, 30), 'Ana'),
        m(at(3, 9, 31), 'Eu'),
        m(at(4, 8), 'Eu'),
      ],
      'Eu',
    );
    expect(rows.map((r) => (r.kind === 'day' ? 'D' : r.groupStart ? 'S' : 'c'))).toEqual([
      'D',
      'S',
      'c',
      'S', // mais de 5 min depois
      'S', // outro autor
      'D',
      'S', // novo dia
    ]);
    const mine = rows.filter((r) => r.kind === 'message' && r.mine);
    expect(mine).toHaveLength(2);
  });

  it('não volta o separador quando o horário vem fora de ordem', () => {
    const rows = buildRows(
      [m(at(5, 10), null, { flags: { system: true } }), m(at(4, 9), 'Ana'), m(at(5, 11), 'Ana')],
      undefined,
    );
    expect(rows.filter((r) => r.kind === 'day')).toHaveLength(1);
  });

  it('mensagens de sistema nunca são "minhas" e quebram o grupo', () => {
    const rows = buildRows(
      [m(at(3, 9), 'Eu'), m(at(3, 9, 1), null, { flags: { system: true } }), m(at(3, 9, 2), 'Eu')],
      'Eu',
    );
    const msgs = rows.filter((r) => r.kind === 'message');
    expect(msgs.map((r) => r.mine)).toEqual([true, false, true]);
    expect(msgs[2]?.groupStart).toBe(true);
  });

  it('"Você" é sempre do usuário, mesmo sem escolha de "quem sou eu"', () => {
    const rows = buildRows([m(at(3, 9), 'Você'), m(at(3, 9, 1), 'Ana')], undefined);
    expect(rows.filter((r) => r.kind === 'message').map((r) => r.mine)).toEqual([true, false]);
  });
});
