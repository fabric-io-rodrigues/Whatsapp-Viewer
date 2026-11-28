import { describe, expect, it } from 'vitest';
import { findMatches, searchKey, snippet } from './text';

describe('searchKey', () => {
  it('remove acentos e maiúsculas', () => {
    expect(searchKey('Ação Rápida ÇÃO')).toBe('acao rapida cao');
  });
});

describe('findMatches', () => {
  it('encontra ignorando acentos e devolve posições no texto original', () => {
    const text = 'Reunião amanhã; REUNIAO cancelada';
    const ranges = findMatches(text, 'reuniao');
    expect(ranges.map(([s, e]) => text.slice(s, e))).toEqual(['Reunião', 'REUNIAO']);
  });

  it('busca com acento encontra sem acento', () => {
    const text = 'a acao foi feita';
    expect(findMatches(text, 'ação').map(([s, e]) => text.slice(s, e))).toEqual(['acao']);
  });

  it('funciona com emojis antes do termo', () => {
    const text = '😀😀 olá mundo';
    const [r] = findMatches(text, 'mundo');
    expect(text.slice(r![0], r![1])).toBe('mundo');
  });

  it('busca vazia não encontra nada', () => {
    expect(findMatches('abc', '  ')).toEqual([]);
  });
});

describe('snippet', () => {
  it('gera trecho com reticências', () => {
    const text = `${'x'.repeat(100)} palavra ${'y'.repeat(200)}`;
    const s = snippet(text, 'palavra', 10)!;
    expect(s.match).toBe('palavra');
    expect(s.before.startsWith('…')).toBe(true);
    expect(s.after.endsWith('…')).toBe(true);
  });
});
