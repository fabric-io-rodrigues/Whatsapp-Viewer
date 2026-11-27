export type ExportFormat = 'ios' | 'android';

/** Ordem dos campos da data no arquivo exportado. */
export type DateOrder = 'dmy' | 'mdy' | 'ymd';

export type MediaKind =
  'image' | 'sticker' | 'audio' | 'video' | 'gif' | 'document' | 'contact' | 'other';

export interface Attachment {
  /** Nome do arquivo exatamente como aparece no zip (com prefixo numérico, se houver). */
  fileName: string;
  /** Nome amigável (ex.: nome original de um documento). */
  displayName?: string;
  kind: MediaKind;
  /** Mensagem de voz gravada no app (PTT). */
  voice?: boolean;
  /** Nº de páginas informado no texto (documentos). */
  pages?: number;
}

export interface MessageFlags {
  /** Mensagem de sistema (criptografia, entrou no grupo, mudou o assunto…). */
  system?: boolean;
  deleted?: boolean;
  edited?: boolean;
  /** Mídia não incluída na exportação ("<Mídia oculta>", "imagem ocultada"…). */
  omittedMedia?: MediaKind;
  /** Chamada de voz/vídeo (perdida ou não). */
  call?: 'voice' | 'video';
  /** Localização compartilhada. */
  location?: { url: string; live?: boolean };
  /** Enquete. */
  poll?: boolean;
  /** Álbum de fotos (aparece como um marcador único quando a mídia não vem junto). */
  album?: boolean;
}

export interface ParsedMessage {
  /** Posição no arquivo (ordem de exibição). */
  seq: number;
  /** Data/hora em epoch ms, no fuso local do navegador. */
  ts: number;
  /** null para mensagens de sistema. */
  author: string | null;
  /** Texto sem marcadores de anexo/edição. Pode ser legenda de mídia. */
  text: string;
  attachment?: Attachment;
  flags?: MessageFlags;
}

export interface ParsedChat {
  format: ExportFormat;
  dateOrder: DateOrder;
  /** true quando não foi possível ter certeza se é dd/mm ou mm/dd. */
  dateOrderAmbiguous: boolean;
  messages: ParsedMessage[];
  /** Autores de mensagens (exclui sistema), na ordem em que aparecem. */
  participants: string[];
  isGroup: boolean;
  firstTs: number | null;
  lastTs: number | null;
  /** Avisos para mostrar ao usuário (ex.: datas ambíguas ou inválidas). */
  warnings: string[];
}

export interface ParseOptions {
  /** Força a ordem da data (override manual do usuário). */
  dateOrder?: DateOrder;
  /** Idioma preferido para desempatar dd/mm × mm/dd (ex.: navigator.language). */
  locale?: string;
}

export class ChatParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ChatParseError';
  }
}
