import type { MediaKind } from './types';

const IMAGE_EXT = /\.(jpe?g|png|heic|heif|bmp|tiff?)$/i;
const VIDEO_EXT = /\.(mp4|mov|3gp|m4v|mkv|webm|avi)$/i;
const AUDIO_EXT = /\.(opus|ogg|oga|m4a|mp3|aac|amr|wav|flac)$/i;

/**
 * Descobre o tipo de mídia pelo nome do arquivo.
 *
 * iOS:     00000012-PHOTO-2026-01-02-10-20-30.jpg, …-AUDIO-…opus, …-STICKER-…webp, …-GIF-…mp4
 * Android: IMG-20260102-WA0001.jpg, PTT-…opus, AUD-…, VID-…, STK-…webp, DOC-…
 */
export function mediaKindFromFileName(fileName: string): { kind: MediaKind; voice?: boolean } {
  const name = fileName.replace(/^\d{8}-/, '');
  const upper = name.toUpperCase();

  if (/\.vcf$/i.test(name)) return { kind: 'contact' };
  if (upper.startsWith('STICKER-') || upper.startsWith('STK-')) return { kind: 'sticker' };
  if (upper.startsWith('GIF-')) return { kind: 'gif' };
  if (upper.startsWith('PTT-')) return { kind: 'audio', voice: true };
  if (upper.startsWith('AUDIO-') && /\.opus$/i.test(name)) return { kind: 'audio', voice: true };
  if (upper.startsWith('PHOTO-') || upper.startsWith('IMG-')) {
    if (IMAGE_EXT.test(name) || /\.webp$/i.test(name)) return { kind: 'image' };
  }
  if (upper.startsWith('VIDEO-') || upper.startsWith('VID-')) {
    if (VIDEO_EXT.test(name)) return { kind: 'video' };
  }
  if (upper.startsWith('AUDIO-') || upper.startsWith('AUD-')) {
    if (AUDIO_EXT.test(name)) return { kind: 'audio' };
  }
  if (upper.startsWith('DOC-')) return { kind: 'document' };

  if (/\.webp$/i.test(name)) return { kind: 'sticker' };
  if (/\.gif$/i.test(name)) return { kind: 'gif' };
  if (IMAGE_EXT.test(name)) return { kind: 'image' };
  if (VIDEO_EXT.test(name)) return { kind: 'video' };
  if (AUDIO_EXT.test(name)) return { kind: 'audio' };
  return { kind: 'document' };
}

/** Tipo de arquivo que o navegador deve usar ao exibir a mídia. */
export function mimeTypeFromFileName(fileName: string): string {
  const ext = /\.([a-z0-9]+)$/i.exec(fileName)?.[1]?.toLowerCase() ?? '';
  return MIME[ext] ?? 'application/octet-stream';
}

const MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
  bmp: 'image/bmp',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  '3gp': 'video/3gpp',
  webm: 'video/webm',
  opus: 'audio/ogg; codecs=opus',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  m4a: 'audio/mp4',
  mp3: 'audio/mpeg',
  aac: 'audio/aac',
  amr: 'audio/amr',
  wav: 'audio/wav',
  pdf: 'application/pdf',
  vcf: 'text/vcard',
  txt: 'text/plain',
};
