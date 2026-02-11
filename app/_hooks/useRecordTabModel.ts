import { useEffect, useMemo, useState } from 'react';

import {
  createRecordTabUseCase,
  type RecordTabUseCase,
} from '../_usecases/createRecordTabUseCase';

const defaultUseCase = createRecordTabUseCase();

export const useRecordTabModel = (
  useCase: RecordTabUseCase = defaultUseCase,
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
      startRecording: () => {
        void stableUseCase.startRecording();
      },
      stopRecording: () => {
        void stableUseCase.stopRecording();
      },
      confirmLink: (songId: string) => {
        void stableUseCase.confirmLink(songId);
      },
    }),
    [stableUseCase],
  );

  return { viewModel, actions };
};
