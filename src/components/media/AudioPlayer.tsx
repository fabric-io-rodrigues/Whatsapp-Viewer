import { Download, Headphones, Mic, Pause, Play, UserRound } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { isSelfAlias } from '@/core/import/merge';
import { useMediaUrl } from '@/hooks/useMediaUrl';
import { initials } from '@/lib/chatUtils';
import { friendlyFileName } from '@/lib/files';
import { loadWaveform, syntheticPeaks, type Waveform } from '@/lib/waveform';
import { MissingMedia } from './VisualMedia';

const SPEEDS = [1, 1.5, 2] as const;
const SPEED_KEY = 'wv:audio-speed';

function readSpeed(): number {
  try {
    const v = Number(localStorage.getItem(SPEED_KEY));
    return (SPEEDS as readonly number[]).includes(v) ? v : 1;
  } catch {
    return 1;
  }
}

/** Só um áudio toca por vez. */
let playing: HTMLAudioElement | null = null;

function formatDuration(seconds: number | undefined): string {
  if (seconds === undefined || !Number.isFinite(seconds) || seconds < 0) return '0:00';
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

interface Props {
  chatId: string;
  fileName: string;
  voice?: boolean;
  mine?: boolean;
  author?: string | null;
  /** Hora da mensagem, mostrada no canto inferior direito do player. */
  meta?: ReactNode;
}

/**
 * Balão de áudio: play/pause, onda sonora (clique/arraste para avançar), duração e,
 * para mensagens de voz, o "avatar" de quem gravou — que vira o botão de velocidade
 * enquanto o áudio toca.
 */
export function AudioPlayer({ chatId, fileName, voice, mine, author, meta }: Props) {
  const media = useMediaUrl(chatId, fileName);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [mediaDuration, setMediaDuration] = useState<number>();
  const [speed, setSpeed] = useState(readSpeed);
  const [failed, setFailed] = useState(false);
  const [wave, setWave] = useState<Waveform | null>(null);

  useEffect(() => {
    let active = true;
    void loadWaveform(chatId, fileName).then((w) => active && setWave(w));
    return () => {
      active = false;
    };
  }, [chatId, fileName]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = speed;
  }, [speed, media.url]);

  useEffect(
    () => () => {
      if (playing === audioRef.current) playing = null;
    },
    [],
  );

  if (media.status === 'missing' || media.status === 'lost')
    return <MissingMedia label="Áudio não encontrado no arquivo" lost={media.status === 'lost'} />;

  const duration = mediaDuration && Number.isFinite(mediaDuration) ? mediaDuration : wave?.duration;
  const progress = duration ? Math.min(1, current / duration) : 0;
  const peaks = wave?.peaks ?? syntheticPeaks(fileName);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      if (playing && playing !== audio) playing.pause();
      playing = audio;
      audio.playbackRate = speed;
      void audio.play().catch(() => setFailed(true));
    } else {
      audio.pause();
    }
  };

  const seekTo = (ratio: number) => {
    const audio = audioRef.current;
    if (!audio || !duration) return;
    const t = Math.max(0, Math.min(1, ratio)) * duration;
    audio.currentTime = t;
    setCurrent(t);
  };

  const seekFromPointer = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    seekTo((e.clientX - rect.left) / rect.width);
  };

  const onSliderKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!duration) return;
    if (e.key === 'ArrowRight') seekTo((current + 5) / duration);
    else if (e.key === 'ArrowLeft') seekTo((current - 5) / duration);
    else if (e.key === ' ' || e.key === 'Enter') toggle();
    else return;
    e.preventDefault();
  };

  const cycleSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed as (typeof SPEEDS)[number]) + 1) % SPEEDS.length]!;
    setSpeed(next);
    try {
      localStorage.setItem(SPEED_KEY, String(next));
    } catch {
      // preferência só nesta sessão
    }
  };

  if (failed && media.url) {
    return (
      <div className="flex w-64 max-w-full flex-col gap-1 py-1 text-sm">
        <span className="text-slate-600 dark:text-slate-300">
          Este navegador não consegue tocar o áudio.
        </span>
        <a
          href={media.url}
          download={friendlyFileName(fileName)}
          className="inline-flex items-center gap-1 font-medium text-brand-700 dark:text-brand-400"
        >
          <Download className="size-4" aria-hidden /> Baixar áudio
        </a>
        {meta && <div className="self-end">{meta}</div>}
      </div>
    );
  }

  // O play (size-7) tem a mesma altura da onda (h-7) e fica alinhado ao topo: os centros coincidem.
  // Avatar (voz) ou ícone (arquivo de áudio); vira o botão de velocidade enquanto toca.
  const side =
    isPlaying || current > 0 ? (
      <button
        type="button"
        onClick={cycleSpeed}
        className="grid h-7 min-w-11 shrink-0 place-items-center self-center rounded-full bg-black/10 px-2 text-sm font-semibold text-slate-700 dark:bg-white/15 dark:text-white"
        aria-label={`Velocidade ${speed}x. Clique para alterar.`}
      >
        {String(speed).replace('.', ',')}×
      </button>
    ) : voice ? (
      <span className="relative shrink-0" aria-hidden>
        <span className="grid size-12 place-items-center rounded-full bg-slate-400 text-sm font-semibold text-white dark:bg-slate-600">
          {author && !isSelfAlias(author) ? initials(author) : <UserRound className="size-6" />}
        </span>
        <span className="absolute bottom-0 left-0 grid size-5 place-items-center rounded-full bg-white text-sky-500 shadow-sm dark:bg-bubble-in-dark">
          <Mic className="size-3.5" />
        </span>
      </span>
    ) : (
      <span
        className="grid size-12 shrink-0 place-items-center rounded-full bg-orange-500 text-white"
        aria-hidden
      >
        <Headphones className="size-6" />
      </span>
    );

  return (
    <div
      className={`flex w-[17.5rem] max-w-full items-center gap-2 pt-0.5 ${mine ? 'flex-row-reverse' : ''}`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3 pl-1">
        <button
          type="button"
          onClick={toggle}
          disabled={!media.url}
          className="grid size-7 shrink-0 place-items-center rounded-full text-slate-600 hover:bg-black/5 disabled:opacity-40 dark:text-slate-200 dark:hover:bg-white/10"
          aria-label={isPlaying ? 'Pausar áudio' : 'Tocar áudio'}
        >
          {isPlaying ? (
            <Pause className="size-[1.125rem] fill-current" aria-hidden />
          ) : (
            <Play className="size-[1.125rem] translate-x-px fill-current" aria-hidden />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <div
            role="slider"
            tabIndex={0}
            aria-label="Posição do áudio"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration ?? 0)}
            aria-valuenow={Math.round(current)}
            aria-valuetext={`${formatDuration(current)} de ${formatDuration(duration)}`}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              seekFromPointer(e);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) seekFromPointer(e);
            }}
            onKeyDown={onSliderKey}
            className="relative flex h-7 cursor-pointer touch-none items-center gap-[2px] outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            {peaks.map((p, i) => (
              <span
                key={i}
                className={`min-w-0 flex-1 rounded-full ${
                  (i + 0.5) / peaks.length <= progress
                    ? 'bg-slate-600 dark:bg-slate-200'
                    : 'bg-slate-400/60 dark:bg-slate-400/50'
                }`}
                style={{ height: `${Math.max(12, p * 100)}%` }}
              />
            ))}
            <span
              className="pointer-events-none absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-500 shadow"
              style={{ left: `${progress * 100}%` }}
            />
          </div>
          <div className="mt-0.5 flex items-center justify-between gap-2 text-[0.68rem] leading-none text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">
              {formatDuration(isPlaying || current > 0 ? current : duration)}
            </span>
            {meta}
          </div>
        </div>
      </div>

      {side}

      {media.url && (
        <audio
          ref={audioRef}
          src={media.url}
          preload="metadata"
          onLoadedMetadata={(e) => setMediaDuration(e.currentTarget.duration)}
          onDurationChange={(e) => setMediaDuration(e.currentTarget.duration)}
          onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={(e) => {
            setIsPlaying(false);
            setCurrent(0);
            e.currentTarget.currentTime = 0;
          }}
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}
