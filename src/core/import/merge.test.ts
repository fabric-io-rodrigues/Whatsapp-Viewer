import { describe, expect, it } from 'vitest';
import { messageKeys, stableFileName } from './keys';
import { isSelfAlias, overlapRatio, planMerge, suggestMe, type KeyedMessage } from './merge';

const msg = (key: string, ts: number, system = false): KeyedMessage => ({ key, ts, system });

describe('messageKeys', () => {
  it('ignora o prefixo numérico do iOS e diferencia mensagens repetidas', () => {
    const base = { seq: 0, ts: 1000, author: 'Ana', text: '' };
    const a = messageKeys([
      { ...base, attachment: { fileName: '00000001-PHOTO-x.jpg', kind: 'image' } },
      { ...base, text: 'ok' },
      { ...base, text: 'ok' },
    ]);
    const b = messageKeys([
      { ...base, attachment: { fileName: '00000099-PHOTO-x.jpg', kind: 'image' } },
    ]);
    expect(a[0]).toBe(b[0]);
    expect(a[1]).not.toBe(a[2]);
    expect(new Set(a).size).toBe(3);
  });

  it('stableFileName', () => {
    expect(stableFileName('00000012-AUDIO-2026.opus')).toBe('AUDIO-2026.opus');
    expect(stableFileName('IMG-20260101-WA0001.jpg')).toBe('IMG-20260101-WA0001.jpg');
  });
});

describe('overlapRatio', () => {
  it('ignora mensagens de sistema', () => {
    const a = [msg('s', 1, true), msg('a', 2), msg('b', 3)];
    const b = [msg('s', 1, true), msg('x', 2)];
    expect(overlapRatio(a, b)).toBe(0);
  });

  it('mede pela menor conversa', () => {
    const a = [msg('a', 1), msg('b', 2), msg('c', 3), msg('d', 4)];
    const b = [msg('c', 3), msg('d', 4)];
    expect(overlapRatio(a, b)).toBe(1);
  });
});

describe('planMerge', () => {
  const old = [msg('a', 1), msg('b', 2)];

  it('substitui quando a nova exportação contém a antiga', () => {
    const plan = planMerge(old, [msg('a', 1), msg('b', 2), msg('c', 3)]);
    expect(plan.kind).toBe('replace');
  });

  it('mantém quando a antiga já contém a nova', () => {
    expect(planMerge(old, [msg('b', 2)]).kind).toBe('keep');
  });

  it('une e ordena por data quando cada uma tem algo exclusivo', () => {
    const plan = planMerge(old, [msg('b', 2), msg('z', 0), msg('c', 3)]);
    expect(plan.kind).toBe('union');
    if (plan.kind !== 'union') return;
    expect(plan.messages.map((m) => m.key)).toEqual(['z', 'a', 'b', 'c']);
    expect(plan.added).toBe(2);
  });
});

describe('suggestMe', () => {
  it('encontra o participante comum a todas as conversas', () => {
    expect(suggestMe([{ participants: ['Eu', 'Ana'] }, { participants: ['Bruno', 'Eu'] }])).toBe(
      'Eu',
    );
  });

  it('ignora conversas vazias e tolera uma conversa sem "eu"', () => {
    expect(
      suggestMe([
        { participants: ['Eu', 'Ana'] },
        { participants: [] },
        { participants: ['Bruno', 'Eu'] },
        { participants: ['Carla'] },
        { participants: ['Eu', 'Diego'] },
      ]),
    ).toBe('Eu');
  });

  it('ignora conversas em que o export já chama o usuário de "Você"', () => {
    expect(
      suggestMe([
        { participants: ['Eu Mesmo', 'Ana'] },
        { participants: ['Bruno', 'Eu Mesmo'] },
        { participants: ['Você', 'Carla'] },
        { participants: ['Você', 'Diego'] },
        { participants: ['Você', 'Elisa'] },
      ]),
    ).toBe('Eu Mesmo');
    expect(isSelfAlias('Você')).toBe(true);
    expect(isSelfAlias('You')).toBe(true);
    expect(isSelfAlias('Vocês')).toBe(false);
  });

  it('não sugere com uma conversa só ou com ambiguidade', () => {
    expect(suggestMe([{ participants: ['Eu', 'Ana'] }])).toBeNull();
    expect(
      suggestMe([{ participants: ['Eu', 'Ana'] }, { participants: ['Ana', 'Eu'] }]),
    ).toBeNull();
  });
});
