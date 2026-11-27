import { describe, expect, it } from 'vitest';
import {
  ANDROID_EN_12H,
  ANDROID_ES_AMBIGUOUS,
  ANDROID_ISO,
  ANDROID_PT_24H,
  IOS_EN_12H,
  IOS_PT_24H,
  IOS_PT_GROUP,
} from './__fixtures__/chats';
import { parseChat } from './parseChat';
import { ChatParseError } from './types';

const local = (y: number, m: number, d: number, h = 0, mi = 0, s = 0) =>
  new Date(y, m - 1, d, h, mi, s).getTime();

describe('parseChat — iOS pt-BR', () => {
  const chat = parseChat(IOS_PT_24H);
  const byText = (t: string) => chat.messages.find((m) => m.text.includes(t));

  it('detecta formato e ordem da data', () => {
    expect(chat.format).toBe('ios');
    expect(chat.dateOrder).toBe('dmy');
    expect(chat.dateOrderAmbiguous).toBe(false);
  });

  it('marca como sistema as mensagens com LRM atribuídas ao nome da conversa', () => {
    const [first, second] = chat.messages;
    expect(first?.flags?.system).toBe(true);
    expect(first?.author).toBeNull();
    expect(first?.text.startsWith('As mensagens')).toBe(true);
    expect(second?.flags?.system).toBe(true);
  });

  it('mantém a ordem do arquivo mesmo com horário fora de ordem', () => {
    expect(chat.messages[2]?.text).toBe('Bom dia!');
    expect(chat.messages[2]?.ts).toBe(local(2026, 2, 3, 9, 14, 10));
    expect(chat.messages.map((m) => m.seq)).toEqual(chat.messages.map((_, i) => i));
  });

  it('junta mensagens multilinha (incluindo linha em branco)', () => {
    expect(byText('Segue a lista')?.text).toBe('Segue a lista:\n\n- pão\n- *café*');
  });

  it('reconhece anexos e o tipo de mídia', () => {
    const kinds = chat.messages.filter((m) => m.attachment).map((m) => m.attachment!.kind);
    expect(kinds).toEqual(['audio', 'image', 'sticker', 'document', 'contact', 'gif', 'video']);
    const audio = chat.messages.find((m) => m.attachment?.kind === 'audio');
    expect(audio?.attachment).toMatchObject({
      fileName: '00000004-AUDIO-2026-02-03-09-17-00.opus',
      voice: true,
    });
    expect(audio?.author).toBe('Ana Souza');
    expect(audio?.flags).toBeUndefined();
  });

  it('extrai nome e páginas de documentos', () => {
    const doc = chat.messages.find((m) => m.attachment?.kind === 'document');
    expect(doc?.attachment).toEqual({
      fileName: '00000007-Orçamento final - Loja Exemplo.pdf',
      displayName: 'Orçamento final - Loja Exemplo.pdf',
      pages: 3,
      kind: 'document',
    });
    expect(doc?.text).toBe('');
  });

  it('marca mídia oculta, edição, apagada, chamada e localização', () => {
    const hidden = chat.messages.find((m) => m.flags?.omittedMedia);
    expect(hidden).toMatchObject({ author: 'Bruno Lima', flags: { omittedMedia: 'image' } });

    expect(byText('Combinado')).toMatchObject({ text: 'Combinado', flags: { edited: true } });

    const deleted = chat.messages.find((m) => m.flags?.deleted);
    expect(deleted).toMatchObject({ author: 'Ana Souza', text: '' });

    expect(byText('Chamada de voz perdida')?.flags).toEqual({ call: 'voice' });

    expect(byText('Localização')?.flags?.location).toEqual({
      url: 'https://maps.google.com/?q=-22.9,-43.2',
    });
  });

  it('separa autor apenas no primeiro ": "', () => {
    expect(byText('dois pontos')).toMatchObject({
      author: 'Bruno Lima',
      text: 'Mensagem com: dois pontos no texto',
    });
  });

  it('lista participantes e período', () => {
    expect(chat.participants).toEqual(['Ana Souza', 'Bruno Lima']);
    expect(chat.isGroup).toBe(false);
    expect(chat.firstTs).toBe(local(2026, 2, 3, 9, 14, 10));
    expect(chat.lastTs).toBe(local(2026, 2, 13, 14, 9));
  });
});

describe('parseChat — iOS en 12h', () => {
  const chat = parseChat(IOS_EN_12H);

  it('detecta mm/dd e converte AM/PM', () => {
    expect(chat.dateOrder).toBe('mdy');
    expect(chat.messages[2]?.ts).toBe(local(2026, 1, 5, 12, 30));
    expect(chat.messages[3]?.ts).toBe(local(2026, 1, 5, 0, 0));
    expect(chat.messages[4]?.ts).toBe(local(2026, 1, 13, 23, 59, 59));
  });

  it('reconhece marcadores em inglês', () => {
    expect(chat.messages[4]?.attachment?.kind).toBe('image');
    expect(chat.messages[5]?.flags?.omittedMedia).toBe('image');
    expect(chat.messages[6]?.flags?.deleted).toBe(true);
  });
});

describe('parseChat — iOS grupo', () => {
  const chat = parseChat(IOS_PT_GROUP);

  it('detecta grupo e limpa nomes', () => {
    expect(chat.isGroup).toBe(true);
    expect(chat.participants).toEqual(['Ana Souza', 'Eduardo Moura', '+55 11 90000-0000']);
    expect(chat.messages.filter((m) => m.flags?.system)).toHaveLength(3);
  });
});

describe('parseChat — Android pt-BR', () => {
  const chat = parseChat(ANDROID_PT_24H);

  it('lida com BOM, CRLF e mensagens de sistema sem autor', () => {
    expect(chat.format).toBe('android');
    expect(chat.messages[0]).toMatchObject({ author: null, flags: { system: true } });
    expect(chat.messages[0]?.text.startsWith('As mensagens')).toBe(true);
  });

  it('reconhece anexos com legenda', () => {
    expect(chat.messages[2]).toMatchObject({
      author: 'Bruno Lima',
      text: 'Legenda da foto',
      attachment: { fileName: 'IMG-20260203-WA0001.jpg', kind: 'image' },
    });
    expect(chat.messages[3]?.attachment).toMatchObject({ kind: 'audio', voice: true });
    expect(chat.messages[4]?.flags?.omittedMedia).toBe('other');
  });

  it('preserva linhas em branco no meio da mensagem', () => {
    expect(chat.messages[5]?.text).toBe('Linha 1\nLinha 2\n\nLinha 4');
  });

  it('detecta grupo por mensagem de sistema', () => {
    expect(chat.messages[6]).toMatchObject({ author: null, flags: { system: true } });
    expect(chat.isGroup).toBe(true);
  });

  it('documento, figurinha e apagada', () => {
    expect(chat.messages[7]?.attachment?.kind).toBe('document');
    expect(chat.messages[8]?.attachment?.kind).toBe('sticker');
    expect(chat.messages[9]?.flags?.deleted).toBe(true);
  });
});

describe('parseChat — Android en 12h', () => {
  const chat = parseChat(ANDROID_EN_12H);

  it('detecta mm/dd/yy com AM/PM', () => {
    expect(chat.dateOrder).toBe('mdy');
    expect(chat.messages[2]?.ts).toBe(local(2026, 2, 14, 13, 5));
    expect(chat.messages[2]?.attachment?.kind).toBe('video');
    expect(chat.messages[3]?.flags?.omittedMedia).toBe('other');
  });
});

describe('ordem de datas', () => {
  it('desempata datas ambíguas pela sequência cronológica', () => {
    const chat = parseChat(ANDROID_ES_AMBIGUOUS);
    expect(chat.dateOrder).toBe('dmy');
    expect(chat.dateOrderAmbiguous).toBe(true);
    expect(chat.warnings).toHaveLength(1);
    expect(chat.messages[3]?.attachment?.kind).toBe('image');
    expect(chat.messages[4]?.flags?.deleted).toBe(true);
  });

  it('respeita a ordem forçada pelo usuário', () => {
    const chat = parseChat(ANDROID_ES_AMBIGUOUS, { dateOrder: 'mdy' });
    expect(chat.dateOrder).toBe('mdy');
    expect(chat.dateOrderAmbiguous).toBe(false);
    expect(chat.messages[0]?.ts).toBe(local(2026, 1, 2, 10));
  });

  it('usa o idioma quando não há como desempatar', () => {
    const text = '01/02/26, 10:00 - Ana Souza: a';
    expect(parseChat(text, { locale: 'en-US' }).dateOrder).toBe('mdy');
    expect(parseChat(text, { locale: 'pt-BR' }).dateOrder).toBe('dmy');
  });

  it('reconhece datas ISO', () => {
    const chat = parseChat(ANDROID_ISO);
    expect(chat.dateOrder).toBe('ymd');
    expect(chat.messages[1]?.ts).toBe(local(2026, 2, 4, 10));
  });
});

describe('erros', () => {
  it('rejeita texto que não é conversa', () => {
    expect(() => parseChat('isto não é uma conversa\nnem isto')).toThrow(ChatParseError);
  });
});

describe('exportações vazias e marcadores entre < >', () => {
  const NOTICE = 'As mensagens e as ligações são protegidas com a criptografia de ponta a ponta.';

  it('arquivo vazio vira conversa sem mensagens', () => {
    const chat = parseChat('\n');
    expect(chat.messages).toHaveLength(0);
    expect(chat.participants).toEqual([]);
    expect(chat.warnings).toHaveLength(1);
  });

  it('só o aviso de criptografia vira conversa vazia com mensagem de sistema', () => {
    const chat = parseChat(`${NOTICE}\r\n`);
    expect(chat.messages).toHaveLength(1);
    expect(chat.messages[0]?.flags?.system).toBe(true);
  });

  it('reconhece mídia oculta entre < > e álbum', () => {
    const text = [
      NOTICE,
      '[1/14/26, 2:51:31 PM] Ana Souza: <imagem ocultada>',
      '[1/14/26, 2:52:00 PM] Ana Souza: <vídeo omitido>',
      '[1/14/26, 2:53:00 PM] Bruno Lima: <figurinha omitida>',
      '[1/14/26, 2:54:00 PM] Bruno Lima: <Mensagem de album>',
    ].join('\r\n');
    const chat = parseChat(text);
    expect(chat.dateOrder).toBe('mdy');
    expect(chat.messages[0]?.flags?.system).toBe(true);
    expect(chat.messages.slice(1).map((m) => m.flags?.omittedMedia)).toEqual([
      'image',
      'video',
      'sticker',
      'image',
    ]);
    expect(chat.messages[4]?.flags?.album).toBe(true);
    expect(chat.messages.slice(1).every((m) => m.text === '')).toBe(true);
  });

  it('registro de ligação sem autor vira chamada', () => {
    const chat = parseChat(
      ['[1/14/26, 7:14:39 PM] - [Ligação]', '[1/14/26, 7:20:00 PM] Ana Souza: oi'].join('\n'),
    );
    expect(chat.messages[0]).toMatchObject({
      author: null,
      text: 'Ligação',
      flags: { system: true, call: 'voice' },
    });
  });
});
