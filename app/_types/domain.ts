export type RecordingStatus = 'draft' | 'analyzed' | 'linked';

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
  decidedBy: 'user' | 'auto';
  decidedAt: string;
}

export interface PlaybackState {
  currentRecordingId: string | null;
  isPlaying: boolean;
  shuffleEnabled: boolean;
  repeatEnabled: boolean;
}

export interface AppState {
  songs: Song[];
  recordings: Recording[];
  suggestions: SimilaritySuggestion[];
  links: RecordingLink[];
  playback: PlaybackState;
  isRecording: boolean;
  recordingStartedAt: string | null;
  latestRecordingId: string | null;
}
