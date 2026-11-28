import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createDB } from '@/core/db/schema';
import { importFile } from '@/core/import/importer';
import { messageKeys } from '@/core/import/keys';
import { createIdbWriter } from '@/core/media/mediaStore';
import { parseChat } from '@/core/parser/parseChat';
import { searchMessages } from '@/core/search';

/** Conversa sintética grande no formato do iOS (nomes e textos inventados). */
function syntheticChat(count: number): string {
  const people = ['Ana Souza', 'Bruno Lima', 'Carla Dias'];
  const words = ['ok', 'combinado', 'amanhã', 'reunião', 'café', 'projeto', 'foto', 'valeu'];
  const lines: string[] = [];
  const start = new Date(2020, 0, 1, 8, 0, 0).getTime();
  for (let i = 0; i < count; i++) {
    const d = new Date(start + i * 90_000);
    const date = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    const time = d.toTimeString().slice(0, 8);
    const text = Array.from({ length: 3 + (i % 9) }, (_, k) => words[(i + k) % words.length]).join(
      ' ',
    );
    lines.push(
      `[${date}, ${time}] ${people[i % people.length]}: ${text}${i % 50 === 0 ? '\nsegunda linha' : ''}`,
    );
  }
  return lines.join('\n');
}

describe('desempenho', () => {
  it('lê uma conversa com 200 mil mensagens em poucos segundos', () => {
    const text = syntheticChat(200_000);
    const t0 = performance.now();
    const chat = parseChat(text);
    const keys = messageKeys(chat.messages);
    const ms = performance.now() - t0;
    console.log(`parse + chaves de 200k mensagens: ${Math.round(ms)} ms`);
    expect(chat.messages).toHaveLength(200_000);
    expect(new Set(keys).size).toBe(200_000);
    expect(chat.isGroup).toBe(true);
    expect(ms).toBeLessThan(15_000);
  }, 60_000);

  it('importa e busca 50 mil mensagens', async () => {
    const db = createDB(`perf-${Math.random()}`);
    const file = new File([syntheticChat(50_000)], 'Conversa do WhatsApp com Grupo Teste.txt');
    const t0 = performance.now();
    const res = await importFile(file, { db, media: createIdbWriter(db) });
    const tImport = performance.now() - t0;
    const t1 = performance.now();
    const found = await searchMessages(db, 'reuniao cafe');
    const tSearch = performance.now() - t1;
    console.log(`import 50k: ${Math.round(tImport)} ms · busca: ${Math.round(tSearch)} ms`);
    expect(res.chats[0]?.messageCount).toBe(50_000);
    expect(found.total).toBeGreaterThan(0);
    await db.delete();
  }, 120_000);
});
