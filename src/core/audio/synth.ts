/**
 * Real Rubik's cube turn recordings, prepared as a compact PCM bank.
 * The original CC0 files and reproducible preparation script are documented in
 * src/assets/audio/README.md. No decoding or network request occurs per turn.
 * The recordings are a chunk of their own, loaded once with `loadSoundBank`, so
 * they never hold up the first paint.
 */
import segments from '../../assets/audio/segments.json';

export interface SoundBank {
  readonly rate: number;
  readonly friction: readonly Float32Array[];
  readonly rattles: readonly Float32Array[];
  readonly snaps: readonly Float32Array[];
}

export const BANK_SIZES = {
  friction: segments.friction.length,
  rattles: segments.rattles.length,
  snaps: segments.snaps.length,
} as const;

let source: SoundBank | null = null;
let loading: Promise<void> | null = null;

function unpack(wav: string): SoundBank {
  const binary = atob(wav.slice(wav.indexOf(',') + 1));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
  const view = new DataView(bytes.buffer);
  const read = ([start, length]: number[]): Float32Array => {
    const samples = new Float32Array(length!);
    for (let i = 0; i < samples.length; i++) samples[i] = view.getInt16(44 + (start! + i) * 2, true) / 32768;
    return samples;
  };
  return {
    rate: segments.rate,
    friction: segments.friction.map(read),
    rattles: segments.rattles.map(read),
    snaps: segments.snaps.map(read),
  };
}

/** Loads the recordings (once; a failed load can be tried again). */
export function loadSoundBank(): Promise<void> {
  loading ??= import('../../assets/audio/cube-turn-bank.wav?inline').then(
    (wav) => {
      source = unpack(wav.default);
    },
    (error: unknown) => {
      loading = null;
      throw error;
    },
  );
  return loading;
}

export const soundBankLoaded = (): boolean => source !== null;

function resample(input: Float32Array, from: number, to: number): Float32Array {
  if (from === to) return input;
  const output = new Float32Array(Math.max(1, Math.round(input.length * to / from)));
  for (let i = 0; i < output.length; i++) {
    const at = i * from / to;
    const left = Math.min(input.length - 1, Math.floor(at));
    const right = Math.min(input.length - 1, left + 1);
    const u = at - left;
    output[i] = input[left]! * (1 - u) + input[right]! * u;
  }
  return output;
}

/** The loaded recordings at `rate`, in fresh arrays because the Web Audio buffers own their copied samples. */
export function renderSoundBank(rate: number): SoundBank {
  if (!source) throw new Error('The sound bank is not loaded.');
  const bank = source;
  const atRate = (samples: readonly Float32Array[]) => samples.map((x) => resample(x, bank.rate, rate).slice());
  return { rate, friction: atRate(bank.friction), rattles: atRate(bank.rattles), snaps: atRate(bank.snaps) };
}
