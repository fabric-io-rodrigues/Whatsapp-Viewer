import {
  Ban,
  FileText,
  Film,
  ImageOff,
  MapPin,
  Mic,
  Phone,
  Sticker,
  UserRound,
  Video,
  Image as ImageIcon,
  type LucideIcon,
} from 'lucide-react';
import { memo } from 'react';
import type { MessageRecord } from '@/core/db/schema';
import type { MediaKind } from '@/core/parser/types';
import { authorColor, formatTime } from '@/lib/chatUtils';
import { emojiOnlyCount } from '@/lib/whatsappFormat';
import { FormattedText } from './FormattedText';

const KIND_ICON: Record<MediaKind, LucideIcon> = {
  image: ImageIcon,
  sticker: Sticker,
  audio: Mic,
  video: Film,
  gif: Film,
  document: FileText,
  contact: UserRound,
  other: FileText,
};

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
}

export const MessageBubble = memo(function MessageBubble({
  message: m,
  mine,
  groupStart,
  showAuthor,
}: Props) {
  if (m.flags?.system) {
    return (
      <div className="flex justify-center px-4 py-1">
        <p className="max-w-md rounded-lg bg-white/90 px-3 py-1.5 text-center text-xs text-slate-600 shadow-sm dark:bg-panel-2-dark dark:text-slate-300">
          {m.text}
        </p>
      </div>
    );
  }

  const jumbo = !m.attachment && !m.flags?.deleted ? emojiOnlyCount(m.text) : 0;

  return (
    <div
      className={`flex px-3 sm:px-[6%] ${mine ? 'justify-end' : 'justify-start'} ${
        groupStart ? 'pt-2' : 'pt-0.5'
      }`}
    >
      <div
        className={`relative max-w-[85%] min-w-[5.5rem] rounded-lg px-2.5 pt-1.5 pb-1 shadow-sm sm:max-w-[65%] ${
          mine ? 'bg-bubble-out dark:bg-bubble-out-dark' : 'bg-white dark:bg-bubble-in-dark'
        } ${groupStart ? (mine ? 'rounded-tr-none' : 'rounded-tl-none') : ''} ${
          jumbo ? '!bg-transparent !shadow-none' : ''
        }`}
      >
        {groupStart && <Tail mine={mine} hidden={jumbo > 0} />}

        {showAuthor && groupStart && m.author && (
          <p className={`mb-0.5 text-[0.8rem] font-medium ${authorColor(m.author)}`}>{m.author}</p>
        )}

        <Body message={m} jumbo={jumbo} />

        <p
          className={`float-right mt-1 ml-3 flex items-center gap-1 text-[0.68rem] leading-none text-slate-500 dark:text-slate-400 ${
            jumbo ? 'rounded bg-black/30 px-1 py-0.5 text-white' : ''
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

function Body({ message: m, jumbo }: { message: MessageRecord; jumbo: number }) {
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
        <ImageOff className="size-4" aria-hidden /> {OMITTED_LABEL[f.omittedMedia]}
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
      {m.attachment && <AttachmentPlaceholder message={m} />}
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
          <FormattedText text={m.text} />
        </p>
      )}
    </>
  );
}

/** Mídia ainda não renderizada (a exibição de mídias chega na Etapa 4). */
function AttachmentPlaceholder({ message: m }: { message: MessageRecord }) {
  const a = m.attachment!;
  const Icon = KIND_ICON[a.kind];
  const name = a.displayName ?? a.fileName.replace(/^\d{8}-/, '');
  return (
    <div className="mb-1 flex items-center gap-2 rounded-md bg-black/5 px-2 py-2 text-sm dark:bg-white/5">
      <Icon className="size-5 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden />
      <span className="min-w-0 truncate">{name}</span>
      {a.pages !== undefined && (
        <span className="shrink-0 text-xs text-slate-500">
          {a.pages} {a.pages === 1 ? 'página' : 'páginas'}
        </span>
      )}
    </div>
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
