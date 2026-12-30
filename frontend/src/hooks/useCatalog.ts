import { useCallback, useEffect, useState } from 'react';
import { searchCards } from '@/app/api/user';
import { getErrorMessage } from '@/lib/errors';
import type { Card } from '@/types';

let cached: Promise<Card[]> | null = null;

function loadCatalog(): Promise<Card[]> {
  cached ??= searchCards({}).catch((error) => {
    cached = null; // let the next attempt try again
    throw error;
  });
  return cached;
}

/** Every card in the database, loaded once per visit. */
export function useCatalog() {
  const [cards, setCards] = useState<Card[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    loadCatalog()
      .then(setCards)
      .catch((err) => setError(getErrorMessage(err)));
  }, []);

  useEffect(load, [load]);

  return { cards, error, retry: load };
}
