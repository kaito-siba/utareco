import type { FeatureVector } from './types';

const DEFAULT_SAMPLE_RATE = 44_100;
const DURATION_SCALE = 600;
const LOUDNESS_SCALE = 100;
const MFCC_SCALE = 100;
const MAX_CAPTURE_SECONDS = 30;
const EXTRA_CAPTURE_TIMEOUT_MS = 3_000;
const MIN_CAPTURE_TIMEOUT_MS = 4_000;
const MAX_CAPTURE_TIMEOUT_MS = 25_000;

interface EssentiaFeatureConfig {
  name: string;
  params?: Record<string, unknown>;
}

interface EssentiaLike {
  initialize?: () => Promise<boolean>;
  setAudioData(
    pcmData: number[] | Float32Array,
    sampleRate: number,
  ): Promise<boolean>;
  extractFeatures(features: EssentiaFeatureConfig[]): Promise<unknown>;
}

interface AudioSampleLike {
  channels?: Array<{
    frames?: number[];
  }>;
}

interface AudioStatusLike {
  didJustFinish?: boolean;
  currentTime?: number;
  duration?: number;
  playing?: boolean;
}

interface AudioPlayerLike {
  isAudioSamplingSupported: boolean;
  muted: boolean;
  volume: number;
  setAudioSamplingEnabled(enabled: boolean): void;
  addListener(
    eventName: 'audioSampleUpdate' | 'playbackStatusUpdate',
    listener: (event: unknown) => void,
  ): { remove(): void };
  play(): void;
  pause(): void;
  remove?(): void;
}

export interface EssentiaRecordingFeatureInput {
  durationSec: number;
  fileUri: string;
  sampleRate?: number;
}

const asRecord = (value: unknown): Record<string, unknown> | null => {
  if (typeof value !== 'object' || value === null) {
    return null;
  }

  return value as Record<string, unknown>;
};

const clamp = (value: number, min: number, max: number): number => {
  return Math.max(min, Math.min(max, value));
};

const resolveSampleRate = (sampleRate?: number): number => {
  if (!Number.isFinite(sampleRate) || !sampleRate || sampleRate <= 0) {
    return DEFAULT_SAMPLE_RATE;
  }

  return Math.floor(sampleRate);
};

const normalizeDuration = (durationSec: number): number => {
  return clamp(durationSec, 0, DURATION_SCALE) / DURATION_SCALE;
};

const normalizeLoudness = (loudness: number): number => {
  if (!Number.isFinite(loudness)) {
    return 0;
  }

  return clamp(Math.abs(loudness) / LOUDNESS_SCALE, 0, 1);
};

const normalizeMfcc = (value: number): number => {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return clamp(Math.abs(value) / MFCC_SCALE, 0, 1);
};

const collectNumbers = (value: unknown, target: number[]): void => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    target.push(value);
    return;
  }

  if (!Array.isArray(value)) {
    return;
  }

  for (const item of value) {
    collectNumbers(item, target);
  }
};

const readNumberSeries = (
  source: Record<string, unknown>,
  keys: readonly string[],
): number[] => {
  for (const key of keys) {
    const values: number[] = [];
    collectNumbers(source[key], values);
    if (values.length > 0) {
      return values;
    }
  }

  return [];
};

const readNumber = (
  source: Record<string, unknown>,
  keys: readonly string[],
): number | null => {
  const values = readNumberSeries(source, keys);
  if (values.length === 0) {
    return null;
  }

  const sum = values.reduce((acc, value) => acc + value, 0);
  return sum / values.length;
};

const resolveCaptureTimeoutMs = (durationSec: number): number => {
  const durationMs = Math.max(0, Math.round(durationSec * 1000));
  return clamp(
    durationMs + EXTRA_CAPTURE_TIMEOUT_MS,
    MIN_CAPTURE_TIMEOUT_MS,
    MAX_CAPTURE_TIMEOUT_MS,
  );
};

const shouldFinishSampling = (status: AudioStatusLike): boolean => {
  if (status.didJustFinish) {
    return true;
  }

  const duration = status.duration;
  const currentTime = status.currentTime;
  if (!Number.isFinite(duration) || !Number.isFinite(currentTime)) {
    return false;
  }

  return duration > 0 && currentTime >= duration && status.playing === false;
};

const samplePcmFromFileUri = async (
  fileUri: string,
  durationSec: number,
): Promise<Float32Array | null> => {
  const audio = await import('expo-audio');
  const player = audio.createAudioPlayer(fileUri, {
    updateInterval: 100,
  }) as AudioPlayerLike;

  if (!player.isAudioSamplingSupported) {
    player.remove?.();
    return null;
  }

  const capturedFrames: number[] = [];

  return new Promise<Float32Array | null>((resolve) => {
    let settled = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const sampleSubscription = player.addListener(
      'audioSampleUpdate',
      (raw) => {
        const sample = raw as AudioSampleLike;
        // Essentiaには単一時系列を渡すため、先頭チャンネルだけを使う。
        const channelFrames = sample.channels?.[0]?.frames ?? [];
        for (const frame of channelFrames) {
          if (Number.isFinite(frame)) {
            capturedFrames.push(frame);
          }
        }
      },
    );

    const statusSubscription = player.addListener(
      'playbackStatusUpdate',
      (raw) => {
        if (shouldFinishSampling(raw as AudioStatusLike)) {
          finalize();
        }
      },
    );

    const cleanup = () => {
      sampleSubscription.remove();
      statusSubscription.remove();

      try {
        player.setAudioSamplingEnabled(false);
      } catch {
        // no-op
      }

      try {
        player.pause();
      } catch {
        // no-op
      }
      player.remove?.();
    };

    const finalize = () => {
      if (settled) {
        return;
      }
      settled = true;
      if (timeoutId) {
        clearTimeout(timeoutId);
      }

      cleanup();

      if (capturedFrames.length === 0) {
        resolve(null);
        return;
      }

      const maxSamples = DEFAULT_SAMPLE_RATE * MAX_CAPTURE_SECONDS;
      const clippedFrames =
        capturedFrames.length > maxSamples
          ? capturedFrames.slice(capturedFrames.length - maxSamples)
          : capturedFrames;
      resolve(Float32Array.from(clippedFrames));
    };

    try {
      player.muted = true;
      player.volume = 0;
      player.setAudioSamplingEnabled(true);
      player.play();
    } catch {
      finalize();
      return;
    }

    timeoutId = setTimeout(finalize, resolveCaptureTimeoutMs(durationSec));
  });
};

const loadEssentia = async (): Promise<EssentiaLike> => {
  const module = await import('@siteed/react-native-essentia');
  return module.default as EssentiaLike;
};

export const extractEssentiaRecordingFeature = async (
  input: EssentiaRecordingFeatureInput,
): Promise<FeatureVector | null> => {
  try {
    const sampleRate = resolveSampleRate(input.sampleRate);
    const pcm = await samplePcmFromFileUri(input.fileUri, input.durationSec);
    if (!pcm || pcm.length === 0) {
      return null;
    }

    const essentia = await loadEssentia();
    if (typeof essentia.initialize === 'function') {
      await essentia.initialize();
    }

    const audioReady = await essentia.setAudioData(pcm, sampleRate);
    if (!audioReady) {
      return null;
    }

    const extracted = await essentia.extractFeatures([
      { name: 'Duration' },
      { name: 'RMS' },
      { name: 'Loudness' },
      {
        name: 'MFCC',
        params: {
          sampleRate,
          numberCoefficients: 13,
        },
      },
    ]);

    const extractedRecord = asRecord(extracted);
    if (!extractedRecord || extractedRecord.success !== true) {
      return null;
    }

    const data = asRecord(extractedRecord.data);
    if (!data) {
      return null;
    }

    const duration =
      readNumber(data, ['duration', 'effectiveDuration']) ?? input.durationSec;
    const rms = readNumber(data, ['rms', 'energy']) ?? 0;
    const loudness = readNumber(data, ['loudness']) ?? 0;
    const mfcc = readNumberSeries(data, ['mfcc', 'mfcc_mean']);

    const feature: FeatureVector = [
      normalizeDuration(duration),
      clamp(Math.max(0, rms) + normalizeLoudness(loudness), 0, 1),
      normalizeMfcc(mfcc[0] ?? 0),
    ];

    return feature.some((value) => value > Number.EPSILON) ? feature : null;
  } catch {
    return null;
  }
};
