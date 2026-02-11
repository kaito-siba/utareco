export type RecordingStatus = 'draft' | 'analyzed' | 'linked';
export type LinkDecision = 'user' | 'auto';
export type FeatureVector = readonly number[];

export interface Song {
  id: string;
  title: string;
  artist?: string;
  durationSec?: number;
  createdAt: string;
}

export interface Recording {
  id: string;
  fileUri: string;
  durationSec: number;
  recordedAt: string;
  status: RecordingStatus;
}

export interface SimilaritySuggestion {
  recordingId: string;
  songId: string;
  score: number;
  rank: number;
  featureVersion: string;
}

export interface RecordingLink {
  recordingId: string;
  songId: string;
  confidence: number;
  decidedBy: LinkDecision;
  decidedAt: string;
}

export interface RecordingSession {
  sessionId: string;
  startedAt: string;
}
