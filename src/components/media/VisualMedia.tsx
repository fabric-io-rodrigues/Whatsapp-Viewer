import { FileQuestion, Play } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useMediaUrl } from '@/hooks/useMediaUrl';
import { useLightbox } from '@/state/lightbox';

interface Props {
  chatId: string;
  fileName: string;
  /** Hora da mensagem desenhada sobre a mídia (quando não há legenda). */
  meta?: ReactNode;
}

/** Faixa escura no rodapé da mídia para a hora ficar legível sobre qualquer imagem. */
function MetaOverlay({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <span className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-end rounded-b-md bg-gradient-to-t from-black/55 to-transparent px-2 pt-6 pb-1 text-white">
      {children}
    </span>
  );
}

/** Foto ocupando a largura do balão; clique abre em tela cheia. */
export function ImageMedia({ chatId, fileName, meta }: Props) {
  const media = useMediaUrl(chatId, fileName);
  const open = useLightbox((s) => s.open);
  const [loaded, setLoaded] = useState(false);

  if (media.status === 'missing' || media.status === 'lost')
    return <MissingMedia label="Foto não encontrada no arquivo" lost={media.status === 'lost'} />;
  return (
    <button
      type="button"
      onClick={() => open(chatId, fileName)}
      className="relative block w-full overflow-hidden rounded-md bg-black/5 focus-visible:outline-2 focus-visible:outline-brand-500 dark:bg-white/5"
      aria-label="Abrir foto em tela cheia"
    >
      {media.url ? (
        <img
          src={media.url}
          alt=""
          decoding="async"
          onLoad={() => setLoaded(true)}
          className={`block max-h-[22rem] w-full object-cover transition-opacity ${
            loaded ? 'opacity-100' : 'aspect-[4/3] opacity-0'
          }`}
        />
      ) : (
        <div className="aspect-[4/3] w-full animate-pulse" />
      )}
      <MetaOverlay>{meta}</MetaOverlay>
    </button>
  );
}

/** Figurinha: sem balão, tamanho fixo (pode ser animada). */
export function StickerMedia({ chatId, fileName }: Props) {
  const media = useMediaUrl(chatId, fileName);
  if (media.status === 'missing' || media.status === 'lost')
    return <MissingMedia label="Figurinha não encontrada" lost={media.status === 'lost'} />;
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

function formatDuration(seconds: number): string {
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Vídeo: mostra o primeiro quadro com botão de play, duração e hora; ao tocar, passa
 * a usar os controles do navegador. "Tela cheia" abre no visualizador.
 */
export function VideoMedia({ chatId, fileName, meta }: Props) {
  const media = useMediaUrl(chatId, fileName);
  const open = useLightbox((s) => s.open);
  const [started, setStarted] = useState(false);
  const [duration, setDuration] = useState<number>();

  if (media.status === 'missing' || media.status === 'lost')
    return <MissingMedia label="Vídeo não encontrado no arquivo" lost={media.status === 'lost'} />;
  if (!media.url) {
    return (
      <div className="aspect-video w-full animate-pulse rounded-md bg-black/10 dark:bg-white/10" />
    );
  }
  return (
    <div className="group relative overflow-hidden rounded-md bg-black">
      <video
        src={media.url}
        preload="metadata"
        playsInline
        controls={started}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        className="block max-h-[22rem] w-full"
      />
      {!started && (
        <button
          type="button"
          onClick={(e) => {
            setStarted(true);
            void e.currentTarget.parentElement?.querySelector('video')?.play();
          }}
          className="absolute inset-0 grid place-items-center"
          aria-label="Tocar vídeo"
        >
          <span className="grid size-14 place-items-center rounded-full bg-black/45 text-white backdrop-blur-sm">
            <Play className="size-7 translate-x-0.5 fill-current" aria-hidden />
          </span>
          {duration !== undefined && Number.isFinite(duration) && (
            <span className="absolute bottom-1 left-2 z-10 text-[0.68rem] text-white drop-shadow">
              {formatDuration(duration)}
            </span>
          )}
          <MetaOverlay>{meta}</MetaOverlay>
        </button>
      )}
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
export function GifMedia({ chatId, fileName, meta }: Props) {
  const media = useMediaUrl(chatId, fileName);
  const [paused, setPaused] = useState(false);
  if (media.status === 'missing' || media.status === 'lost')
    return <MissingMedia label="GIF não encontrado no arquivo" lost={media.status === 'lost'} />;
  if (!media.url) {
    return (
      <div className="aspect-square w-full animate-pulse rounded-md bg-black/10 dark:bg-white/10" />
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
      className="relative block w-full overflow-hidden rounded-md"
      aria-label={paused ? 'Tocar GIF' : 'Pausar GIF'}
    >
      <video
        src={media.url}
        autoPlay
        loop
        muted
        playsInline
        className="block max-h-[22rem] w-full"
      />
      <span className="absolute top-1.5 left-1.5 rounded bg-black/50 px-1.5 text-[0.65rem] font-semibold text-white">
        GIF
      </span>
      {paused && (
        <span className="absolute inset-0 grid place-items-center bg-black/20">
          <Play className="size-10 text-white" aria-hidden />
        </span>
      )}
      <MetaOverlay>{meta}</MetaOverlay>
    </button>
  );
}

export function MissingMedia({ label, lost }: { label: string; lost?: boolean }) {
  return (
    <p className="mb-1 flex items-start gap-1.5 rounded-md bg-black/5 px-2 py-2 text-sm text-slate-500 italic dark:bg-white/5 dark:text-slate-400">
      <FileQuestion className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>
        {lost
          ? 'Arquivo apagado deste aparelho pelo navegador. Importe o .zip de novo para recuperar.'
          : label}
      </span>
    </p>
  );
}
