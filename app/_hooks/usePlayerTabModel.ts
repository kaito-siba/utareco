import { useEffect, useMemo, useState } from 'react';

import {
  createPlayerTabUseCase,
  type PlayerTabUseCase,
} from '../_usecases/createPlayerTabUseCase';

const defaultUseCase = createPlayerTabUseCase();

export const usePlayerTabModel = (
  useCase: PlayerTabUseCase = defaultUseCase,
) => {
  const stableUseCase = useMemo(() => useCase, [useCase]);
  const [viewModel, setViewModel] = useState(() =>
    stableUseCase.getViewModel(),
  );

  useEffect(() => {
    setViewModel(stableUseCase.getViewModel());
    return stableUseCase.subscribe(() => {
      setViewModel(stableUseCase.getViewModel());
    });
  }, [stableUseCase]);

  const actions = useMemo(
    () => ({
      togglePlayPause: () => {
        void stableUseCase.togglePlayPause();
      },
      toggleShuffle: () => {
        void stableUseCase.toggleShuffle();
      },
      toggleRepeat: () => {
        void stableUseCase.toggleRepeat();
      },
      selectRecording: (recordingId: string) => {
        void stableUseCase.selectRecording(recordingId);
      },
    }),
    [stableUseCase],
  );

  return { viewModel, actions };
};
