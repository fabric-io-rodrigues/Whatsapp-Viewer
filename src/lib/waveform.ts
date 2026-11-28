import { db } from '@/core/db';
import { hash53 } from '@/core/import/keys';
import { readMedia } from '@/core/media/mediaStore';

/** Quantidade de barras desenhadas no balão de áudio. */
export const WAVE_BARS = 40;

export interface Waveform {
  /** Alturas normalizadas (0..1), uma por barra. */
  peaks: number[];
  /** Duração em segundos (quando foi possível decodificar). */
  duration?: number;
  /** true = desenho decorativo (o navegador não conseguiu decodificar o áudio). */
  synthetic?: boolean;
}

/**
 * Reduz as amostras do áudio a N barras (média do valor absoluto por janela),
 * normalizadas pela maior barra, com um piso para as barras nunca sumirem.
 */
export function computePeaks(samples: Float32Array, bars = WAVE_BARS): number[] {
  if (samples.length === 0) return new Array<number>(bars).fill(0.15);
  const size = Math.max(1, Math.floor(samples.length / bars));
  const raw: number[] = [];
  for (let b = 0; b < bars; b++) {
    let sum = 0;
    const start = b * size;
    const end = Math.min(samples.length, start + size);
    // amostragem com passo para não percorrer milhões de amostras
    const step = Math.max(1, Math.floor((end - start) / 400));
    let n = 0;
    for (let i = start; i < end; i += step) {
      sum += Math.abs(samples[i]!);
      n++;
    }
    raw.push(n ? sum / n : 0);
  }
  const max = Math.max(...raw);
  return raw.map((v) => (max > 0 ? Math.max(0.12, v / max) : 0.12));
}

/** Barras "decorativas" estáveis para quando não é possível decodificar o áudio. */
export function syntheticPeaks(seed: string, bars = WAVE_BARS): number[] {
  return Array.from({ length: bars }, (_, i) => 0.2 + ((hash53(seed, i) % 1000) / 1000) * 0.8);
}

const memory = new Map<string, Promise<Waveform>>();
let queue: Promise<unknown> = Promise.resolve();

/**
 * Onda sonora de um áudio salvo. Decodifica uma vez (Web Audio API, um por vez para
 * não sobrecarregar o celular) e guarda o resultado no banco local.
 */
export function loadWaveform(chatId: string, fileName: string): Promise<Waveform> {
  const key = `${chatId}\u0000${fileName}`;
  let p = memory.get(key);
  if (!p) {
    p = (async () => {
      const record = await db.media.get([chatId, fileName]);
      if (record?.peaks?.length) {
        return { peaks: record.peaks, duration: record.duration };
      }
      const decoded = (queue = queue
        .then(() => decode(chatId, fileName))
        .catch(() => null)) as Promise<Waveform | null>;
      const wave = await decoded;
      if (!wave) {
        memory.delete(key); // tenta de novo numa próxima vez (o arquivo pode voltar)
        return { peaks: syntheticPeaks(fileName), synthetic: true };
      }
      if (record) {
        await db.media
          .update([chatId, fileName], { peaks: wave.peaks, duration: wave.duration })
          .catch(() => undefined);
      }
      return wave;
    })();
    memory.set(key, p);
  }
  return p;
}

async function decode(chatId: string, fileName: string): Promise<Waveform | null> {
  const Ctx =
    typeof OfflineAudioContext !== 'undefined'
      ? OfflineAudioContext
      : (globalThis as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
          .webkitOfflineAudioContext;
  if (!Ctx) return null;
  const blob = await readMedia(db, chatId, fileName);
  if (!blob) return null;
  const ctx = new Ctx(1, 1, 8000);
  const buffer = await ctx.decodeAudioData(await blob.arrayBuffer());
  return { peaks: computePeaks(buffer.getChannelData(0)), duration: buffer.duration };
}
