import { ArrowLeft, Film, Link2, Play } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { MessageRecord } from '@/core/db/schema';
import { useInView } from '@/hooks/useInView';
import { useMediaUrl } from '@/hooks/useMediaUrl';
import { formatDate } from '@/lib/format';
import { tokenize, type Token } from '@/lib/whatsappFormat';
import { useLightbox } from '@/state/lightbox';
import { AudioPlayer } from './AudioPlayer';
import { ContactMedia, DocumentMedia } from './FileMedia';

type Tab = 'media' | 'docs' | 'audio' | 'links';

/** Todas as mídias, documentos, áudios e links de uma conversa. */
export function MediaGallery({
  chatId,
  messages,
  me,
  onClose,
}: {
  chatId: string;
  messages: MessageRecord[];
  me: string | undefined;
  onClose: () => void;
}) {
  const groups = useMemo(() => groupMessages(messages), [messages]);
  const [tab, setTab] = useState<Tab>('media');
  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: 'media', label: 'Mídia', count: groups.media.length },
    { id: 'docs', label: 'Documentos', count: groups.docs.length },
    { id: 'audio', label: 'Áudios', count: groups.audio.length },
    { id: 'links', label: 'Links', count: groups.links.length },
  ];

  return (
    <div className="absolute inset-0 z-20 flex flex-col bg-white dark:bg-panel-dark">
      <header className="flex shrink-0 items-center gap-2 border-b border-slate-200 px-2 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] dark:border-white/10">
        <button
          type="button"
          onClick={onClose}
          className="grid size-10 place-items-center rounded-full hover:bg-slate-100 dark:hover:bg-white/10"
          aria-label="Voltar para a conversa"
        >
          <ArrowLeft className="size-5" aria-hidden />
        </button>
        <h2 className="font-medium">Mídia, documentos e links</h2>
      </header>
      <div role="tablist" className="flex shrink-0 gap-1 overflow-x-auto px-2 py-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-medium ${
              tab === t.id
                ? 'bg-brand-100 text-brand-900 dark:bg-brand-900/60 dark:text-brand-100'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10'
            }`}
          >
            {t.label} <span className="opacity-60">{t.count}</span>
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {tab === 'media' &&
          (groups.media.length === 0 ? (
            <Empty text="Nenhuma foto, vídeo ou figurinha." />
          ) : (
            <div className="grid grid-cols-3 gap-1 sm:grid-cols-4 lg:grid-cols-5">
              {groups.media.map((m) => (
                <Thumbnail key={m.seq} message={m} />
              ))}
            </div>
          ))}

        {tab === 'docs' &&
          (groups.docs.length === 0 ? (
            <Empty text="Nenhum documento." />
          ) : (
            <ul className="space-y-2 px-1">
              {groups.docs.map((m) => (
                <li key={m.seq}>
                  <ItemMeta message={m} />
                  {m.attachment!.kind === 'contact' ? (
                    <ContactMedia chatId={chatId} fileName={m.attachment!.fileName} />
                  ) : (
                    <DocumentMedia
                      chatId={chatId}
                      fileName={m.attachment!.fileName}
                      displayName={m.attachment!.displayName}
                      pages={m.attachment!.pages}
                    />
                  )}
                </li>
              ))}
            </ul>
          ))}

        {tab === 'audio' &&
          (groups.audio.length === 0 ? (
            <Empty text="Nenhum áudio." />
          ) : (
            <ul className="space-y-3 px-1">
              {groups.audio.map((m) => (
                <li key={m.seq}>
                  <ItemMeta message={m} />
                  <AudioPlayer
                    chatId={chatId}
                    fileName={m.attachment!.fileName}
                    voice={m.attachment!.voice}
                    mine={!!me && m.author === me}
                  />
                </li>
              ))}
            </ul>
          ))}

        {tab === 'links' &&
          (groups.links.length === 0 ? (
            <Empty text="Nenhum link." />
          ) : (
            <ul className="divide-y divide-slate-100 px-1 dark:divide-white/5">
              {groups.links.map(({ message, href, text }, i) => (
                <li key={`${message.seq}-${i}`} className="py-2">
                  <ItemMeta message={message} />
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="flex items-start gap-2 text-sm break-all text-sky-700 hover:underline dark:text-sky-400"
                  >
                    <Link2 className="mt-0.5 size-4 shrink-0" aria-hidden />
                    {text}
                  </a>
                </li>
              ))}
            </ul>
          ))}
      </div>
    </div>
  );
}

function Thumbnail({ message: m }: { message: MessageRecord }) {
  const a = m.attachment!;
  const { ref, inView } = useInView<HTMLButtonElement>();
  const media = useMediaUrl(m.chatId, inView ? a.fileName : undefined);
  const open = useLightbox((s) => s.open);
  const visual = a.kind === 'image' || a.kind === 'video' || a.kind === 'gif';

  return (
    <button
      ref={ref}
      type="button"
      onClick={() => visual && open(m.chatId, a.fileName)}
      className={`relative aspect-square overflow-hidden rounded bg-slate-100 dark:bg-white/5 ${
        visual ? '' : 'cursor-default'
      }`}
      aria-label={visual ? 'Abrir em tela cheia' : 'Figurinha'}
    >
      {media.url &&
        (a.kind === 'image' || a.kind === 'sticker' ? (
          <img
            src={media.url}
            alt=""
            loading="lazy"
            decoding="async"
            className={`size-full ${a.kind === 'sticker' ? 'object-contain p-2' : 'object-cover'}`}
          />
        ) : (
          <video
            src={media.url}
            preload="metadata"
            muted
            playsInline
            className="size-full object-cover"
          />
        ))}
      {(a.kind === 'video' || a.kind === 'gif') && (
        <span className="absolute bottom-1 left-1 flex items-center gap-0.5 rounded bg-black/50 px-1 text-[0.65rem] font-semibold text-white">
          {a.kind === 'gif' ? 'GIF' : <Play className="size-3" aria-hidden />}
        </span>
      )}
      {!media.url && media.status !== 'missing' && (
        <Film
          className="absolute inset-0 m-auto size-6 text-slate-300 dark:text-slate-600"
          aria-hidden
        />
      )}
    </button>
  );
}

function ItemMeta({ message: m }: { message: MessageRecord }) {
  return (
    <p className="mb-1 text-xs text-slate-500 dark:text-slate-400">
      {m.author ?? 'Sistema'} · {formatDate(m.ts)}
    </p>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="py-12 text-center text-sm text-slate-500">{text}</p>;
}

function groupMessages(messages: readonly MessageRecord[]) {
  const media: MessageRecord[] = [];
  const docs: MessageRecord[] = [];
  const audio: MessageRecord[] = [];
  const links: { message: MessageRecord; href: string; text: string }[] = [];

  // Mais recentes primeiro, como no WhatsApp.
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i]!;
    const kind = m.attachment?.kind;
    if (kind === 'image' || kind === 'video' || kind === 'gif' || kind === 'sticker') media.push(m);
    else if (kind === 'audio') audio.push(m);
    else if (kind) docs.push(m);
    if (m.text && /https?:\/\/|www\./i.test(m.text)) {
      for (const t of flatLinks(tokenize(m.text))) links.push({ message: m, ...t });
    }
  }
  return { media, docs, audio, links };
}

function flatLinks(tokens: Token[]): { href: string; text: string }[] {
  return tokens.flatMap((t) =>
    t.type === 'link'
      ? [{ href: t.href, text: t.text }]
      : 'children' in t
        ? flatLinks(t.children)
        : [],
  );
}
