'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getPointValues } from '@/app/api/user';
import { useUser } from '@/contexts/UserContext';
import { useAuthState } from '@/hooks/useAuthState';
import { getErrorMessage } from '@/lib/errors';
import { usePointSettings } from '@/store/usePointSettings';
import type { PointSettings, PointValues } from '@/types';

interface PointsContextValue {
  settings: PointSettings;
  /** Changes when the user or their set of cards changes. Null while that is loading. */
  walletKey: string | null;
  /** Null until loaded. */
  values: PointValues | null;
  error: string | null;
  retry: () => void;
  centsPerPoint: (cardId: string) => number;
}

const PointsContext = createContext<PointsContextValue | undefined>(undefined);

export function PointsProvider({ children }: { children: React.ReactNode }) {
  const redeem = usePointSettings((s) => s.redeem);
  const customValues = usePointSettings((s) => s.values);
  const cardChoices = usePointSettings((s) => s.cards);
  const settings = useMemo(
    () => ({ redeem, values: customValues, cards: cardChoices }),
    [redeem, customValues, cardChoices]
  );

  const { cards, loading } = useUser();
  const { mounted, userId } = useAuthState();
  const walletKey =
    mounted && !loading ? `${userId}:${cards.map((card) => card.id).sort().join()}` : null;

  const [values, setValues] = useState<PointValues | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Some cards' points are worth more when held together, so this follows the wallet
    if (walletKey === null) return;
    let stale = false;
    getPointValues(settings)
      .then((next) => {
        if (stale) return;
        setValues(next);
        setError(null);
      })
      .catch((err) => {
        if (!stale) setError(getErrorMessage(err));
      });
    return () => {
      stale = true;
    };
  }, [settings, walletKey, attempt]);

  const centsPerPoint = useCallback(
    (cardId: string) => values?.cards[cardId]?.centsPerPoint ?? 1,
    [values]
  );
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const value = useMemo(
    () => ({ settings, walletKey, values, error, retry, centsPerPoint }),
    [settings, walletKey, values, error, retry, centsPerPoint]
  );

  return <PointsContext.Provider value={value}>{children}</PointsContext.Provider>;
}

export function usePoints() {
  const context = useContext(PointsContext);
  if (!context) throw new Error('usePoints must be used within a PointsProvider');
  return context;
}
