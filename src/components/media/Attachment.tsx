import type { ReactNode } from 'react';
import type { MessageRecord } from '@/core/db/schema';
import { AudioPlayer } from './AudioPlayer';
import { ContactMedia, DocumentMedia } from './FileMedia';
import { GifMedia, ImageMedia, StickerMedia, VideoMedia } from './VisualMedia';

/**
 * Renderiza o anexo de uma mensagem conforme o tipo de mídia.
 * `meta` (hora) é desenhado dentro da mídia quando a mensagem não tem legenda.
 */
export function Attachment({
  message,
  mine,
  meta,
}: {
  message: MessageRecord;
  mine: boolean;
  meta?: ReactNode;
}) {
  const a = message.attachment;
  if (!a) return null;
  const props = { chatId: message.chatId, fileName: a.fileName };

  switch (a.kind) {
    case 'image':
      return <ImageMedia {...props} meta={meta} />;
    case 'sticker':
      return <StickerMedia {...props} />;
    case 'video':
      return <VideoMedia {...props} meta={meta} />;
    case 'gif':
      return <GifMedia {...props} meta={meta} />;
    case 'audio':
      return (
        <AudioPlayer {...props} voice={a.voice} mine={mine} author={message.author} meta={meta} />
      );
    case 'contact':
      return <ContactMedia {...props} />;
    default:
      return <DocumentMedia {...props} displayName={a.displayName} pages={a.pages} />;
  }
}
