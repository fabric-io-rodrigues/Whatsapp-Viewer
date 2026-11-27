import { ChevronLeft, ChevronRight, Download, X } from 'lucide-react';
import { useCallback, useEffect, useRef } from 'react';
import { useMediaUrl } from '@/hooks/useMediaUrl';
import { formatDayLabel, formatTime } from '@/lib/chatUtils';
import { friendlyFileName } from '@/lib/files';
import { useLightbox } from '@/state/lightbox';

export interface LightboxItem {
  fileName: string;
  kind: 'image' | 'video' | 'gif';
  ts: number;
  author: string | null;
  caption: string;
}

/** Fotos e vídeos em tela cheia, com navegação (setas, teclado e deslizar). */
export function Lightbox({ chatId, items }: { chatId: string; items: LightboxItem[] }) {
  const current = useLightbox((s) => s.current);
  const open = useLightbox((s) => s.open);
  const close = useLightbox((s) => s.close);
  const index =
    current?.chatId === chatId ? items.findIndex((i) => i.fileName === current.fileName) : -1;
  const item = index >= 0 ? items[index] : undefined;
  const dialogRef = useRef<HTMLDivElement>(null);
  const touchX = useRef<number | null>(null);

  const go = useCallback(
    (delta: number) => {
      const next = items[index + delta];
      if (next) open(chatId, next.fileName);
    },
    [chatId, index, items, open],
  );

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
    };
    window.addEventListener('keydown', onKey);
    dialogRef.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [item, go, close]);

  if (!item) return null;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Mídia em tela cheia"
      tabIndex={-1}
      className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white outline-none"
      onTouchStart={(e) => (touchX.current = e.touches[0]?.clientX ?? null)}
      onTouchEnd={(e) => {
        const start = touchX.current;
        const end = e.changedTouches[0]?.clientX;
        touchX.current = null;
        if (start === null || end === undefined) return;
        if (end - start > 60) go(-1);
        else if (start - end > 60) go(1);
      }}
    >
      <header className="flex shrink-0 items-center gap-3 px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{item.author ?? 'Mídia'}</p>
          <p className="text-xs text-white/60">
            {item.ts > 0 ? `${formatDayLabel(item.ts)}, ${formatTime(item.ts)}` : ''} · {index + 1}{' '}
            de {items.length}
          </p>
        </div>
        <LightboxDownload chatId={chatId} fileName={item.fileName} />
        <button
          type="button"
          onClick={close}
          className="grid size-10 place-items-center rounded-full hover:bg-white/10"
          aria-label="Fechar"
        >
          <X className="size-6" aria-hidden />
        </button>
      </header>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-2">
        <LightboxMedia key={item.fileName} chatId={chatId} item={item} />
        {index > 0 && (
          <button
            type="button"
            onClick={() => go(-1)}
            className="absolute left-2 hidden size-12 place-items-center rounded-full bg-white/10 hover:bg-white/20 sm:grid"
            aria-label="Anterior"
          >
            <ChevronLeft className="size-7" aria-hidden />
          </button>
        )}
        {index < items.length - 1 && (
          <button
            type="button"
            onClick={() => go(1)}
            className="absolute right-2 hidden size-12 place-items-center rounded-full bg-white/10 hover:bg-white/20 sm:grid"
            aria-label="Próxima"
          >
            <ChevronRight className="size-7" aria-hidden />
          </button>
        )}
      </div>

      {item.caption && (
        <p className="mx-auto max-w-2xl shrink-0 px-4 py-3 text-center text-sm whitespace-pre-wrap text-white/90">
          {item.caption}
        </p>
      )}
      <div className="h-[env(safe-area-inset-bottom)] shrink-0" />
    </div>
  );
}

function LightboxMedia({ chatId, item }: { chatId: string; item: LightboxItem }) {
  const media = useMediaUrl(chatId, item.fileName);
  if (media.status === 'missing') return <p className="text-white/70">Arquivo não encontrado.</p>;
  if (!media.url) return <div className="size-16 animate-pulse rounded-full bg-white/10" />;
  if (item.kind === 'image') {
    return (
      <img src={media.url} alt={item.caption} className="max-h-full max-w-full object-contain" />
    );
  }
  return (
    <video
      src={media.url}
      controls={item.kind === 'video'}
      autoPlay
      loop={item.kind === 'gif'}
      muted={item.kind === 'gif'}
      playsInline
      className="max-h-full max-w-full"
    />
  );
}

function LightboxDownload({ chatId, fileName }: { chatId: string; fileName: string }) {
  const media = useMediaUrl(chatId, fileName);
  if (!media.url) return null;
  return (
    <a
      href={media.url}
      download={friendlyFileName(fileName)}
      className="grid size-10 place-items-center rounded-full hover:bg-white/10"
      aria-label="Baixar"
      title="Baixar"
    >
      <Download className="size-5" aria-hidden />
    </a>
  );
}
