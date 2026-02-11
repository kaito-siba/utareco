import { type AppGateway, appGateway } from './gateway';

export interface RecordCandidate {
  songId: string;
  title: string;
  artist?: string;
  score: number;
  rank: number;
}

export interface RecordTabViewModel {
  isRecording: boolean;
  latestRecordingId: string | null;
  latestRecordingDurationSec: number | null;
  latestRecordingStatus: string | null;
  linkedSongTitle: string | null;
  candidates: RecordCandidate[];
}

export interface RecordTabUseCase {
  subscribe(listener: () => void): () => void;
  getViewModel(): RecordTabViewModel;
  startRecording(): Promise<void>;
  stopRecording(): Promise<void>;
  confirmLink(songId: string): Promise<void>;
}

export const createRecordTabUseCase = (
  gateway: AppGateway = appGateway,
): RecordTabUseCase => {
  const getViewModel = (): RecordTabViewModel => {
    const state = gateway.getState();
    const latestRecordingId = state.latestRecordingId;
    const latestRecording = latestRecordingId
      ? (state.recordings.find((item) => item.id === latestRecordingId) ?? null)
      : null;

    const latestLink = latestRecordingId
      ? (state.links.find((item) => item.recordingId === latestRecordingId) ??
        null)
      : null;
    const linkedSong = latestLink
      ? (state.songs.find((item) => item.id === latestLink.songId) ?? null)
      : null;

    const candidates = latestRecordingId
      ? state.suggestions
          .filter((item) => item.recordingId === latestRecordingId)
          .sort((a, b) => a.rank - b.rank)
          .map((item) => {
            const song = state.songs.find(
              (songItem) => songItem.id === item.songId,
            );
            return {
              songId: item.songId,
              title: song?.title ?? '不明な楽曲',
              artist: song?.artist,
              score: item.score,
              rank: item.rank,
            };
          })
      : [];

    return {
      isRecording: state.isRecording,
      latestRecordingId,
      latestRecordingDurationSec: latestRecording?.durationSec ?? null,
      latestRecordingStatus: latestRecording?.status ?? null,
      linkedSongTitle: linkedSong?.title ?? null,
      candidates,
    };
  };

  return {
    subscribe(listener) {
      return gateway.subscribe(listener);
    },
    getViewModel,
    async startRecording() {
      await gateway.startRecording();
    },
    async stopRecording() {
      await gateway.stopRecording();
    },
    async confirmLink(songId) {
      const latestRecordingId = gateway.getState().latestRecordingId;
      if (!latestRecordingId) {
        return;
      }

      await gateway.confirmLink(latestRecordingId, songId);
    },
  };
};
