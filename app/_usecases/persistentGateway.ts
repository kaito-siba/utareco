import {
  confirmSongLink,
  extractEssentiaRecordingFeature,
  type FeatureVector,
  getSuggestions,
  type RecorderGateway,
  type RecordingRepository,
  type RecordingSession,
  type RecordingUseCaseDeps,
  startRecording,
  stopRecordingAndAnalyze,
} from '../../src/features/recording';
import {
  createExpoSqliteDatabase,
  initializeDatabase,
  type SqliteDatabase,
} from '../../src/infrastructure/db';
import {
  SqliteRecordingFeaturesRepository,
  SqliteRecordingLinksRepository,
  SqliteRecordingsRepository,
  SqliteSimilaritySuggestionsRepository,
  SqliteSongsRepository,
} from '../../src/infrastructure/repositories';
import { createId, nowIsoString } from '../../src/shared';
import type {
  AppState,
  Recording,
  RecordingLink,
  Song,
} from '../_types/domain';
import type { AppGateway, CreateSongInput } from './gateway';

interface AudioRecorderLike {
  uri: string | null;
  record(): void;
  stop(): Promise<void>;
  getStatus(): { durationMillis: number; url: string | null };
  prepareToRecordAsync(options?: unknown): Promise<void>;
}

interface AudioPlayerLike {
  play(): void;
  pause(): void;
  remove?(): void;
}

interface RecordingSessionEntry {
  startedAt: string;
  recorder: AudioRecorderLike | null;
}

interface PersistentStores {
  songsRepository: SqliteSongsRepository;
  recordingsRepository: SqliteRecordingsRepository;
  recordingFeaturesRepository: SqliteRecordingFeaturesRepository;
  similaritySuggestionsRepository: SqliteSimilaritySuggestionsRepository;
  recordingLinksRepository: SqliteRecordingLinksRepository;
  recordingRepositoryAdapter: RecordingRepository;
}

const RECORDER_SAMPLE_RATE = 44_100;
const RECORDING_FEATURE_VERSION = 'v2-essentia';

const DEFAULT_SONG_SEED: Song[] = [
  {
    id: 'song-0001',
    title: 'MVP Anthem',
    artist: 'UtaReco',
    durationSec: 190,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'song-0002',
    title: 'Signal Chaser',
    artist: 'Kurumi',
    durationSec: 214,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'song-0003',
    title: 'Local Only',
    artist: 'Offline Unit',
    durationSec: 168,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

const createInitialState = (): AppState => ({
  songs: [...DEFAULT_SONG_SEED],
  recordings: [],
  suggestions: [],
  links: [],
  playback: {
    currentRecordingId: null,
    isPlaying: false,
    shuffleEnabled: false,
    repeatEnabled: false,
  },
  isRecording: false,
  recordingStartedAt: null,
  latestRecordingId: null,
});

const cloneState = (state: AppState): AppState => ({
  ...state,
  songs: [...state.songs],
  recordings: [...state.recordings],
  suggestions: [...state.suggestions],
  links: [...state.links],
  playback: { ...state.playback },
});

const featureVectorToRecord = (
  feature: FeatureVector,
): Record<string, number> => {
  return feature.reduce<Record<string, number>>((acc, value, index) => {
    acc[String(index)] = value;
    return acc;
  }, {});
};

const buildEssentiaFeature = async (
  fileUri: string,
  durationSec: number,
): Promise<FeatureVector | undefined> => {
  const feature = await extractEssentiaRecordingFeature({
    fileUri,
    durationSec,
    sampleRate: RECORDER_SAMPLE_RATE,
  });
  return feature ?? undefined;
};

const createRecordingRepositoryAdapter = (stores: {
  songsRepository: SqliteSongsRepository;
  recordingsRepository: SqliteRecordingsRepository;
  recordingFeaturesRepository: SqliteRecordingFeaturesRepository;
  similaritySuggestionsRepository: SqliteSimilaritySuggestionsRepository;
  recordingLinksRepository: SqliteRecordingLinksRepository;
}): RecordingRepository => ({
  saveRecording: async (recording) => {
    await stores.recordingsRepository.insert(recording);
  },
  updateRecordingStatus: async (recordingId, status) => {
    await stores.recordingsRepository.updateStatus(recordingId, status);
  },
  saveRecordingFeature: async ({ recordingId, feature, featureVersion }) => {
    await stores.recordingFeaturesRepository.upsert({
      recordingId,
      feature: featureVectorToRecord(feature),
      featureVersion,
    });
  },
  listSongs: async () => {
    return stores.songsRepository.listAll();
  },
  replaceSimilaritySuggestions: async (recordingId, suggestions) => {
    await stores.similaritySuggestionsRepository.replaceForRecording(
      recordingId,
      suggestions,
    );
  },
  getSimilaritySuggestions: async (recordingId) => {
    return stores.similaritySuggestionsRepository.listByRecordingId(
      recordingId,
      10,
    );
  },
  upsertRecordingLink: async (link) => {
    await stores.recordingLinksRepository.upsert(link);
  },
});

class ExpoAudioRecorderGateway implements RecorderGateway {
  private readonly sessions = new Map<string, RecordingSessionEntry>();

  public async start(): Promise<{ sessionId: string; startedAt?: string }> {
    const startedAt = nowIsoString();
    const sessionId = createId();

    let recorder: AudioRecorderLike | null = null;

    try {
      const audio = await import('expo-audio');
      const currentPermission = await audio.getRecordingPermissionsAsync();
      if (!currentPermission.granted) {
        const requested = await audio.requestRecordingPermissionsAsync();
        if (!requested.granted) {
          throw new Error('Recording permission was denied.');
        }
      }

      await audio.setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      recorder = new audio.AudioModule.AudioRecorder(
        audio.RecordingPresets.HIGH_QUALITY,
      ) as AudioRecorderLike;
      await recorder.prepareToRecordAsync(audio.RecordingPresets.HIGH_QUALITY);
      recorder.record();
    } catch {
      recorder = null;
    }

    this.sessions.set(sessionId, {
      startedAt,
      recorder,
    });

    return {
      sessionId,
      startedAt,
    };
  }

  public async stop(sessionId: string): Promise<{
    fileUri: string;
    durationSec: number;
    feature?: FeatureVector;
  }> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Unknown recording session: ${sessionId}`);
    }
    this.sessions.delete(sessionId);

    const fallbackDurationSec = Math.max(
      3,
      Math.round((Date.now() - new Date(session.startedAt).getTime()) / 1000),
    );

    if (!session.recorder) {
      return {
        fileUri: `file:///recordings/${sessionId}.m4a`,
        durationSec: fallbackDurationSec,
      };
    }

    await session.recorder.stop();
    const status = session.recorder.getStatus();
    const fileUri =
      session.recorder.uri ??
      status.url ??
      `file:///recordings/${sessionId}.m4a`;
    const durationSec = Math.max(1, Math.round(status.durationMillis / 1000));

    return {
      fileUri,
      durationSec,
      // When Essentia extraction fails, usecase fallback keeps suggestion generation alive.
      feature: await buildEssentiaFeature(fileUri, durationSec),
    };
  }
}

class PersistentGateway implements AppGateway {
  private state: AppState = createInitialState();
  private readonly listeners = new Set<() => void>();
  private readonly recorderGateway: RecorderGateway =
    new ExpoAudioRecorderGateway();

  private stores: PersistentStores | null = null;
  private initializationPromise: Promise<void> | null = null;
  private fallbackEnabled = false;
  private currentRecordingSession: RecordingSession | null = null;
  private audioPlayer: AudioPlayerLike | null = null;
  private audioPlayerRecordingId: string | null = null;

  public constructor(private readonly fallbackGateway: AppGateway) {
    this.fallbackGateway.subscribe(() => {
      if (this.fallbackEnabled) {
        this.emit();
      }
    });
    void this.ensureInitialized();
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  private async ensureInitialized(): Promise<void> {
    if (this.fallbackEnabled) {
      return;
    }
    if (this.stores) {
      return;
    }
    if (this.initializationPromise) {
      return this.initializationPromise;
    }

    this.initializationPromise = this.initializeInternal()
      .catch(() => {
        this.fallbackEnabled = true;
      })
      .finally(() => {
        this.initializationPromise = null;
      });

    return this.initializationPromise;
  }

  private async initializeInternal(): Promise<void> {
    const database = await createExpoSqliteDatabase('utareco.db');
    await initializeDatabase(database);

    this.stores = this.createStores(database);
    await this.seedSongsIfEmpty(this.stores.songsRepository);
    await this.syncStateFromStorage();
  }

  private createStores(database: SqliteDatabase): PersistentStores {
    const songsRepository = new SqliteSongsRepository(database);
    const recordingsRepository = new SqliteRecordingsRepository(database);
    const recordingFeaturesRepository = new SqliteRecordingFeaturesRepository(
      database,
    );
    const similaritySuggestionsRepository =
      new SqliteSimilaritySuggestionsRepository(database);
    const recordingLinksRepository = new SqliteRecordingLinksRepository(
      database,
    );

    return {
      songsRepository,
      recordingsRepository,
      recordingFeaturesRepository,
      similaritySuggestionsRepository,
      recordingLinksRepository,
      recordingRepositoryAdapter: createRecordingRepositoryAdapter({
        songsRepository,
        recordingsRepository,
        recordingFeaturesRepository,
        similaritySuggestionsRepository,
        recordingLinksRepository,
      }),
    };
  }

  private async seedSongsIfEmpty(
    songsRepository: SqliteSongsRepository,
  ): Promise<void> {
    const existingSongs = await songsRepository.listAll();
    if (existingSongs.length > 0) {
      return;
    }

    for (const song of DEFAULT_SONG_SEED) {
      await songsRepository.insert(song);
    }
  }

  private async syncStateFromStorage(
    latestRecordingId?: string,
  ): Promise<void> {
    if (!this.stores) {
      return;
    }

    const songs = await this.stores.songsRepository.listAll();
    const recordings = await this.stores.recordingsRepository.listRecent(100);
    const resolvedLatestRecordingId =
      latestRecordingId ?? recordings[0]?.id ?? null;
    const suggestions = resolvedLatestRecordingId
      ? await this.stores.similaritySuggestionsRepository.listByRecordingId(
          resolvedLatestRecordingId,
          5,
        )
      : [];

    const links = (
      await Promise.all(
        recordings.map((recording) =>
          this.stores?.recordingLinksRepository.findByRecordingId(recording.id),
        ),
      )
    ).filter((item): item is RecordingLink => Boolean(item));

    const recordingExists = (
      recordingId: string | null,
      list: readonly Recording[],
    ): boolean => {
      if (!recordingId) {
        return false;
      }

      return list.some((recording) => recording.id === recordingId);
    };

    const nextCurrentRecordingId = recordingExists(
      this.state.playback.currentRecordingId,
      recordings,
    )
      ? this.state.playback.currentRecordingId
      : (resolvedLatestRecordingId ?? recordings[0]?.id ?? null);

    this.state = {
      ...this.state,
      songs: [...songs],
      recordings: [...recordings],
      suggestions: [...suggestions],
      links,
      latestRecordingId: resolvedLatestRecordingId,
      isRecording: false,
      recordingStartedAt: null,
      playback: {
        ...this.state.playback,
        currentRecordingId: nextCurrentRecordingId,
      },
    };
    this.emit();
  }

  private buildRecordingUseCaseDeps(): RecordingUseCaseDeps {
    if (!this.stores) {
      throw new Error('Persistent stores are not initialized.');
    }

    return {
      repository: this.stores.recordingRepositoryAdapter,
      recorder: this.recorderGateway,
      now: nowIsoString,
      createId,
      suggestionLimit: 5,
      featureVersion: RECORDING_FEATURE_VERSION,
    };
  }

  private findRecording(recordingId: string): Recording | null {
    return (
      this.state.recordings.find((item) => item.id === recordingId) ?? null
    );
  }

  private async playRecording(recordingId: string): Promise<void> {
    const recording = this.findRecording(recordingId);
    if (!recording) {
      return;
    }

    const audio = await import('expo-audio');
    if (!this.audioPlayer || this.audioPlayerRecordingId !== recording.id) {
      this.audioPlayer?.remove?.();
      this.audioPlayer = audio.createAudioPlayer(
        recording.fileUri,
      ) as AudioPlayerLike;
      this.audioPlayerRecordingId = recording.id;
    }

    this.audioPlayer.play();
  }

  private pausePlayback(): void {
    this.audioPlayer?.pause();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getState(): AppState {
    if (this.fallbackEnabled) {
      return this.fallbackGateway.getState();
    }

    return cloneState(this.state);
  }

  public async startRecording(): Promise<void> {
    await this.ensureInitialized();
    if (this.fallbackEnabled) {
      await this.fallbackGateway.startRecording();
      return;
    }
    if (this.state.isRecording) {
      return;
    }

    this.state = {
      ...this.state,
      isRecording: true,
      recordingStartedAt: nowIsoString(),
    };
    this.emit();

    try {
      this.currentRecordingSession = await startRecording({
        recorder: this.recorderGateway,
        now: nowIsoString,
      });
      this.state = {
        ...this.state,
        recordingStartedAt: this.currentRecordingSession.startedAt,
      };
      this.emit();
    } catch {
      this.state = {
        ...this.state,
        isRecording: false,
        recordingStartedAt: null,
      };
      this.emit();
    }
  }

  public async stopRecording(): Promise<Recording | null> {
    await this.ensureInitialized();
    if (this.fallbackEnabled) {
      return this.fallbackGateway.stopRecording();
    }

    const session = this.currentRecordingSession;
    if (!session) {
      this.state = {
        ...this.state,
        isRecording: false,
        recordingStartedAt: null,
      };
      this.emit();
      return null;
    }
    this.currentRecordingSession = null;

    try {
      const deps = this.buildRecordingUseCaseDeps();
      const result = await stopRecordingAndAnalyze(deps, { session });
      const latestSuggestions = await getSuggestions(deps, result.recording.id);

      await this.syncStateFromStorage(result.recording.id);
      this.state = {
        ...this.state,
        suggestions: [...latestSuggestions],
        latestRecordingId: result.recording.id,
        playback: {
          ...this.state.playback,
          currentRecordingId:
            this.state.playback.currentRecordingId ?? result.recording.id,
        },
      };
      this.emit();

      return result.recording;
    } catch {
      this.state = {
        ...this.state,
        isRecording: false,
        recordingStartedAt: null,
      };
      this.emit();
      return null;
    }
  }

  public async confirmLink(
    recordingId: string,
    songId: string,
  ): Promise<RecordingLink | null> {
    await this.ensureInitialized();
    if (this.fallbackEnabled) {
      return this.fallbackGateway.confirmLink(recordingId, songId);
    }

    try {
      const link = await confirmSongLink(this.buildRecordingUseCaseDeps(), {
        recordingId,
        songId,
      });

      await this.syncStateFromStorage(recordingId);
      this.state = {
        ...this.state,
        latestRecordingId: recordingId,
      };
      this.emit();
      return link;
    } catch {
      return null;
    }
  }

  public async createSong(input: CreateSongInput): Promise<Song> {
    await this.ensureInitialized();
    if (this.fallbackEnabled) {
      return this.fallbackGateway.createSong(input);
    }
    if (!this.stores) {
      throw new Error('Song repository is not initialized.');
    }

    const title = input.title.trim();
    if (!title) {
      throw new Error('Song title is required.');
    }

    const song: Song = {
      id: createId(),
      title,
      artist: input.artist?.trim() || undefined,
      durationSec:
        typeof input.durationSec === 'number' && input.durationSec > 0
          ? Math.round(input.durationSec)
          : undefined,
      createdAt: nowIsoString(),
    };

    await this.stores.songsRepository.insert(song);
    await this.syncStateFromStorage(this.state.latestRecordingId ?? undefined);
    return song;
  }

  public async togglePlayPause(): Promise<void> {
    await this.ensureInitialized();
    if (this.fallbackEnabled) {
      await this.fallbackGateway.togglePlayPause();
      return;
    }

    const fallbackId =
      this.state.latestRecordingId ?? this.state.recordings[0]?.id;
    const currentRecordingId =
      this.state.playback.currentRecordingId ?? fallbackId;

    if (!currentRecordingId) {
      return;
    }

    if (this.state.playback.isPlaying) {
      this.pausePlayback();
      this.state = {
        ...this.state,
        playback: {
          ...this.state.playback,
          currentRecordingId,
          isPlaying: false,
        },
      };
      this.emit();
      return;
    }

    try {
      await this.playRecording(currentRecordingId);
      this.state = {
        ...this.state,
        playback: {
          ...this.state.playback,
          currentRecordingId,
          isPlaying: true,
        },
      };
      this.emit();
    } catch {
      this.state = {
        ...this.state,
        playback: {
          ...this.state.playback,
          currentRecordingId,
          isPlaying: false,
        },
      };
      this.emit();
    }
  }

  public async toggleShuffle(): Promise<void> {
    await this.ensureInitialized();
    if (this.fallbackEnabled) {
      await this.fallbackGateway.toggleShuffle();
      return;
    }

    this.state = {
      ...this.state,
      playback: {
        ...this.state.playback,
        shuffleEnabled: !this.state.playback.shuffleEnabled,
      },
    };
    this.emit();
  }

  public async toggleRepeat(): Promise<void> {
    await this.ensureInitialized();
    if (this.fallbackEnabled) {
      await this.fallbackGateway.toggleRepeat();
      return;
    }

    this.state = {
      ...this.state,
      playback: {
        ...this.state.playback,
        repeatEnabled: !this.state.playback.repeatEnabled,
      },
    };
    this.emit();
  }

  public async selectRecording(recordingId: string): Promise<void> {
    await this.ensureInitialized();
    if (this.fallbackEnabled) {
      await this.fallbackGateway.selectRecording(recordingId);
      return;
    }
    if (!this.state.recordings.some((item) => item.id === recordingId)) {
      return;
    }

    this.pausePlayback();
    this.state = {
      ...this.state,
      playback: {
        ...this.state.playback,
        currentRecordingId: recordingId,
        isPlaying: false,
      },
    };
    this.emit();
  }
}

export const createPersistentGateway = (
  fallbackGateway: AppGateway,
): AppGateway => {
  const gateway = new PersistentGateway(fallbackGateway);
  return {
    subscribe: (listener) => gateway.subscribe(listener),
    getState: () => gateway.getState(),
    startRecording: () => gateway.startRecording(),
    stopRecording: () => gateway.stopRecording(),
    confirmLink: (recordingId, songId) =>
      gateway.confirmLink(recordingId, songId),
    createSong: (input) => gateway.createSong(input),
    togglePlayPause: () => gateway.togglePlayPause(),
    toggleShuffle: () => gateway.toggleShuffle(),
    toggleRepeat: () => gateway.toggleRepeat(),
    selectRecording: (recordingId) => gateway.selectRecording(recordingId),
  };
};
