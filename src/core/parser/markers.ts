import { mediaKindFromFileName } from './media';
import { LRM, stripBidi } from './normalize';
import type { Attachment, MediaKind, MessageFlags } from './types';

/**
 * Reconhece os marcadores que o WhatsApp escreve no texto exportado
 * (anexos, mídia oculta, mensagem apagada/editada, chamadas, localização, enquetes).
 * Idiomas cobertos: pt, en, es (+ alguns de fr/de/it para anexos).
 */

// iOS: "<anexado: 00000012-PHOTO-….jpg>"
const IOS_ATTACHMENT =
  /<(?:anexado|attached|adjunto|anexo|allegato|pièce jointe|Anhang):\s*([^>]+?)\s*>/i;

// Android: "IMG-20260101-WA0001.jpg (arquivo anexado)"
const ANDROID_ATTACHMENT =
  /^(.+?\.[A-Za-z0-9]{1,6})\s\((?:arquivo anexado|file attached|archivo adjunto|fichier joint|Datei angehängt|file allegato)\)$/i;

// iOS documento: "Nome do arquivo.pdf • 3 páginas"
const DOCUMENT_META = /^(.+?)\s•\s(?:(\d+)\s(?:páginas?|pages?|Seiten?|pagine))?.*$/i;

// Android: "<Mídia oculta>"
const ANDROID_OMITTED =
  /^<(?:Mídia oculta|Media omitted|Multimedia omitido|Medien ausgeschlossen|Médias omis|Media omessi)>$/i;

// iOS: "imagem ocultada", "image omitted"… (algumas ferramentas escrevem entre < >)
const IOS_OMITTED: [RegExp, MediaKind][] = [
  [/^(?:imagem|image|imagen|foto)\s(?:ocultad[ao]|omitid[ao]|omitted|oculta)$/i, 'image'],
  [/^(?:mensagem de [áa]lbum|album message|mensaje de [áa]lbum)$/i, 'image'],
  [/^(?:vídeo|video)\s(?:ocultad[ao]|omitid[ao]|omitted|oculto)$/i, 'video'],
  [/^(?:áudio|audio)\s(?:ocultad[ao]|omitid[ao]|omitted|oculto)$/i, 'audio'],
  [/^(?:figurinha|sticker)\s(?:ocultad[ao]|omitid[ao]|omitted|oculta)$/i, 'sticker'],
  [/^GIF\s(?:ocultad[ao]|omitid[ao]|omitted|oculto)$/i, 'gif'],
  [/^(?:documento|document)\s(?:ocultad[ao]|omitid[ao]|omitted|oculto)$/i, 'document'],
  [
    /^(?:cartão de contato|contact card|tarjeta de contacto)\s(?:ocultad[ao]|omitid[ao]|omitted|oculta)$/i,
    'contact',
  ],
];

const DELETED =
  /^(?:Mensagem apagada|Esta mensagem foi apagada|Mensagem apagada pelo admin|Você apagou esta mensagem|This message was deleted|You deleted this message|Se eliminó este mensaje|Eliminaste este mensaje|Este mensaje fue eliminado)\.?$/i;

const EDITED_SUFFIX =
  /\s*<(?:Mensagem editada|This message was edited|Se editó este mensaje\.?|Mensaje editado)>$/i;

const CALL =
  /^(?:Chamada de (voz|vídeo)(?: perdida)?|(Voice|Video) call|Missed (voice|video) call|Llamada (?:perdida )?de (voz|video)|Videollamada perdida)\b/i;

const BARE_CALL =
  /^(?:-\s*)?\[(Ligação|Ligação de vídeo|Chamada|Chamada de vídeo|Call|Voice call|Video call|Llamada|Videollamada)\]$/i;

const LOCATION =
  /^(?:Localização|Location|Ubicación)(\s(?:em tempo real|ao vivo|live|en tiempo real))?:\s*(https?:\/\/\S+)/i;

const POLL = /^(?:ENQUETE|POLL|ENCUESTA):/;

export interface MarkerResult {
  text: string;
  attachment?: Attachment;
  flags: MessageFlags;
  /** O texto começava com LRM e não era um marcador conhecido (provável sistema, iOS). */
  lrmUnknown: boolean;
}

export function extractMarkers(rawText: string): MarkerResult {
  const flags: MessageFlags = {};
  const startsWithLrm = rawText.startsWith(LRM);
  let text = rawText;
  let attachment: Attachment | undefined;
  let known = false;

  // Edição: sufixo no final da mensagem.
  const plain = stripBidi(text);
  if (EDITED_SUFFIX.test(plain)) {
    flags.edited = true;
    text = plain.replace(EDITED_SUFFIX, '');
    known = true;
  }

  // Anexo iOS (pode estar no meio do texto, após o nome do documento).
  const ios = IOS_ATTACHMENT.exec(text);
  if (ios) {
    const fileName = stripBidi(ios[1]!).trim();
    const before = stripBidi(text.slice(0, ios.index)).trim();
    const after = stripBidi(text.slice(ios.index + ios[0].length)).trim();
    attachment = { fileName, ...mediaKindFromFileName(fileName) };
    let caption = [before, after].filter(Boolean).join('\n');

    // "Nome.pdf • 3 páginas" antes do marcador → nome amigável e páginas.
    const firstLine = before.split('\n')[0] ?? '';
    const doc = attachment.kind === 'document' ? DOCUMENT_META.exec(firstLine) : null;
    if (doc) {
      attachment.displayName = doc[1]!.trim();
      if (doc[2]) attachment.pages = Number(doc[2]);
      caption = [before.split('\n').slice(1).join('\n').trim(), after].filter(Boolean).join('\n');
    }
    return { text: caption, attachment, flags, lrmUnknown: false };
  }

  // Anexo Android: primeira linha "arquivo (arquivo anexado)", demais linhas = legenda.
  const [firstLine = '', ...restLines] = stripBidi(text).split('\n');
  const android = ANDROID_ATTACHMENT.exec(firstLine.trim());
  if (android) {
    const fileName = android[1]!.trim();
    attachment = { fileName, ...mediaKindFromFileName(fileName) };
    return { text: restLines.join('\n').trim(), attachment, flags, lrmUnknown: false };
  }

  const trimmed = stripBidi(text).trim();

  if (ANDROID_OMITTED.test(trimmed)) {
    flags.omittedMedia = 'other';
    return { text: '', flags, lrmUnknown: false };
  }
  const unbracketed = trimmed.replace(/^<(.+)>$/, '$1').trim();
  for (const [re, kind] of IOS_OMITTED) {
    if (re.test(unbracketed)) {
      flags.omittedMedia = kind;
      if (/[áa]lbum/i.test(unbracketed)) flags.album = true;
      return { text: '', flags, lrmUnknown: false };
    }
  }

  if (DELETED.test(trimmed)) {
    flags.deleted = true;
    return { text: '', flags, lrmUnknown: false };
  }

  // Registro de ligação de algumas ferramentas de exportação: "- [Ligação]".
  const bareCall = BARE_CALL.exec(trimmed);
  if (bareCall) {
    flags.call = /v[ií]deo/i.test(bareCall[1]!) ? 'video' : 'voice';
    return { text: bareCall[1]!, flags, lrmUnknown: false };
  }

  const call = CALL.exec(trimmed);
  if (call) {
    const kind = call[1] ?? call[2] ?? call[3] ?? call[4] ?? '';
    flags.call = /^v[ií]deo$/i.test(kind) || /^videollamada/i.test(trimmed) ? 'video' : 'voice';
    return { text: trimmed, flags, lrmUnknown: false };
  }

  const loc = LOCATION.exec(trimmed);
  if (loc) {
    flags.location = { url: loc[2]!, ...(loc[1] ? { live: true } : {}) };
    known = true;
  }

  if (POLL.test(trimmed)) {
    flags.poll = true;
    known = true;
  }

  return {
    text: stripBidi(text).trim(),
    flags,
    lrmUnknown: startsWithLrm && !known,
  };
}
