import {
  buildRecordingFeatureVector,
  rankSongsBySimilarity,
} from './similarity';
import type {
  FeatureVector,
  Recording,
  RecordingLink,
  RecordingSession,
  RecordingStatus,
  SimilaritySuggestion,
  Song,
} from './types';

export const DEFAULT_FEATURE_VERSION = 'v1';
export const DEFAULT_SUGGESTION_LIMIT = 5;

export interface RecordingRepository {
  saveRecording(recording: Recording): Promise<void>;
  updateRecordingStatus(
    recordingId: string,
    status: RecordingStatus,
  ): Promise<void>;
  saveRecordingFeature(input: {
    recordingId: string;
    feature: FeatureVector;
    featureVersion: string;
  }): Promise<void>;
  listSongs(): Promise<readonly Song[]>;
  replaceSimilaritySuggestions(
    recordingId: string,
    suggestions: readonly SimilaritySuggestion[],
  ): Promise<void>;
  getSimilaritySuggestions(
    recordingId: string,
  ): Promise<readonly SimilaritySuggestion[]>;
  upsertRecordingLink(link: RecordingLink): Promise<void>;
}

export interface RecorderGateway {
  start(): Promise<{ sessionId: string; startedAt?: string }>;
  stop(sessionId: string): Promise<{
    fileUri: string;
    durationSec: number;
    feature?: FeatureVector | null;
  }>;
}

export interface RecordingUseCaseDeps {
  repository: RecordingRepository;
  recorder: RecorderGateway;
  now: () => string;
  createId: () => string;
  suggestionLimit?: number;
  featureVersion?: string;
}

export interface StopRecordingAndAnalyzeInput {
  session: RecordingSession;
}

export interface StopRecordingAndAnalyzeResult {
  recording: Recording;
  suggestions: readonly SimilaritySuggestion[];
}

const resolveSuggestionLimit = (suggestionLimit?: number): number => {
  return Math.max(0, Math.floor(suggestionLimit ?? DEFAULT_SUGGESTION_LIMIT));
};

const resolveFeatureVersion = (featureVersion?: string): string => {
  return featureVersion ?? DEFAULT_FEATURE_VERSION;
};

export const startRecording = async ({
  recorder,
  now,
}: Pick<
  RecordingUseCaseDeps,
  'recorder' | 'now'
>): Promise<RecordingSession> => {
  const started = await recorder.start();

  return {
    sessionId: started.sessionId,
    startedAt: started.startedAt ?? now(),
  };
};

export const stopRecordingAndAnalyze = async (
  deps: RecordingUseCaseDeps,
  input: StopRecordingAndAnalyzeInput,
): Promise<StopRecordingAndAnalyzeResult> => {
  const stopped = await deps.recorder.stop(input.session.sessionId);
  const recordingId = deps.createId();
  const recordedAt = deps.now();

  const draftRecording: Recording = {
    id: recordingId,
    fileUri: stopped.fileUri,
    durationSec: stopped.durationSec,
    recordedAt,
    status: 'draft',
  };
  await deps.repository.saveRecording(draftRecording);

  const featureVersion = resolveFeatureVersion(deps.featureVersion);
  // Essentia統合の失敗時は null/undefined が返り得るため、ここで確実にfallbackする。
  const recordingFeature =
    stopped.feature ?? buildRecordingFeatureVector(draftRecording);
  await deps.repository.saveRecordingFeature({
    recordingId,
    feature: recordingFeature,
    featureVersion,
  });

  const songs = await deps.repository.listSongs();
  const rankedSongs = rankSongsBySimilarity(
    recordingFeature,
    songs,
    resolveSuggestionLimit(deps.suggestionLimit),
  );

  const suggestions: SimilaritySuggestion[] = rankedSongs.map(
    (ranked, index) => {
      return {
        recordingId,
        songId: ranked.songId,
        score: ranked.score,
        rank: index + 1,
        featureVersion,
      };
    },
  );

  await deps.repository.replaceSimilaritySuggestions(recordingId, suggestions);
  await deps.repository.updateRecordingStatus(recordingId, 'analyzed');

  return {
    recording: {
      ...draftRecording,
      status: 'analyzed',
    },
    suggestions,
  };
};

export const getSuggestions = async (
  deps: Pick<RecordingUseCaseDeps, 'repository' | 'suggestionLimit'>,
  recordingId: string,
): Promise<readonly SimilaritySuggestion[]> => {
  const savedSuggestions =
    await deps.repository.getSimilaritySuggestions(recordingId);

  return [...savedSuggestions]
    .sort((a, b) => a.rank - b.rank || b.score - a.score)
    .slice(0, resolveSuggestionLimit(deps.suggestionLimit));
};

export const confirmSongLink = async (
  deps: Pick<RecordingUseCaseDeps, 'repository' | 'now'>,
  input: { recordingId: string; songId: string },
): Promise<RecordingLink> => {
  const suggestions = await deps.repository.getSimilaritySuggestions(
    input.recordingId,
  );
  const selectedSuggestion = suggestions.find(
    (suggestion) => suggestion.songId === input.songId,
  );

  const link: RecordingLink = {
    recordingId: input.recordingId,
    songId: input.songId,
    confidence: selectedSuggestion?.score ?? 0,
    decidedBy: 'user',
    decidedAt: deps.now(),
  };

  await deps.repository.upsertRecordingLink(link);
  await deps.repository.updateRecordingStatus(input.recordingId, 'linked');

  return link;
};
