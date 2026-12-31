'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getCardRecommendation, type DetectionMethod } from '@/app/api/user';
import { usePoints } from '@/contexts/PointsContext';
import { useCardSettings } from '@/hooks/useCardSettings';
import { getErrorMessage } from '@/lib/errors';
import type { RecommendationResponse } from '@/types';

interface Query {
  description: string;
  amount?: number;
  /** Leave both out to let the server detect the category its own way. */
  category?: string;
  detectionMethod?: DetectionMethod;
}

interface SearchContextValue {
  input: string;
  setInput: (value: string) => void;
  amount: string;
  setAmount: (value: string) => void;
  query: Query | null;
  loading: boolean;
  error: string | null;
  /** Stays on screen while a new lookup runs, and if one fails. */
  result: RecommendationResponse | null;
  search: (query: Query) => void;
  reset: () => void;
}

const SearchContext = createContext<SearchContextValue | undefined>(undefined);

/** Lives above the pages, so a result is still there after visiting another page. */
export function SearchProvider({ children }: { children: React.ReactNode }) {
  const { settings, walletKey } = usePoints();
  const cardSettings = useCardSettings();
  const [input, setInput] = useState('');
  const [amount, setAmount] = useState('');
  const [query, setQuery] = useState<Query | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RecommendationResponse | null>(null);

  // Also looks up the same purchase again when the user's cards or settings change
  useEffect(() => {
    if (!query || walletKey === null) return;
    let stale = false;
    const { description, amount: dollars, ...options } = query;

    setLoading(true);
    getCardRecommendation(description, dollars, { ...options, pointSettings: settings, cardSettings })
      .then((response) => {
        if (stale) return;
        setResult(response);
        setError(null);
      })
      .catch((err) => {
        if (!stale) setError(getErrorMessage(err));
      })
      .finally(() => {
        if (!stale) setLoading(false);
      });
    return () => {
      stale = true;
    };
  }, [query, settings, cardSettings, walletKey]);

  const reset = useCallback(() => {
    setInput('');
    setAmount('');
    setQuery(null);
    setLoading(false);
    setError(null);
    setResult(null);
  }, []);

  const value = useMemo(
    () => ({ input, setInput, amount, setAmount, query, loading, error, result, search: setQuery, reset }),
    [input, amount, query, loading, error, result, reset]
  );

  return <SearchContext.Provider value={value}>{children}</SearchContext.Provider>;
}

export function useSearch() {
  const context = useContext(SearchContext);
  if (!context) throw new Error('useSearch must be used within a SearchProvider');
  return context;
}
