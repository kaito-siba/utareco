import { useEffect, useMemo, useState } from 'react';

import {
  createLibraryTabUseCase,
  type LibraryTabUseCase,
} from '../_usecases/createLibraryTabUseCase';
import type { CreateSongInput } from '../_usecases/gateway';

const defaultUseCase = createLibraryTabUseCase();

export const useLibraryTabModel = (
  useCase: LibraryTabUseCase = defaultUseCase,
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
      createSong: (input: CreateSongInput) => {
        void stableUseCase.createSong(input);
      },
    }),
    [stableUseCase],
  );

  return { viewModel, actions };
};
