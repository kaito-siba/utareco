import type { FeatureVector, Recording, Song } from './types';

const DURATION_SCALE = 600;
const TEXT_SCALE = 100;
const URI_SCALE = 200;
const EPSILON = 1e-12;

export interface RankedSong {
  songId: string;
  score: number;
}

const normalizeDuration = (durationSec?: number): number => {
  if (typeof durationSec !== 'number' || Number.isNaN(durationSec)) {
    return 0;
  }

  return Math.max(0, durationSec) / DURATION_SCALE;
};

const normalizeTextLength = (value?: string): number => {
  if (typeof value !== 'string') {
    return 0;
  }

  return value.trim().length / TEXT_SCALE;
};

export const buildSongFeatureVector = (song: Song): FeatureVector => {
  return [
    normalizeDuration(song.durationSec),
    normalizeTextLength(song.title),
    normalizeTextLength(song.artist),
  ];
};

export const buildRecordingFeatureVector = (
  recording: Pick<Recording, 'durationSec' | 'fileUri'>,
): FeatureVector => {
  return [
    normalizeDuration(recording.durationSec),
    recording.fileUri.length / URI_SCALE,
    1,
  ];
};

const magnitude = (vector: FeatureVector): number => {
  return Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
};

export const cosineSimilarity = (
  left: FeatureVector,
  right: FeatureVector,
): number => {
  if (left.length !== right.length) {
    throw new Error('Feature vectors must have the same length.');
  }

  if (left.length === 0) {
    return 0;
  }

  const dot = left.reduce((sum, value, index) => sum + value * right[index], 0);
  const denominator = magnitude(left) * magnitude(right);
  if (denominator <= EPSILON) {
    return 0;
  }

  const score = dot / denominator;
  return Math.max(0, Math.min(1, score));
};

export const rankSongsBySimilarity = (
  recordingFeature: FeatureVector,
  songs: readonly Song[],
  limit: number,
): RankedSong[] => {
  const effectiveLimit = Math.max(0, Math.floor(limit));
  if (effectiveLimit === 0 || songs.length === 0) {
    return [];
  }

  return songs
    .map((song) => {
      return {
        songId: song.id,
        score: cosineSimilarity(recordingFeature, buildSongFeatureVector(song)),
      };
    })
    .sort((a, b) => b.score - a.score || a.songId.localeCompare(b.songId))
    .slice(0, effectiveLimit);
};
