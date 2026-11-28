import { Ban, ImageOff, MapPin, Phone, Video } from 'lucide-react';
import { memo } from 'react';
import type { MessageRecord } from '@/core/db/schema';
import type { MediaKind } from '@/core/parser/types';
import { authorColor, formatTime } from '@/lib/chatUtils';
import { emojiOnlyCount } from '@/lib/whatsappFormat';
import { Attachment } from '@/components/media/Attachment';
import { FormattedText } from './FormattedText';

const OMITTED_LABEL: Record<MediaKind, string> = {
  image: 'Foto não incluída na exportação',
  sticker: 'Figurinha não incluída na exportação',
  audio: 'Áudio não incluído na exportação',
  video: 'Vídeo não incluído na exportação',
  gif: 'GIF não incluído na exportação',
  document: 'Documento não incluído na exportação',
  contact: 'Contato não incluído na exportação',
  other: 'Mídia não incluída na exportação',
};

interface Props {
  message: MessageRecord;
  mine: boolean;
  groupStart: boolean;
  showAuthor: boolean;
  /** Termo de busca a destacar. */
  highlight?: string;
  /** Mensagem em foco (resultado de busca selecionado). */
  focused?: boolean;
}

export const MessageBubble = memo(function MessageBubble({
  message: m,
  mine,
  groupStart,
  showAuthor,
  highlight,
  focused,
}: Props) {
  if (m.flags?.system) {
    const CallIcon = m.flags.call === 'video' ? Video : m.flags.call ? Phone : null;
    return (
      <div className="flex justify-center px-4 py-1">
        <p className="flex max-w-md items-center gap-1.5 rounded-lg bg-white/90 px-3 py-1.5 text-center text-xs text-slate-600 shadow-sm dark:bg-panel-2-dark dark:text-slate-300">
          {CallIcon && <CallIcon className="size-3.5 shrink-0" aria-hidden />}
          <span>{m.text}</span>
          {CallIcon && m.ts > 0 && (
            <time className="text-slate-400" dateTime={new Date(m.ts).toISOString()}>
              {formatTime(m.ts)}
            </time>
          )}
        </p>
      </div>
    );
  }

  const jumbo = !m.attachment && !m.flags?.deleted ? emojiOnlyCount(m.text) : 0;
  // Figurinha sem legenda e emojis grandes aparecem sem balão, como no WhatsApp.
  const bare = jumbo > 0 || (m.attachment?.kind === 'sticker' && !m.text);

  return (
    <div
      className={`flex px-3 sm:px-[6%] ${mine ? 'justify-end' : 'justify-start'} ${
        groupStart ? 'pt-2' : 'pt-0.5'
      }`}
    >
      <div
        className={`relative max-w-[85%] min-w-[5.5rem] rounded-lg px-2.5 pt-1.5 pb-1 shadow-sm transition-shadow sm:max-w-[65%] ${
          focused ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-transparent' : ''
        } ${
          mine ? 'bg-bubble-out dark:bg-bubble-out-dark' : 'bg-white dark:bg-bubble-in-dark'
        } ${groupStart ? (mine ? 'rounded-tr-none' : 'rounded-tl-none') : ''} ${
          bare ? '!bg-transparent px-0 !shadow-none' : ''
        }`}
      >
        {groupStart && <Tail mine={mine} hidden={bare} />}

        {showAuthor && groupStart && m.author && (
          <p className={`mb-0.5 text-[0.8rem] font-medium ${authorColor(m.author)}`}>{m.author}</p>
        )}

        <Body message={m} jumbo={jumbo} mine={mine} highlight={highlight} />

        <p
          className={`float-right mt-1 ml-3 flex items-center gap-1 text-[0.68rem] leading-none text-slate-500 dark:text-slate-400 ${
            bare ? 'rounded bg-black/40 px-1 py-0.5 !text-white' : ''
          }`}
        >
          {m.flags?.edited && <span>editada</span>}
          <time dateTime={new Date(m.ts).toISOString()}>{formatTime(m.ts)}</time>
        </p>
        <div className="clear-both" />
      </div>
    </div>
  );
});

function Body({
  message: m,
  jumbo,
  mine,
  highlight,
}: {
  message: MessageRecord;
  jumbo: number;
  mine: boolean;
  highlight?: string;
}) {
  const f = m.flags;

  if (f?.deleted) {
    return (
      <p className="flex items-center gap-1.5 text-sm text-slate-500 italic dark:text-slate-400">
        <Ban className="size-4" aria-hidden /> Mensagem apagada
      </p>
    );
  }

  if (f?.omittedMedia) {
    return (
      <p className="flex items-center gap-1.5 text-sm text-slate-500 italic dark:text-slate-400">
        <ImageOff className="size-4" aria-hidden />{' '}
        {f.album ? 'Álbum não incluído na exportação' : OMITTED_LABEL[f.omittedMedia]}
      </p>
    );
  }

  if (f?.call) {
    const Icon = f.call === 'video' ? Video : Phone;
    return (
      <p className="flex items-center gap-1.5 text-sm">
        <Icon className="size-4 text-slate-500" aria-hidden /> {m.text}
      </p>
    );
  }

  return (
    <>
      {m.attachment && <Attachment message={m} mine={mine} />}
      {f?.location && (
        <a
          href={f.location.url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="mb-1 flex items-center gap-1.5 text-sm font-medium text-sky-700 dark:text-sky-400"
        >
          <MapPin className="size-4" aria-hidden />
          {f.location.live ? 'Localização em tempo real' : 'Localização'}
        </a>
      )}
      {m.text && (
        <p
          className={`break-words whitespace-pre-wrap ${
            jumbo ? (jumbo === 1 ? 'text-5xl' : 'text-4xl') + ' leading-tight' : 'text-[0.94rem]'
          }`}
        >
          <FormattedText text={m.text} highlight={highlight} />
        </p>
      )}
    </>
  );
}

function Tail({ mine, hidden }: { mine: boolean; hidden: boolean }) {
  if (hidden) return null;
  return (
    <svg
      viewBox="0 0 8 13"
      className={`absolute top-0 h-[13px] w-2 ${
        mine
          ? '-right-2 fill-bubble-out dark:fill-bubble-out-dark'
          : '-left-2 -scale-x-100 fill-white dark:fill-bubble-in-dark'
      }`}
      aria-hidden
    >
      <path d="M0 0h8L1.3 9.5C.6 10.5 0 10 0 9Z" />
    </svg>
  );
}
