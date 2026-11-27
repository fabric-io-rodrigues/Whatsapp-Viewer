import { Download, Mic, Pause, Play, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useMediaUrl } from '@/hooks/useMediaUrl';
import { friendlyFileName } from '@/lib/files';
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

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

interface Props {
  chatId: string;
  fileName: string;
  voice?: boolean;
  mine?: boolean;
}

/** Player de áudio/mensagem de voz: play/pause, barra, duração e velocidade. */
export function AudioPlayer({ chatId, fileName, voice, mine }: Props) {
  const media = useMediaUrl(chatId, fileName);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(readSpeed);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = speed;
  }, [speed, media.url]);

  useEffect(
    () => () => {
      if (playing === audioRef.current) playing = null;
    },
    [],
  );

  if (media.status === 'missing') return <MissingMedia label="Áudio não encontrado no arquivo" />;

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
      <div className="mb-1 flex items-center gap-2 text-sm">
        <Volume2 className="size-5 shrink-0 text-slate-500" aria-hidden />
        <span className="text-slate-600 dark:text-slate-300">
          Este navegador não consegue tocar o áudio.
        </span>
        <a
          href={media.url}
          download={friendlyFileName(fileName)}
          className="ml-auto inline-flex items-center gap-1 font-medium text-brand-700 dark:text-brand-400"
        >
          <Download className="size-4" aria-hidden /> Baixar
        </a>
      </div>
    );
  }

  const progress = duration > 0 ? (current / duration) * 100 : 0;

  return (
    <div className="mb-1 flex w-64 max-w-full items-center gap-2 sm:w-72">
      <span
        className={`relative grid size-11 shrink-0 place-items-center rounded-full ${
          mine ? 'bg-brand-600/15 dark:bg-white/10' : 'bg-slate-200 dark:bg-white/10'
        }`}
        aria-hidden
      >
        {voice ? (
          <Mic className="size-5 text-brand-700 dark:text-brand-400" />
        ) : (
          <Volume2 className="size-5 text-slate-500" />
        )}
      </span>
      <button
        type="button"
        onClick={toggle}
        disabled={!media.url}
        className="grid size-9 shrink-0 place-items-center rounded-full text-slate-600 hover:bg-black/5 disabled:opacity-40 dark:text-slate-200 dark:hover:bg-white/10"
        aria-label={isPlaying ? 'Pausar áudio' : 'Tocar áudio'}
      >
        {isPlaying ? (
          <Pause className="size-6" aria-hidden />
        ) : (
          <Play className="size-6" aria-hidden />
        )}
      </button>
      <div className="min-w-0 flex-1">
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={current}
          onChange={(e) => {
            const audio = audioRef.current;
            if (audio) audio.currentTime = Number(e.target.value);
            setCurrent(Number(e.target.value));
          }}
          disabled={!duration}
          className="audio-range block w-full"
          style={{ ['--progress' as string]: `${progress}%` }}
          aria-label="Posição do áudio"
        />
        <div className="mt-0.5 flex items-center text-[0.68rem] text-slate-500 dark:text-slate-400">
          <span>{formatDuration(isPlaying || current > 0 ? current : duration)}</span>
          <button
            type="button"
            onClick={cycleSpeed}
            className="ml-auto rounded-full bg-black/10 px-1.5 py-px font-semibold text-slate-700 dark:bg-white/15 dark:text-slate-200"
            aria-label={`Velocidade ${speed}x. Clique para alterar.`}
          >
            {String(speed).replace('.', ',')}×
          </button>
        </div>
      </div>
      {media.url && (
        <audio
          ref={audioRef}
          src={media.url}
          preload="metadata"
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
          onDurationChange={(e) => setDuration(e.currentTarget.duration)}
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
