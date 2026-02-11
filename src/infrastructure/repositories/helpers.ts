import type {
  FeatureVector,
  Recording,
  RecordingFeature,
  RecordingLink,
  SimilaritySuggestion,
  Song,
} from '../../domain';
import {
  isLinkDecision,
  isRecordingStatus,
  type LinkDecision,
  type RecordingStatus,
} from '../../shared';

interface SongRow {
  id: string;
  title: string;
  artist: string | null;
  duration_sec: number | null;
  created_at: string;
}

interface RecordingRow {
  id: string;
  file_uri: string;
  duration_sec: number;
  recorded_at: string;
  status: string;
}

interface RecordingFeatureRow {
  recording_id: string;
  feature_json: string;
  feature_version: string;
}

interface SimilaritySuggestionRow {
  recording_id: string;
  song_id: string;
  score: number;
  rank: number;
  feature_version: string;
}

interface RecordingLinkRow {
  recording_id: string;
  song_id: string;
  confidence: number;
  decided_by: string;
  decided_at: string;
}

const readRecordingStatus = (status: string): RecordingStatus => {
  if (!isRecordingStatus(status)) {
    throw new Error(`Invalid recording status in database: ${status}`);
  }

  return status;
};

const readLinkDecision = (decision: string): LinkDecision => {
  if (!isLinkDecision(decision)) {
    throw new Error(`Invalid link decision in database: ${decision}`);
  }

  return decision;
};

export const toNullable = (
  value: string | number | undefined,
): string | number | null => {
  return value ?? null;
};

export const mapSongRow = (row: SongRow): Song => {
  return {
    id: row.id,
    title: row.title,
    artist: row.artist ?? undefined,
    durationSec: row.duration_sec ?? undefined,
    createdAt: row.created_at,
  };
};

export const mapRecordingRow = (row: RecordingRow): Recording => {
  return {
    id: row.id,
    fileUri: row.file_uri,
    durationSec: row.duration_sec,
    recordedAt: row.recorded_at,
    status: readRecordingStatus(row.status),
  };
};

const parseFeatureVector = (featureJson: string): FeatureVector => {
  const parsed = JSON.parse(featureJson);

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('Invalid feature_json payload in database');
  }

  const featureVector: FeatureVector = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (typeof value === 'number' && Number.isFinite(value)) {
      featureVector[key] = value;
      continue;
    }

    throw new Error(`Invalid feature value for key: ${key}`);
  }

  return featureVector;
};

export const mapRecordingFeatureRow = (
  row: RecordingFeatureRow,
): RecordingFeature => {
  return {
    recordingId: row.recording_id,
    feature: parseFeatureVector(row.feature_json),
    featureVersion: row.feature_version,
  };
};

export const serializeFeatureVector = (feature: FeatureVector): string => {
  return JSON.stringify(feature);
};

export const mapSimilaritySuggestionRow = (
  row: SimilaritySuggestionRow,
): SimilaritySuggestion => {
  return {
    recordingId: row.recording_id,
    songId: row.song_id,
    score: row.score,
    rank: row.rank,
    featureVersion: row.feature_version,
  };
};

export const mapRecordingLinkRow = (row: RecordingLinkRow): RecordingLink => {
  return {
    recordingId: row.recording_id,
    songId: row.song_id,
    confidence: row.confidence,
    decidedBy: readLinkDecision(row.decided_by),
    decidedAt: row.decided_at,
  };
};
