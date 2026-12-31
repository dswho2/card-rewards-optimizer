import { useCallback, useState } from 'react';
import { removeUserCard, saveUserCard, updateCardPositions } from '@/app/api/user';
import { useUser } from '@/contexts/UserContext';
import { getErrorMessage } from '@/lib/errors';
import { shortName } from '@/lib/cards';
import { useAuthStore } from '@/store/useAuthStore';
import { useUiStore } from '@/store/useUiStore';
import type { Card } from '@/types';

const toPositions = (cards: Card[]) => cards.map((card, position) => ({ cardId: card.id, position }));

/** Changes to the user's cards. Each shows at once, and is put back if saving fails. */
export function useCardActions() {
  const { cards, addCard, reorderCards, refetchCards } = useUser();
  const showToast = useUiStore((s) => s.showToast);
  const openSignIn = useUiStore((s) => s.openSignIn);
  const [addingId, setAddingId] = useState<string | null>(null);

  const fail = useCallback(
    async (error: unknown) => {
      showToast({ message: getErrorMessage(error), tone: 'error' });
      await refetchCards();
    },
    [refetchCards, showToast]
  );

  const add = async (card: Card) => {
    if (!useAuthStore.getState().isLoggedIn) {
      openSignIn();
      return;
    }
    setAddingId(card.id);
    try {
      await saveUserCard(card.id);
      addCard(card);
      showToast({ message: `${shortName(card.name)} added to your cards` });
    } catch (error) {
      await fail(error);
    } finally {
      setAddingId(null);
    }
  };

  const reorder = async (next: Card[]) => {
    reorderCards(next);
    try {
      await updateCardPositions(toPositions(next));
    } catch (error) {
      await fail(error);
    }
  };

  const remove = async (card: Card) => {
    const before = cards;
    reorderCards(before.filter((c) => c.id !== card.id));
    try {
      await removeUserCard(card.id);
    } catch (error) {
      await fail(error);
      return;
    }
    showToast({
      message: `${shortName(card.name)} removed`,
      action: {
        label: 'Undo',
        run: async () => {
          try {
            await saveUserCard(card.id);
            await updateCardPositions(toPositions(before));
            await refetchCards();
          } catch (error) {
            await fail(error);
          }
        },
      },
    });
  };

  return { add, remove, reorder, addingId };
}
