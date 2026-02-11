import { buildRecordingFeatureVector } from './similarity';
import type { FeatureVector, RecordingSession, Song } from './types';
import {
  type RecorderGateway,
  type RecordingRepository,
  type RecordingUseCaseDeps,
  stopRecordingAndAnalyze,
} from './usecases';

const FIXED_NOW = '2026-02-11T10:00:00.000Z';
const FIXED_RECORDING_ID = 'recording-0001';
const DEFAULT_SESSION: RecordingSession = {
  sessionId: 'session-0001',
  startedAt: '2026-02-11T09:59:00.000Z',
};

const SONGS: readonly Song[] = [
  {
    id: 'song-0001',
    title: 'Essentia Anthem',
    artist: 'UtaReco',
    durationSec: 180,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

type RecorderStopResult = Awaited<ReturnType<RecorderGateway['stop']>>;

const createRepositoryMock = (): jest.Mocked<RecordingRepository> => {
  return {
    saveRecording: jest.fn(async () => {}),
    updateRecordingStatus: jest.fn(async () => {}),
    saveRecordingFeature: jest.fn(async () => {}),
    listSongs: jest.fn(async () => SONGS),
    replaceSimilaritySuggestions: jest.fn(async () => {}),
    getSimilaritySuggestions: jest.fn(async () => []),
    upsertRecordingLink: jest.fn(async () => {}),
  };
};

const createDeps = (stopResult: RecorderStopResult) => {
  const repository = createRepositoryMock();
  const recorderStop = jest.fn(async () => stopResult);

  const deps: RecordingUseCaseDeps = {
    repository,
    recorder: {
      start: async () => ({ sessionId: DEFAULT_SESSION.sessionId }),
      stop: recorderStop,
    },
    now: () => FIXED_NOW,
    createId: () => FIXED_RECORDING_ID,
    featureVersion: 'v2-essentia',
    suggestionLimit: 5,
  };

  return { deps, repository, recorderStop };
};

describe('stopRecordingAndAnalyze', () => {
  test('特徴抽出成功時は抽出済みfeatureを保存に使う', async () => {
    const extractedFeature: FeatureVector = [0.81, 0.22, 0.13];
    const { deps, repository, recorderStop } = createDeps({
      fileUri: 'file:///recordings/success.m4a',
      durationSec: 42,
      feature: extractedFeature,
    });

    await stopRecordingAndAnalyze(deps, { session: DEFAULT_SESSION });

    expect(recorderStop).toHaveBeenCalledWith(DEFAULT_SESSION.sessionId);
    expect(repository.saveRecordingFeature).toHaveBeenCalledWith({
      recordingId: FIXED_RECORDING_ID,
      feature: extractedFeature,
      featureVersion: 'v2-essentia',
    });
  });

  test.each([
    { label: 'null', feature: null },
    { label: 'undefined', feature: undefined },
  ])('特徴抽出結果が$labelのときはfallback特徴量を保存に使う', async ({
    feature,
  }) => {
    const stopResult: RecorderStopResult = {
      fileUri: 'file:///recordings/fallback.m4a',
      durationSec: 27,
      // 実装境界（ネイティブ連携）では抽出失敗時にnull/undefinedが返る。
      feature,
    };
    const { deps, repository } = createDeps(stopResult);
    const expectedFallbackFeature = buildRecordingFeatureVector({
      fileUri: stopResult.fileUri,
      durationSec: stopResult.durationSec,
    });

    await stopRecordingAndAnalyze(deps, { session: DEFAULT_SESSION });

    expect(repository.saveRecordingFeature).toHaveBeenCalledWith({
      recordingId: FIXED_RECORDING_ID,
      feature: expectedFallbackFeature,
      featureVersion: 'v2-essentia',
    });
  });
});
