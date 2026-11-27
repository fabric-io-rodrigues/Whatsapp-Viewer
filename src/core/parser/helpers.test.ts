import { describe, expect, it } from 'vitest';
import { chatTitleForZipEntry, chatTitleFromFileName } from './chatTitle';
import { parseTime } from './dates';
import { mediaKindFromFileName, mimeTypeFromFileName } from './media';

describe('chatTitleFromFileName', () => {
  it.each([
    ['WhatsApp Chat - Ana Souza.zip', 'Ana Souza'],
    ['WhatsApp Chat - Ana Souza 2.zip', 'Ana Souza 2'],
    ['WhatsApp Chat - Ana Souza (1).zip', 'Ana Souza'],
    ['Conversa do WhatsApp com Grupo Teste.txt', 'Grupo Teste'],
    ['WhatsApp Chat with Bruno.txt', 'Bruno'],
    ['Chat de WhatsApp con Carla.zip', 'Carla'],
    ['pasta/WhatsApp Chat - Diego.zip', 'Diego'],
    ['minha-conversa.zip', 'minha-conversa'],
  ])('%s → %s', (input, expected) => {
    expect(chatTitleFromFileName(input)).toBe(expected);
  });

  it('retorna null para nomes genéricos', () => {
    expect(chatTitleFromFileName('_chat.txt')).toBeNull();
    expect(chatTitleFromFileName('chat.txt')).toBeNull();
  });
});

describe('chatTitleForZipEntry', () => {
  it('usa o .txt quando segue o padrão do WhatsApp', () => {
    expect(chatTitleForZipEntry('Conversa do WhatsApp com Ana.txt', 'export.zip')).toBe('Ana');
  });

  it('usa o nome do zip quando o .txt é genérico', () => {
    expect(chatTitleForZipEntry('_chat.txt', 'WhatsApp Chat - Ana.zip')).toBe('Ana');
    expect(chatTitleForZipEntry('chat.txt', 'Bruno Lima.zip')).toBe('Bruno Lima');
    expect(chatTitleForZipEntry('chat.txt', '+55 11 90000-0000.zip')).toBe('+55 11 90000-0000');
  });
});

describe('mediaKindFromFileName', () => {
  it.each([
    ['00000001-PHOTO-2026-01-01-10-00-00.jpg', 'image'],
    ['00000002-STICKER-2026-01-01-10-00-00.webp', 'sticker'],
    ['00000003-GIF-2026-01-01-10-00-00.mp4', 'gif'],
    ['00000004-VIDEO-2026-01-01-10-00-00.mp4', 'video'],
    ['00000005-AUDIO-2026-01-01-10-00-00.opus', 'audio'],
    ['00000006-Relatório anual.pdf', 'document'],
    ['00000007-Contato.vcf', 'contact'],
    ['IMG-20260101-WA0001.jpg', 'image'],
    ['VID-20260101-WA0001.mp4', 'video'],
    ['AUD-20260101-WA0001.m4a', 'audio'],
    ['PTT-20260101-WA0001.opus', 'audio'],
    ['STK-20260101-WA0001.webp', 'sticker'],
    ['DOC-20260101-WA0001.docx', 'document'],
    ['planilha.xlsx', 'document'],
  ])('%s → %s', (name, kind) => {
    expect(mediaKindFromFileName(name).kind).toBe(kind);
  });

  it('marca mensagens de voz', () => {
    expect(mediaKindFromFileName('PTT-20260101-WA0001.opus').voice).toBe(true);
    expect(mediaKindFromFileName('AUD-20260101-WA0001.m4a').voice).toBeUndefined();
  });
});

describe('mimeTypeFromFileName', () => {
  it('mapeia extensões comuns', () => {
    expect(mimeTypeFromFileName('a.JPG')).toBe('image/jpeg');
    expect(mimeTypeFromFileName('a.opus')).toBe('audio/ogg; codecs=opus');
    expect(mimeTypeFromFileName('a.html')).toBe('application/octet-stream');
  });
});

describe('parseTime', () => {
  it.each([
    ['17:51', 17, 51, 0],
    ['17:51:03', 17, 51, 3],
    ['5:51 PM', 17, 51, 0],
    ['12:00 AM', 0, 0, 0],
    ['12:30 PM', 12, 30, 0],
    ['5:51\u202fp. m.', 17, 51, 0],
    ['9.05', 9, 5, 0],
  ])('%s', (input, h, m, s) => {
    expect(parseTime(input)).toEqual({ hours: h, minutes: m, seconds: s });
  });

  it('rejeita horários inválidos', () => {
    expect(parseTime('25:00')).toBeNull();
    expect(parseTime('13:00 PM')).toBeNull();
  });
});
