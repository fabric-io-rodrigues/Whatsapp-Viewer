import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDB, messageSearchText, type AppDB, type MessageRecord } from '@/core/db/schema';
import { searchMessages } from './search';

let db: AppDB;
const msg = (chatId: string, seq: number, extra: Partial<MessageRecord>): MessageRecord => {
  const m: MessageRecord = {
    chatId,
    seq,
    ts: 1000 + seq,
    author: 'Ana',
    text: '',
    key: `${seq}`,
    ...extra,
  };
  m.norm = messageSearchText(m);
  return m;
};

beforeEach(async () => {
  db = createDB(`search-${Math.random()}`);
  await db.messages.bulkPut([
    msg('a', 0, { text: 'Reunião amanhã às 10h' }),
    msg('a', 1, { text: 'ok', author: 'Bruno' }),
    msg('a', 2, { text: 'veja https://exemplo.com', author: 'Bruno' }),
    msg('a', 3, {
      text: '',
      attachment: { fileName: '00000001-Contrato final.pdf', kind: 'document' },
    }),
    msg('b', 0, { text: 'A REUNIAO foi cancelada' }),
    msg('b', 1, { text: 'aviso', flags: { system: true } }),
  ]);
});
afterEach(async () => {
  await db.delete();
});

describe('searchMessages', () => {
  it('busca em todas as conversas, sem acentos, mais recentes primeiro', async () => {
    const r = await searchMessages(db, 'reuniao');
    expect(r.total).toBe(2);
    expect(r.hits.map((h) => `${h.chatId}${h.seq}`)).toEqual(['a0', 'b0']);
  });

  it('restringe por conversa e autor', async () => {
    expect((await searchMessages(db, 'reuniao', { chatId: 'b' })).total).toBe(1);
    expect((await searchMessages(db, 'o', { author: 'Bruno' })).total).toBe(2);
  });

  it('encontra pelo nome do documento', async () => {
    const r = await searchMessages(db, 'contrato');
    expect(r.hits[0]).toMatchObject({ seq: 3, attachmentName: 'Contrato final.pdf' });
  });

  it('filtra por tipo sem termo e ignora mensagens de sistema', async () => {
    expect((await searchMessages(db, '', { kind: 'document' })).total).toBe(1);
    expect((await searchMessages(db, '', { kind: 'link' })).total).toBe(1);
    expect((await searchMessages(db, 'aviso')).total).toBe(0);
    expect((await searchMessages(db, '')).total).toBe(0);
  });

  it('limita a quantidade de resultados', async () => {
    const r = await searchMessages(db, '', { kind: 'text' }, 2);
    expect(r.total).toBe(4);
    expect(r.hits).toHaveLength(2);
  });
});

describe('migração do banco (v1 → v2)', () => {
  it('calcula o texto de busca das mensagens já salvas', async () => {
    const { Dexie } = await import('dexie');
    const name = `migr-${Math.random()}`;
    const v1 = new Dexie(name);
    v1.version(1).stores({
      chats: 'id, titleKey, lastTs',
      messages: '[chatId+seq], chatId',
      media: '[chatId+fileName], chatId',
      mediaBlobs: '[chatId+fileName], chatId',
      kv: 'key',
    });
    await v1
      .table('messages')
      .put({ chatId: 'x', seq: 0, ts: 1, author: 'Ana', text: 'Olá Ação', key: 'k' });
    v1.close();

    const v2 = createDB(name);
    const m = await v2.messages.get(['x', 0]);
    expect(m?.norm).toBe('ola acao');
    await v2.delete();
  });
});
