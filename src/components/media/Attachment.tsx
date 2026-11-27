import type { MessageRecord } from '@/core/db/schema';
import { AudioPlayer } from './AudioPlayer';
import { ContactMedia, DocumentMedia } from './FileMedia';
import { GifMedia, ImageMedia, StickerMedia, VideoMedia } from './VisualMedia';

/** Renderiza o anexo de uma mensagem conforme o tipo de mídia. */
export function Attachment({ message, mine }: { message: MessageRecord; mine: boolean }) {
  const a = message.attachment;
  if (!a) return null;
  const props = { chatId: message.chatId, fileName: a.fileName };

  switch (a.kind) {
    case 'image':
      return <ImageMedia {...props} />;
    case 'sticker':
      return <StickerMedia {...props} />;
    case 'video':
      return <VideoMedia {...props} />;
    case 'gif':
      return <GifMedia {...props} />;
    case 'audio':
      return <AudioPlayer {...props} voice={a.voice} mine={mine} />;
    case 'contact':
      return <ContactMedia {...props} />;
    default:
      return <DocumentMedia {...props} displayName={a.displayName} pages={a.pages} />;
  }
}
