/** Marca de direção esquerda→direita, usada pelo WhatsApp (iOS) como marcador. */
export const LRM = '\u200e';

/** Caracteres de controle bidirecional invisíveis (LRM, RLM, embeddings, isolates). */
const BIDI_CONTROLS = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

/** Espaços "especiais" que aparecem em horários (ex.: "5:51\u202fPM"). */
const SPECIAL_SPACES = /[\u00a0\u2007\u202f]/g;

/** Remove BOM e unifica quebras de linha. */
export function normalizeText(text: string): string {
  return text.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
}

export function stripBidi(text: string): string {
  return text.replace(BIDI_CONTROLS, '');
}

export function normalizeSpaces(text: string): string {
  return text.replace(SPECIAL_SPACES, ' ');
}

/** Limpa o nome do autor: controles invisíveis e o "~" usado para não-contatos. */
export function cleanAuthor(raw: string): string {
  return normalizeSpaces(stripBidi(raw)).replace(/^~\s*/, '').trim();
}
