import { type AppGateway, appGateway, type CreateSongInput } from './gateway';

export interface LibraryRecordingItem {
  id: string;
  durationSec: number;
  recordedAt: string;
}

export interface LibrarySongItem {
  id: string;
  title: string;
  artist?: string;
  durationSec?: number;
  linkedRecordings: LibraryRecordingItem[];
}

export interface LibraryTabViewModel {
  songs: LibrarySongItem[];
}

export interface LibraryTabUseCase {
  subscribe(listener: () => void): () => void;
  getViewModel(): LibraryTabViewModel;
  createSong(input: CreateSongInput): Promise<void>;
}

export const createLibraryTabUseCase = (
  gateway: AppGateway = appGateway,
): LibraryTabUseCase => {
  const getViewModel = (): LibraryTabViewModel => {
    const state = gateway.getState();

    const songs = [...state.songs]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((song) => {
        const linkedRecordingIds = state.links
          .filter((link) => link.songId === song.id)
          .map((link) => link.recordingId);

        const linkedRecordings = linkedRecordingIds
          .map((recordingId) =>
            state.recordings.find((recording) => recording.id === recordingId),
          )
          .filter((recording): recording is NonNullable<typeof recording> =>
            Boolean(recording),
          )
          .map((recording) => ({
            id: recording.id,
            durationSec: recording.durationSec,
            recordedAt: recording.recordedAt,
          }));

        return {
          id: song.id,
          title: song.title,
          artist: song.artist,
          durationSec: song.durationSec,
          linkedRecordings,
        };
      });

    return { songs };
  };

  return {
    subscribe(listener) {
      return gateway.subscribe(listener);
    },
    getViewModel,
    async createSong(input) {
      await gateway.createSong(input);
    },
  };
};
