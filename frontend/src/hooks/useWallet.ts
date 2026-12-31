import { useMemo } from 'react';
import { usePoints } from '@/contexts/PointsContext';
import { useUser } from '@/contexts/UserContext';
import { useAuthState } from '@/hooks/useAuthState';
import { useCatalog } from '@/hooks/useCatalog';
import type { Card } from '@/types';

/** The user's cards, or the sample cards for visitors who haven't signed in. */
export function useWallet() {
  const { isLoggedIn, mounted } = useAuthState();
  const { cards: owned, loading, error, refetchCards } = useUser();
  const { values } = usePoints();
  const { cards: catalog } = useCatalog();

  const sample = useMemo(
    () =>
      (values?.sampleCardIds ?? [])
        .map((id) => catalog?.find((card) => card.id === id))
        .filter((card): card is Card => Boolean(card)),
    [values, catalog]
  );

  return {
    cards: isLoggedIn ? owned : sample,
    isSample: mounted && !isLoggedIn,
    loading: !mounted || loading,
    error,
    refetchCards,
  };
}
