import { describe, expect, it } from 'vitest';
import { emojiOnlyCount, tokenize, type Token } from './whatsappFormat';

/** Representação compacta para comparar: *b*, _i_, ~s~, `c`, [link](href). */
function show(tokens: Token[]): string {
  return tokens
    .map((t) => {
      switch (t.type) {
        case 'text':
          return t.text;
        case 'bold':
          return `<b>${show(t.children)}</b>`;
        case 'italic':
          return `<i>${show(t.children)}</i>`;
        case 'strike':
          return `<s>${show(t.children)}</s>`;
        case 'code':
          return `<code>${t.text}</code>`;
        case 'pre':
          return `<pre>${t.text}</pre>`;
        case 'link':
          return `<a ${t.href}>${t.text}</a>`;
      }
    })
    .join('');
}

const fmt = (s: string) => show(tokenize(s));

describe('tokenize', () => {
  it('texto simples', () => {
    expect(fmt('olá mundo')).toBe('olá mundo');
  });

  it('negrito, itálico, riscado e código', () => {
    expect(fmt('um *dois* três')).toBe('um <b>dois</b> três');
    expect(fmt('_itálico_ e ~riscado~')).toBe('<i>itálico</i> e <s>riscado</s>');
    expect(fmt('use `npm test` agora')).toBe('use <code>npm test</code> agora');
  });

  it('aninhamento', () => {
    expect(fmt('*_ambos_*')).toBe('<b><i>ambos</i></b>');
    expect(fmt('*negrito com _itálico_ dentro*')).toBe('<b>negrito com <i>itálico</i> dentro</b>');
  });

  it('não formata no meio de palavras nem com espaços nas bordas', () => {
    expect(fmt('2*3*4')).toBe('2*3*4');
    expect(fmt('nome_do_arquivo.txt')).toBe('nome_do_arquivo.txt');
    expect(fmt('* não * é negrito')).toBe('* não * é negrito');
    expect(fmt('preço *')).toBe('preço *');
  });

  it('aceita pontuação em volta', () => {
    expect(fmt('(*sim*)!')).toBe('(<b>sim</b>)!');
  });

  it('não atravessa linhas', () => {
    expect(fmt('*linha 1\nlinha 2*')).toBe('*linha 1\nlinha 2*');
  });

  it('bloco monoespaçado preserva o conteúdo', () => {
    expect(fmt('antes ```*não* formata``` depois')).toBe('antes <pre>*não* formata</pre> depois');
  });

  it('links', () => {
    expect(fmt('veja https://exemplo.com/a_b_c.')).toBe(
      'veja <a https://exemplo.com/a_b_c>https://exemplo.com/a_b_c</a>.',
    );
    expect(fmt('www.exemplo.com.br')).toBe('<a https://www.exemplo.com.br>www.exemplo.com.br</a>');
    expect(fmt('(https://exemplo.com/x?q=1)')).toBe(
      '(<a https://exemplo.com/x?q=1>https://exemplo.com/x?q=1</a>)',
    );
  });

  it('não cria links para esquemas perigosos', () => {
    expect(fmt('javascript:alert(1)')).toBe('javascript:alert(1)');
  });
});

describe('emojiOnlyCount', () => {
  it('conta mensagens só com emojis', () => {
    expect(emojiOnlyCount('😀')).toBe(1);
    expect(emojiOnlyCount('👍🏽 ❤️')).toBe(2);
    expect(emojiOnlyCount('👨‍👩‍👧')).toBe(1);
  });

  it('ignora textos, números e muitos emojis', () => {
    expect(emojiOnlyCount('oi 😀')).toBe(0);
    expect(emojiOnlyCount('123')).toBe(0);
    expect(emojiOnlyCount('😀😀😀😀')).toBe(0);
    expect(emojiOnlyCount('')).toBe(0);
  });
});
