/**
 * Tokenizador da formatação do WhatsApp:
 *   *negrito*  _itálico_  ~riscado~  `código`  ```bloco monoespaçado```  e links.
 *
 * Gera uma árvore de tokens que a UI transforma em elementos React — o texto da
 * conversa nunca é interpretado como HTML.
 */

export type Token =
  | { type: 'text'; text: string }
  | { type: 'bold' | 'italic' | 'strike'; children: Token[] }
  | { type: 'code'; text: string }
  | { type: 'pre'; text: string }
  | { type: 'link'; href: string; text: string };

const PRE = /```([\s\S]+?)```/g;

/** URLs http(s) e "www."; pontuação final (.,;:!?) fica fora do link. */
const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>"]*[^\s<>".,;:!?'")\]}]/giu;

const INLINE: { type: 'bold' | 'italic' | 'strike' | 'code'; re: RegExp }[] = [
  { type: 'code', re: /`([^`\n]+)`/gu },
  { type: 'bold', re: marker('\\*') },
  { type: 'italic', re: marker('_') },
  { type: 'strike', re: marker('~') },
];

/**
 * Marcador de formatação: abre no início ou após algo que não seja letra/número,
 * o conteúdo não começa nem termina com espaço, e fecha antes de algo que não
 * seja letra/número. Não atravessa quebras de linha.
 */
function marker(m: string): RegExp {
  return new RegExp(
    String.raw`(?<![\p{L}\p{N}])${m}(?=\S)([^\n]*?[^\s${m === '\\*' ? '*' : m}])${m}(?![\p{L}\p{N}])`,
    'gu',
  );
}

export function tokenize(text: string): Token[] {
  const out: Token[] = [];
  let last = 0;
  for (const m of text.matchAll(PRE)) {
    if (m.index > last) out.push(...tokenizeLinks(text.slice(last, m.index)));
    out.push({ type: 'pre', text: m[1]! });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(...tokenizeLinks(text.slice(last)));
  return out;
}

function tokenizeLinks(text: string): Token[] {
  const out: Token[] = [];
  let last = 0;
  for (const m of text.matchAll(URL_RE)) {
    if (m.index > last) out.push(...tokenizeInline(text.slice(last, m.index)));
    const raw = m[0];
    const href = /^www\./i.test(raw) ? `https://${raw}` : raw;
    out.push({ type: 'link', href, text: raw });
    last = m.index + raw.length;
  }
  if (last < text.length) out.push(...tokenizeInline(text.slice(last)));
  return out;
}

function tokenizeInline(text: string): Token[] {
  if (!text) return [];

  // Encontra o marcador que começa primeiro.
  let best: {
    type: (typeof INLINE)[number]['type'];
    index: number;
    full: string;
    inner: string;
  } | null = null;
  for (const { type, re } of INLINE) {
    re.lastIndex = 0;
    const m = re.exec(text);
    if (m && (!best || m.index < best.index)) {
      best = { type, index: m.index, full: m[0], inner: m[1]! };
    }
  }
  if (!best) return [{ type: 'text', text }];

  const out: Token[] = [];
  if (best.index > 0) out.push({ type: 'text', text: text.slice(0, best.index) });
  if (best.type === 'code') out.push({ type: 'code', text: best.inner });
  else out.push({ type: best.type, children: tokenizeInline(best.inner) });
  out.push(...tokenizeInline(text.slice(best.index + best.full.length)));
  return out;
}

const EMOJI_ONLY = /^(?:\p{Extended_Pictographic}|\p{Emoji_Component}|‍|️|\s)+$/u;

/** Mensagem só com 1 a 3 emojis → exibida maior. */
export function emojiOnlyCount(text: string): number {
  const t = text.trim();
  if (!t || !EMOJI_ONLY.test(t) || /^[\d#*\s]+$/.test(t)) return 0;
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  let n = 0;
  for (const s of segmenter.segment(t)) {
    if (s.segment.trim()) n++;
    if (n > 3) return 0;
  }
  return n;
}
