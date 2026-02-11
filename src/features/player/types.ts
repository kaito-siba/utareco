export type RepeatMode = 'off' | 'one' | 'all';

export interface PlayerState {
  shuffle: boolean;
  repeat: RepeatMode;
}

export const DEFAULT_PLAYER_STATE: PlayerState = {
  shuffle: false,
  repeat: 'off',
};
