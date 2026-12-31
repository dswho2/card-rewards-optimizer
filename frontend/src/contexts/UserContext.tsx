'use client';

import React, { createContext, useContext, useReducer, useEffect, useMemo, useCallback } from 'react';
import { getUserCards } from '@/app/api/user';
import { useAuthState } from '@/hooks/useAuthState';
import { getErrorMessage } from '@/lib/errors';
import { useAuthStore } from '@/store/useAuthStore';
import type { Card } from '@/types';

interface UserState {
  cards: Card[];
  loading: boolean;
  error: string | null;
  lastFetch: Date | null;
}

interface UserContextValue extends UserState {
  refetchCards: () => Promise<void>;
  addCard: (card: Card) => void;
  removeCard: (cardId: string) => void;
  reorderCards: (cards: Card[]) => void;
  clearUserData: () => void;
}

type UserAction =
  | { type: 'FETCH_START' }
  | { type: 'FETCH_SUCCESS'; payload: Card[] }
  | { type: 'FETCH_ERROR'; payload: string }
  | { type: 'ADD_CARD'; payload: Card }
  | { type: 'REMOVE_CARD'; payload: string }
  | { type: 'REORDER_CARDS'; payload: Card[] }
  | { type: 'CLEAR_DATA' };

const initialState: UserState = {
  cards: [],
  loading: false,
  error: null,
  lastFetch: null,
};

function userReducer(state: UserState, action: UserAction): UserState {
  switch (action.type) {
    case 'FETCH_START':
      return {
        ...state,
        loading: true,
        error: null,
      };
    case 'FETCH_SUCCESS':
      return {
        ...state,
        loading: false,
        cards: action.payload,
        error: null,
        lastFetch: new Date(),
      };
    case 'FETCH_ERROR':
      return {
        ...state,
        loading: false,
        error: action.payload,
      };
    case 'ADD_CARD':
      return {
        ...state,
        cards: [...state.cards, action.payload],
      };
    case 'REMOVE_CARD':
      return {
        ...state,
        cards: state.cards.filter(card => card.id !== action.payload),
      };
    case 'REORDER_CARDS':
      return {
        ...state,
        cards: action.payload,
      };
    case 'CLEAR_DATA':
      return initialState;
    default:
      return state;
  }
}

const UserContext = createContext<UserContextValue | undefined>(undefined);

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(userReducer, initialState);
  const { isLoggedIn, userId } = useAuthState();
  const initializeAuth = useAuthStore((s) => s.initializeAuth);

  // Read the saved session, and follow sign in and sign out in other tabs
  useEffect(() => {
    initializeAuth();
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'auth_token' || event.key === null) initializeAuth();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [initializeAuth]);

  const fetchCards = useCallback(async () => {
    if (!userId) return;
    // The answer is dropped if someone else has signed in while it was on its way
    const isCurrent = () => useAuthStore.getState().userId === userId;

    dispatch({ type: 'FETCH_START' });
    try {
      const cards = await getUserCards();
      if (isCurrent()) dispatch({ type: 'FETCH_SUCCESS', payload: cards });
    } catch (error) {
      if (isCurrent()) dispatch({ type: 'FETCH_ERROR', payload: getErrorMessage(error) });
    }
  }, [userId]);

  useEffect(() => {
    dispatch({ type: 'CLEAR_DATA' });
    fetchCards();
  }, [fetchCards]);

  // Memoize the context value to prevent unnecessary re-renders
  const value: UserContextValue = useMemo(() => ({
    ...state,
    // Only the first load counts: a refresh keeps the cards on screen
    loading: isLoggedIn && !state.lastFetch && !state.error,
    refetchCards: fetchCards,
    addCard: (card: Card) => dispatch({ type: 'ADD_CARD', payload: card }),
    removeCard: (cardId: string) => dispatch({ type: 'REMOVE_CARD', payload: cardId }),
    reorderCards: (cards: Card[]) => dispatch({ type: 'REORDER_CARDS', payload: cards }),
    clearUserData: () => dispatch({ type: 'CLEAR_DATA' }),
  }), [state, isLoggedIn, fetchCards]);

  return (
    <UserContext.Provider value={value}>
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
}