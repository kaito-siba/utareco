import type {
  AppState,
  Recording,
  RecordingLink,
  SimilaritySuggestion,
  Song,
} from '../_types/domain';
import { createPersistentGateway } from './persistentGateway';

export interface CreateSongInput {
  title: string;
  artist?: string;
  durationSec?: number;
}

export interface AppGateway {
  subscribe(listener: () => void): () => void;
  getState(): AppState;
  startRecording(): Promise<void>;
  stopRecording(): Promise<Recording | null>;
  confirmLink(
    recordingId: string,
    songId: string,
  ): Promise<RecordingLink | null>;
  createSong(input: CreateSongInput): Promise<Song>;
  togglePlayPause(): Promise<void>;
  toggleShuffle(): Promise<void>;
  toggleRepeat(): Promise<void>;
  selectRecording(recordingId: string): Promise<void>;
}

const FEATURE_VERSION = 'mvp-v1';
const MAX_SUGGESTIONS = 5;

const INITIAL_SONGS: Song[] = [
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
  songs: [...INITIAL_SONGS],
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

const scoreForSong = (song: Song, durationSec: number): number => {
  const durationDiff = Math.abs((song.durationSec ?? 180) - durationSec);
  const durationScore = Math.max(0, 1 - durationDiff / 240);
  const titleScore = Math.min(song.title.length / 20, 1);
  const artistScore = Math.min((song.artist?.length ?? 0) / 20, 1);
  const score = durationScore * 0.7 + titleScore * 0.2 + artistScore * 0.1;

  return Number(score.toFixed(3));
};

class InMemoryGateway implements AppGateway {
  private sequence = 1;
  private state: AppState = createInitialState();
  private listeners = new Set<() => void>();

  private emit = (): void => {
    for (const listener of this.listeners) {
      listener();
    }
  };

  private nextId = (prefix: string): string => {
    const id = `${prefix}-${String(this.sequence).padStart(4, '0')}`;
    this.sequence += 1;
    return id;
  };

  private buildSuggestions = (recording: Recording): SimilaritySuggestion[] => {
    return [...this.state.songs]
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((song) => ({
        recordingId: recording.id,
        songId: song.id,
        score: scoreForSong(song, recording.durationSec),
        rank: 0,
        featureVersion: FEATURE_VERSION,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_SUGGESTIONS)
      .map((suggestion, index) => ({
        ...suggestion,
        rank: index + 1,
      }));
  };

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getState(): AppState {
    return cloneState(this.state);
  }

  public async startRecording(): Promise<void> {
    if (this.state.isRecording) {
      return;
    }

    this.state = {
      ...this.state,
      isRecording: true,
      recordingStartedAt: new Date().toISOString(),
    };
    this.emit();
  }

  public async stopRecording(): Promise<Recording | null> {
    if (!this.state.isRecording) {
      return null;
    }

    const now = Date.now();
    const startedAt = this.state.recordingStartedAt
      ? new Date(this.state.recordingStartedAt).getTime()
      : now - 45000;
    const durationSec = Math.max(5, Math.round((now - startedAt) / 1000));
    const id = this.nextId('rec');

    const recording: Recording = {
      id,
      fileUri: `file:///recordings/${id}.m4a`,
      durationSec,
      recordedAt: new Date(now).toISOString(),
      status: 'analyzed',
    };

    const suggestions = this.buildSuggestions(recording);

    this.state = {
      ...this.state,
      isRecording: false,
      recordingStartedAt: null,
      latestRecordingId: recording.id,
      recordings: [recording, ...this.state.recordings],
      suggestions: [
        ...this.state.suggestions.filter(
          (item) => item.recordingId !== recording.id,
        ),
        ...suggestions,
      ],
      playback: {
        ...this.state.playback,
        currentRecordingId:
          this.state.playback.currentRecordingId ?? recording.id,
      },
    };

    this.emit();
    return recording;
  }

  public async confirmLink(
    recordingId: string,
    songId: string,
  ): Promise<RecordingLink | null> {
    const recording = this.state.recordings.find(
      (item) => item.id === recordingId,
    );
    const song = this.state.songs.find((item) => item.id === songId);

    if (!recording || !song) {
      return null;
    }

    const suggestion = this.state.suggestions.find(
      (item) => item.recordingId === recordingId && item.songId === songId,
    );

    const link: RecordingLink = {
      recordingId,
      songId,
      confidence: suggestion?.score ?? 0.5,
      decidedBy: 'user',
      decidedAt: new Date().toISOString(),
    };

    this.state = {
      ...this.state,
      links: [
        link,
        ...this.state.links.filter((item) => item.recordingId !== recordingId),
      ],
      recordings: this.state.recordings.map((item) =>
        item.id === recordingId ? { ...item, status: 'linked' } : item,
      ),
      playback: {
        ...this.state.playback,
        currentRecordingId: recordingId,
      },
    };

    this.emit();
    return link;
  }

  public async createSong(input: CreateSongInput): Promise<Song> {
    const title = input.title.trim();
    const artist = input.artist?.trim();

    if (!title) {
      throw new Error('Song title is required.');
    }

    const song: Song = {
      id: this.nextId('song'),
      title,
      artist: artist ? artist : undefined,
      durationSec:
        typeof input.durationSec === 'number' && input.durationSec > 0
          ? Math.round(input.durationSec)
          : undefined,
      createdAt: new Date().toISOString(),
    };

    this.state = {
      ...this.state,
      songs: [song, ...this.state.songs],
    };

    this.emit();
    return song;
  }

  public async togglePlayPause(): Promise<void> {
    const fallbackId =
      this.state.latestRecordingId ?? this.state.recordings[0]?.id ?? null;
    const currentRecordingId =
      this.state.playback.currentRecordingId ?? fallbackId;

    if (!currentRecordingId) {
      return;
    }

    this.state = {
      ...this.state,
      playback: {
        ...this.state.playback,
        currentRecordingId,
        isPlaying: !this.state.playback.isPlaying,
      },
    };

    this.emit();
  }

  public async toggleShuffle(): Promise<void> {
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
    if (!this.state.recordings.some((item) => item.id === recordingId)) {
      return;
    }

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

export const createInMemoryGateway = (): AppGateway => new InMemoryGateway();

export const inMemoryGateway = createInMemoryGateway();

export const appGateway: AppGateway =
  process.env.NODE_ENV === 'test'
    ? inMemoryGateway
    : createPersistentGateway(inMemoryGateway);
