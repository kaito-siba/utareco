import {
  DEFAULT_PLAYER_STATE,
  type PlayerState,
  type RepeatMode,
} from './types';

const REPEAT_ORDER: readonly RepeatMode[] = ['off', 'all', 'one'];

export interface PlayerStateRepository {
  getState(): Promise<PlayerState | null>;
  saveState(state: PlayerState): Promise<void>;
}

const normalizeState = (state: PlayerState | null): PlayerState => {
  if (state === null) {
    return DEFAULT_PLAYER_STATE;
  }

  return {
    shuffle: state.shuffle,
    repeat: state.repeat,
  };
};

export const getPlayerState = async (
  repository: PlayerStateRepository,
): Promise<PlayerState> => {
  const state = await repository.getState();
  return normalizeState(state);
};

export const setShuffle = async (
  repository: PlayerStateRepository,
  shuffle: boolean,
): Promise<PlayerState> => {
  const current = await getPlayerState(repository);
  const nextState: PlayerState = { ...current, shuffle };
  await repository.saveState(nextState);
  return nextState;
};

export const toggleShuffle = async (
  repository: PlayerStateRepository,
): Promise<PlayerState> => {
  const current = await getPlayerState(repository);
  const nextState: PlayerState = { ...current, shuffle: !current.shuffle };
  await repository.saveState(nextState);
  return nextState;
};

export const setRepeat = async (
  repository: PlayerStateRepository,
  repeat: RepeatMode,
): Promise<PlayerState> => {
  const current = await getPlayerState(repository);
  const nextState: PlayerState = { ...current, repeat };
  await repository.saveState(nextState);
  return nextState;
};

export const cycleRepeat = async (
  repository: PlayerStateRepository,
): Promise<PlayerState> => {
  const current = await getPlayerState(repository);
  const currentIndex = REPEAT_ORDER.indexOf(current.repeat);
  const nextIndex =
    currentIndex < 0 ? 0 : (currentIndex + 1) % REPEAT_ORDER.length;
  const nextState: PlayerState = {
    ...current,
    repeat: REPEAT_ORDER[nextIndex],
  };
  await repository.saveState(nextState);
  return nextState;
};
