import { detectDateOrder, toTimestamp } from './dates';
import { detectFormat, matchHeader, splitAuthor } from './header';
import { extractMarkers } from './markers';
import { cleanAuthor, normalizeText, stripBidi } from './normalize';
import { ChatParseError, type ParseOptions, type ParsedChat, type ParsedMessage } from './types';

interface RawEntry {
  date: string;
  time: string;
  rest: string;
  /** Linhas de continuação (mensagem multilinha). */
  more: string[];
}

/** Frases de sistema que indicam conversa em grupo. */
const GROUP_HINTS =
  /(criou (o )?grupo|created (the )?group|creó (el )?grupo|adicionou|added|añadió|mudou o (assunto|nome)|changed the (subject|group)|cambió el asunto|saiu|left$|salió|removeu|removed|eliminó a)/i;

/**
 * Converte o texto de uma conversa exportada do WhatsApp em mensagens estruturadas.
 * Função pura: não acessa DOM, arquivos nem rede.
 */
export function parseChat(input: string, options: ParseOptions = {}): ParsedChat {
  const normalized = normalizeText(input);
  const lines = normalized.split('\n');
  const format = detectFormat(lines);
  if (!format) {
    // Exportação sem nenhuma mensagem: arquivo vazio ou só com o aviso de criptografia.
    const text = stripBidi(normalized).trim();
    if (!text || (lines.length <= 5 && ENCRYPTION_NOTICE.test(text))) {
      return emptyChat(text);
    }
    throw new ChatParseError('O arquivo não parece ser uma conversa exportada do WhatsApp.');
  }

  // 1ª passada: agrupa linhas em entradas (cabeçalho + continuação).
  const entries: RawEntry[] = [];
  const preamble: string[] = [];
  for (const line of lines) {
    const h = matchHeader(line, format);
    if (h) {
      entries.push({ ...h, more: [] });
    } else if (entries.length > 0) {
      entries[entries.length - 1]!.more.push(line);
    } else if (line.trim()) {
      preamble.push(line);
    }
  }

  // 2ª passada: ordem da data considerando todas as entradas.
  const detected = detectDateOrder(entries, options.locale);
  const dateOrder = options.dateOrder ?? detected.order;
  const dateOrderAmbiguous = options.dateOrder ? false : detected.ambiguous;

  const warnings: string[] = [];
  const messages: ParsedMessage[] = [];
  const participants = new Set<string>();
  let invalidDates = 0;
  let lastValidTs = Number.NaN;
  let firstTs: number | null = null;
  let lastTs: number | null = null;
  let groupHint = false;

  for (const entry of entries) {
    let ts = toTimestamp(entry.date, entry.time, dateOrder);
    if (Number.isNaN(ts)) {
      invalidDates++;
      ts = Number.isNaN(lastValidTs) ? 0 : lastValidTs;
    } else {
      lastValidTs = ts;
      firstTs = firstTs === null ? ts : Math.min(firstTs, ts);
      lastTs = lastTs === null ? ts : Math.max(lastTs, ts);
    }

    const { author: rawAuthor, text: firstLine } = splitAuthor(entry.rest);
    const fullText = trimTrailingBlankLines([firstLine, ...entry.more]).join('\n');
    const markers = extractMarkers(fullText);

    let author = rawAuthor === null ? null : cleanAuthor(rawAuthor);
    // iOS atribui mensagens de sistema ao nome da conversa, com LRM no início do texto.
    const system = author === null || author === '' || (format === 'ios' && markers.lrmUnknown);
    if (system) author = null;

    const flags = { ...markers.flags, ...(system ? { system: true } : {}) };
    const msg: ParsedMessage = {
      seq: messages.length,
      ts,
      author,
      text: system && !markers.flags.call ? stripBidi(fullText).trim() : markers.text,
    };
    if (markers.attachment) msg.attachment = markers.attachment;
    if (Object.keys(flags).length > 0) msg.flags = flags;
    messages.push(msg);

    if (author) participants.add(author);
    else if (GROUP_HINTS.test(msg.text)) groupHint = true;
  }

  if (preamble.length > 0) {
    messages.unshift({
      seq: -1,
      ts: firstTs ?? 0,
      author: null,
      text: stripBidi(preamble.join('\n')).trim(),
      flags: { system: true },
    });
    messages.forEach((m, i) => (m.seq = i));
  }

  if (invalidDates > 0) warnings.push(`${invalidDates} mensagem(ns) com data inválida.`);
  if (dateOrderAmbiguous) {
    warnings.push('Não foi possível ter certeza se as datas são dia/mês ou mês/dia.');
  }

  return {
    format,
    dateOrder,
    dateOrderAmbiguous,
    messages,
    participants: [...participants],
    isGroup: participants.size > 2 || groupHint,
    firstTs,
    lastTs,
    warnings,
  };
}

/** Aviso de criptografia que abre toda conversa exportada. */
const ENCRYPTION_NOTICE =
  /criptografia de ponta a ponta|end-to-end encrypted|cifrad[oa]s? de extremo a extremo/i;

export const EMPTY_CHAT_WARNING = 'Esta exportação não contém mensagens.';

function emptyChat(notice: string): ParsedChat {
  return {
    format: 'ios',
    dateOrder: 'dmy',
    dateOrderAmbiguous: false,
    messages: notice
      ? [{ seq: 0, ts: 0, author: null, text: notice, flags: { system: true } }]
      : [],
    participants: [],
    isGroup: false,
    firstTs: null,
    lastTs: null,
    warnings: [EMPTY_CHAT_WARNING],
  };
}

function trimTrailingBlankLines(lines: string[]): string[] {
  let end = lines.length;
  while (end > 1 && !lines[end - 1]!.trim()) end--;
  return end === lines.length ? lines : lines.slice(0, end);
}
