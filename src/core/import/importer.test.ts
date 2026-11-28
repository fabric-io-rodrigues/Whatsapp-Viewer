import 'fake-indexeddb/auto';
import {
  BlobWriter,
  TextReader,
  Uint8ArrayReader,
  ZipWriter,
} from '@zip.js/zip.js/lib/zip-core-native.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDB, type AppDB } from '@/core/db/schema';
import { createIdbWriter, readMedia } from '@/core/media/mediaStore';
import { ImportError, importFile, type ImportProgress } from './importer';

// Conversas 100% sintéticas.
const L = '\u200e';
const HEADER = [
  `[03/02/2026, 09:00:00] Ana Souza: ${L}As mensagens e ligações são protegidas com a criptografia de ponta a ponta.`,
  `[03/02/2026, 09:01:00] Ana Souza: Oi!`,
  `[03/02/2026, 09:02:00] Eu Mesmo: Olá`,
  `${L}[03/02/2026, 09:03:00] Ana Souza: ${L}<anexado: 00000004-PHOTO-2026-02-03-09-03-00.jpg>`,
];
const LATER = [
  `[04/02/2026, 10:00:00] Eu Mesmo: Mensagem nova`,
  `${L}[04/02/2026, 10:01:00] Eu Mesmo: ${L}<anexado: 00000006-AUDIO-2026-02-04-10-01-00.opus>`,
];

const PHOTO = new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3]);
const AUDIO = new Uint8Array([0x4f, 0x67, 0x67, 0x53, 9, 9, 9, 9]);

async function makeZip(
  name: string,
  chatLines: string[],
  media: Record<string, Uint8Array>,
  lastModified = 1,
): Promise<File> {
  const writer = new ZipWriter(new BlobWriter('application/zip'), { useWebWorkers: false });
  await writer.add('_chat.txt', new TextReader(chatLines.join('\n')));
  for (const [file, data] of Object.entries(media)) {
    await writer.add(file, new Uint8ArrayReader(data));
  }
  const blob = await writer.close();
  return new File([blob], name, { lastModified });
}

let db: AppDB;
let n = 0;
const deps = () => ({
  db,
  media: createIdbWriter(db),
  now: () => 1_000,
  newId: () => `chat-${++n}`,
});

beforeEach(() => {
  db = createDB(`test-${Math.random()}`);
});
afterEach(async () => {
  await db.delete();
});

describe('importFile', () => {
  it('importa um zip do iOS com mídia', async () => {
    const file = await makeZip('WhatsApp Chat - Ana Souza.zip', HEADER, {
      '00000004-PHOTO-2026-02-03-09-03-00.jpg': PHOTO,
      'arquivo-solto.bin': new Uint8Array([1]),
    });
    const progress: ImportProgress[] = [];
    const result = await importFile(file, deps(), (p) => progress.push(p));

    expect(result.status).toBe('imported');
    expect(result.chats).toHaveLength(1);
    const [chat] = result.chats;
    expect(chat).toMatchObject({
      title: 'Ana Souza',
      outcome: 'created',
      messageCount: 4,
      mediaCount: 1,
      mediaMissing: 0,
      participants: ['Ana Souza', 'Eu Mesmo'],
    });

    const stored = await db.chats.get(chat!.chatId);
    expect(stored?.sources).toHaveLength(1);
    expect(stored?.lastMessage).toMatchObject({ author: 'Ana Souza', kind: 'image' });

    const blob = await readMedia(db, chat!.chatId, '00000004-PHOTO-2026-02-03-09-03-00.jpg');
    expect(blob?.type).toBe('image/jpeg');
    expect(new Uint8Array(await blob!.arrayBuffer())).toEqual(PHOTO);

    // Arquivos no zip que nenhuma mensagem cita não são salvos.
    expect(await db.media.count()).toBe(1);

    expect(progress.at(-1)?.progress).toBe(1);
    const values = progress.map((p) => p.progress);
    expect(values).toEqual([...values].sort((a, b) => a - b));
  });

  it('ignora o mesmo arquivo importado duas vezes', async () => {
    const file = await makeZip('WhatsApp Chat - Ana Souza.zip', HEADER, {});
    await importFile(file, deps());
    const again = await importFile(file, deps());
    expect(again.status).toBe('already-imported');
    expect(await db.chats.count()).toBe(1);
  });

  it('mescla uma exportação mais nova da mesma conversa', async () => {
    const old = await makeZip(
      'WhatsApp Chat - Ana Souza.zip',
      HEADER,
      { '00000004-PHOTO-2026-02-03-09-03-00.jpg': PHOTO },
      1,
    );
    // Nova exportação: prefixos numéricos diferentes para a mesma foto.
    const newer = await makeZip(
      'WhatsApp Chat - Ana Souza (1).zip',
      [...HEADER.map((l) => l.replace('00000004-PHOTO', '00000010-PHOTO')), ...LATER],
      {
        '00000010-PHOTO-2026-02-03-09-03-00.jpg': PHOTO,
        '00000006-AUDIO-2026-02-04-10-01-00.opus': AUDIO,
      },
      2,
    );
    const first = await importFile(old, deps());
    const second = await importFile(newer, deps());

    expect(await db.chats.count()).toBe(1);
    expect(second.chats[0]).toMatchObject({
      chatId: first.chats[0]!.chatId,
      outcome: 'merged',
      addedMessages: 2,
      messageCount: 6,
      mediaCount: 2,
    });
    // A foto antiga (prefixo velho) não é mais referenciada e foi removida.
    const media = await db.media.toArray();
    expect(media.map((m) => m.fileName).sort()).toEqual([
      '00000006-AUDIO-2026-02-04-10-01-00.opus',
      '00000010-PHOTO-2026-02-03-09-03-00.jpg',
    ]);
    expect(await db.mediaBlobs.count()).toBe(2);
    expect((await db.chats.toArray())[0]?.sources).toHaveLength(2);
  });

  it('não mescla conversas diferentes com o mesmo participante', async () => {
    const a = await makeZip('WhatsApp Chat - Ana Souza.zip', HEADER, {});
    const b = await makeZip(
      'WhatsApp Chat - Bruno Lima.zip',
      [
        `[03/02/2026, 09:00:30] Bruno Lima: Bom dia`,
        `[03/02/2026, 09:05:00] Eu Mesmo: Bom dia, Bruno`,
      ],
      {},
    );
    await importFile(a, deps());
    const res = await importFile(b, deps());
    expect(res.chats[0]?.outcome).toBe('created');
    expect(await db.chats.count()).toBe(2);
  });

  it('conta anexos que não vieram no zip', async () => {
    const file = await makeZip('WhatsApp Chat - Ana Souza.zip', HEADER, {});
    const res = await importFile(file, deps());
    expect(res.chats[0]).toMatchObject({ mediaMissing: 1, mediaCount: 0 });
  });

  it('importa .txt avulso do Android', async () => {
    const text = ['03/02/2026 09:15 - Ana Souza: Oi', '03/02/2026 09:16 - Eu Mesmo: Oi!'].join(
      '\n',
    );
    const file = new File([text], 'Conversa do WhatsApp com Ana Souza.txt');
    const res = await importFile(file, deps());
    expect(res.chats[0]).toMatchObject({ title: 'Ana Souza', messageCount: 2 });
  });

  it('rejeita arquivos que não são conversas', async () => {
    const file = new File(['qualquer coisa'], 'notas.txt');
    await expect(importFile(file, deps())).rejects.toBeInstanceOf(ImportError);
    // zip sem nenhum .txt de conversa
    const writer = new ZipWriter(new BlobWriter('application/zip'), { useWebWorkers: false });
    await writer.add('foto.jpg', new Uint8ArrayReader(PHOTO));
    const noChat = new File([await writer.close()], 'fotos.zip');
    await expect(importFile(noChat, deps())).rejects.toBeInstanceOf(ImportError);
    // .zip que não é zip (ex.: página HTML salva com o nome errado)
    const fake = new File(['<!doctype html><html></html>'], 'conversa.zip');
    await expect(importFile(fake, deps())).rejects.toThrow(/não é um .zip válido/);
    await expect(importFile(new File(['x'], 'foto.jpg'), deps())).rejects.toBeInstanceOf(
      ImportError,
    );
  });

  it('importa exportação vazia sem erro e a substitui depois por uma com mensagens', async () => {
    const empty = await makeZip('Ana Souza.zip', ['', ''], {}, 1);
    const first = await importFile(empty, deps());
    expect(first.chats[0]).toMatchObject({
      title: 'Ana Souza',
      empty: true,
      messageCount: 0,
      outcome: 'created',
    });

    // Só com o aviso de criptografia: continua vazia e é a mesma conversa.
    const notice = await makeZip(
      'Ana Souza.zip',
      ['As mensagens e as ligações são protegidas com a criptografia de ponta a ponta.', ''],
      {},
      2,
    );
    const second = await importFile(notice, deps());
    expect(second.chats[0]).toMatchObject({ empty: true, outcome: 'unchanged' });
    expect(await db.chats.count()).toBe(1);

    // Exportação com mensagens (título igual): substitui a vazia.
    const full = await makeZip('WhatsApp Chat - Ana Souza.zip', HEADER, {}, 3);
    const third = await importFile(full, deps());
    expect(third.chats[0]).toMatchObject({
      chatId: first.chats[0]!.chatId,
      empty: false,
      outcome: 'merged',
      messageCount: 4,
    });

    // E uma vazia depois não apaga nada.
    const emptyAgain = await makeZip('Ana Souza.zip', [''], {}, 4);
    const fourth = await importFile(emptyAgain, deps());
    expect(fourth.chats[0]).toMatchObject({ outcome: 'unchanged', messageCount: 4 });
    expect(await db.chats.count()).toBe(1);
  });

  it('reimportar o mesmo zip recupera mídias que o navegador apagou', async () => {
    const file = await makeZip('WhatsApp Chat - Ana Souza.zip', HEADER, {
      '00000004-PHOTO-2026-02-03-09-03-00.jpg': PHOTO,
    });
    const first = await importFile(file, deps());
    const chatId = first.chats[0]!.chatId;
    // Simula o navegador apagando os arquivos (o registro no banco continua).
    await db.mediaBlobs.clear();
    expect(await readMedia(db, chatId, '00000004-PHOTO-2026-02-03-09-03-00.jpg')).toBeNull();

    const again = await importFile(file, deps());
    expect(again.status).toBe('imported');
    expect(again.chats[0]).toMatchObject({ chatId, mediaRestored: 1, outcome: 'unchanged' });
    const blob = await readMedia(db, chatId, '00000004-PHOTO-2026-02-03-09-03-00.jpg');
    expect(new Uint8Array(await blob!.arrayBuffer())).toEqual(PHOTO);
    expect((await db.chats.get(chatId))?.sources).toHaveLength(1);
    expect(await db.chats.count()).toBe(1);

    // Com tudo no lugar, o mesmo arquivo volta a ser "já importado".
    expect((await importFile(file, deps())).status).toBe('already-imported');
  });
});
