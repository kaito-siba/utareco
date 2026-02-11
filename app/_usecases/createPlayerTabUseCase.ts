import { type AppGateway, appGateway } from './gateway';

export interface PlayerRecordingOption {
  id: string;
  label: string;
}

export interface PlayerTabViewModel {
  currentRecordingId: string | null;
  currentRecordingLabel: string;
  isPlaying: boolean;
  shuffleEnabled: boolean;
  repeatEnabled: boolean;
  recordings: PlayerRecordingOption[];
}

export interface PlayerTabUseCase {
  subscribe(listener: () => void): () => void;
  getViewModel(): PlayerTabViewModel;
  togglePlayPause(): Promise<void>;
  toggleShuffle(): Promise<void>;
  toggleRepeat(): Promise<void>;
  selectRecording(recordingId: string): Promise<void>;
}

export const createPlayerTabUseCase = (
  gateway: AppGateway = appGateway,
): PlayerTabUseCase => {
  const getViewModel = (): PlayerTabViewModel => {
    const state = gateway.getState();
    const currentRecording = state.playback.currentRecordingId
      ? (state.recordings.find(
          (item) => item.id === state.playback.currentRecordingId,
        ) ?? null)
      : null;

    const linkedSongId = currentRecording
      ? state.links.find((item) => item.recordingId === currentRecording.id)
          ?.songId
      : null;
    const linkedSong = linkedSongId
      ? (state.songs.find((item) => item.id === linkedSongId) ?? null)
      : null;

    const currentRecordingLabel = currentRecording
      ? `${currentRecording.id} / ${linkedSong?.title ?? '未リンク'}`
      : '再生対象がありません';

    const recordings = state.recordings.map((recording) => {
      const songId = state.links.find(
        (item) => item.recordingId === recording.id,
      )?.songId;
      const songTitle = songId
        ? state.songs.find((item) => item.id === songId)?.title
        : undefined;

      return {
        id: recording.id,
        label: `${recording.id} (${recording.durationSec}s)${songTitle ? ` - ${songTitle}` : ''}`,
      };
    });

    return {
      currentRecordingId: currentRecording?.id ?? null,
      currentRecordingLabel,
      isPlaying: state.playback.isPlaying,
      shuffleEnabled: state.playback.shuffleEnabled,
      repeatEnabled: state.playback.repeatEnabled,
      recordings,
    };
  };

  return {
    subscribe(listener) {
      return gateway.subscribe(listener);
    },
    getViewModel,
    async togglePlayPause() {
      await gateway.togglePlayPause();
    },
    async toggleShuffle() {
      await gateway.toggleShuffle();
    },
    async toggleRepeat() {
      await gateway.toggleRepeat();
    },
    async selectRecording(recordingId) {
      await gateway.selectRecording(recordingId);
    },
  };
};
