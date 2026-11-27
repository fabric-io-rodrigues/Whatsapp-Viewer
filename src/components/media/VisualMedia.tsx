import { FileQuestion, Play } from 'lucide-react';
import { useState } from 'react';
import { useMediaUrl } from '@/hooks/useMediaUrl';
import { useLightbox } from '@/state/lightbox';

interface Props {
  chatId: string;
  fileName: string;
}

/** Foto dentro do balão; clique abre em tela cheia. */
export function ImageMedia({ chatId, fileName }: Props) {
  const media = useMediaUrl(chatId, fileName);
  const open = useLightbox((s) => s.open);
  const [loaded, setLoaded] = useState(false);

  if (media.status === 'missing') return <MissingMedia label="Foto não encontrada no arquivo" />;
  return (
    <button
      type="button"
      onClick={() => open(chatId, fileName)}
      className="-mx-1.5 -mt-0.5 mb-1 block overflow-hidden rounded-md focus-visible:outline-2 focus-visible:outline-brand-500"
      aria-label="Abrir foto em tela cheia"
    >
      {media.url ? (
        <img
          src={media.url}
          alt=""
          decoding="async"
          onLoad={() => setLoaded(true)}
          className={`block max-h-80 w-full max-w-[280px] min-w-[180px] object-cover transition-opacity sm:max-w-[320px] ${
            loaded ? 'opacity-100' : 'min-h-40 opacity-0'
          }`}
        />
      ) : (
        <div className="h-48 w-[240px] animate-pulse bg-black/10 dark:bg-white/10" />
      )}
    </button>
  );
}

/** Figurinha: sem balão, tamanho fixo (pode ser animada). */
export function StickerMedia({ chatId, fileName }: Props) {
  const media = useMediaUrl(chatId, fileName);
  if (media.status === 'missing') return <MissingMedia label="Figurinha não encontrada" />;
  return media.url ? (
    <img
      src={media.url}
      alt="Figurinha"
      decoding="async"
      className="block size-36 object-contain"
    />
  ) : (
    <div className="size-36" />
  );
}

/** Vídeo com controles; carrega só os metadados até o usuário dar play. */
export function VideoMedia({ chatId, fileName }: Props) {
  const media = useMediaUrl(chatId, fileName);
  const open = useLightbox((s) => s.open);
  if (media.status === 'missing') return <MissingMedia label="Vídeo não encontrado no arquivo" />;
  if (!media.url) {
    return (
      <div className="mb-1 h-48 w-[240px] animate-pulse rounded-md bg-black/10 dark:bg-white/10" />
    );
  }
  return (
    <div className="group relative -mx-1.5 -mt-0.5 mb-1 overflow-hidden rounded-md bg-black">
      <video
        src={media.url}
        preload="metadata"
        playsInline
        controls
        className="block max-h-80 w-full max-w-[280px] min-w-[180px] sm:max-w-[320px]"
      />
      <button
        type="button"
        onClick={() => open(chatId, fileName)}
        className="absolute top-1.5 right-1.5 rounded-full bg-black/50 px-2 py-1 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
      >
        Tela cheia
      </button>
    </div>
  );
}

/** GIF (o WhatsApp exporta como .mp4): em loop, mudo, toca sozinho. */
export function GifMedia({ chatId, fileName }: Props) {
  const media = useMediaUrl(chatId, fileName);
  const [paused, setPaused] = useState(false);
  if (media.status === 'missing') return <MissingMedia label="GIF não encontrado no arquivo" />;
  if (!media.url) {
    return (
      <div className="mb-1 h-40 w-[220px] animate-pulse rounded-md bg-black/10 dark:bg-white/10" />
    );
  }
  return (
    <button
      type="button"
      onClick={(e) => {
        const video = e.currentTarget.querySelector('video');
        if (!video) return;
        if (video.paused) void video.play();
        else video.pause();
        setPaused(video.paused);
      }}
      className="relative -mx-1.5 -mt-0.5 mb-1 block overflow-hidden rounded-md"
      aria-label={paused ? 'Tocar GIF' : 'Pausar GIF'}
    >
      <video
        src={media.url}
        autoPlay
        loop
        muted
        playsInline
        className="block max-h-72 w-full max-w-[260px] min-w-[160px]"
      />
      <span className="absolute bottom-1.5 left-1.5 rounded bg-black/50 px-1.5 text-[0.65rem] font-semibold text-white">
        GIF
      </span>
      {paused && (
        <span className="absolute inset-0 grid place-items-center bg-black/20">
          <Play className="size-10 text-white" aria-hidden />
        </span>
      )}
    </button>
  );
}

export function MissingMedia({ label }: { label: string }) {
  return (
    <p className="mb-1 flex items-center gap-1.5 rounded-md bg-black/5 px-2 py-2 text-sm text-slate-500 italic dark:bg-white/5 dark:text-slate-400">
      <FileQuestion className="size-4 shrink-0" aria-hidden /> {label}
    </p>
  );
}
