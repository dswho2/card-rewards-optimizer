import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { CATEGORIES } from '@/lib/cards';
import type { CardSettings } from '@/types';

export interface QuickPick {
  id: string;
  /** Shown on the button, and looked up when it is pressed. */
  text: string;
}

export const DEFAULT_QUICK_PICKS: QuickPick[] = [
  { id: 'dinner', text: 'Dinner' },
  { id: 'groceries', text: 'Groceries' },
  { id: 'flight', text: 'Flight' },
  { id: 'hotel', text: 'Hotel' },
  { id: 'gas', text: 'Gas' },
  { id: 'streaming', text: 'Streaming' },
];

/** Left out of My cards until the user adds them, because few cards pay extra for them. */
const DEFAULT_HIDDEN = ['Drugstores', 'Utilities'];

/** How rewards are drawn in My cards. */
export type RewardView = 'lights' | 'skyline';

interface Preferences extends CardSettings {
  quickPicks: QuickPick[];
  categoryOrder: string[];
  hiddenCategories: string[];
  rewardView: RewardView;
  setQuickPicks: (picks: QuickPick[]) => void;
  setCategoryOrder: (order: string[]) => void;
  toggleCategory: (category: string) => void;
  resetCategories: () => void;
  setRewardView: (view: RewardView) => void;
  toggleActivated: (quarter: string) => void;
  choose: (cardId: string, category: string) => void;
}

const toggle = (list: string[], item: string) =>
  list.includes(item) ? list.filter((other) => other !== item) : [...list, item];

/** How the user has set things up. Kept in this browser, with or without an account. */
export const usePreferences = create<Preferences>()(
  persist(
    (set) => ({
      quickPicks: DEFAULT_QUICK_PICKS,
      categoryOrder: [...CATEGORIES],
      hiddenCategories: DEFAULT_HIDDEN,
      rewardView: 'lights',
      activated: [],
      choices: {},
      setQuickPicks: (quickPicks) => set({ quickPicks }),
      setCategoryOrder: (categoryOrder) => set({ categoryOrder }),
      toggleCategory: (category) =>
        set((state) => ({ hiddenCategories: toggle(state.hiddenCategories, category) })),
      resetCategories: () => set({ categoryOrder: [...CATEGORIES], hiddenCategories: DEFAULT_HIDDEN }),
      setRewardView: (rewardView) => set({ rewardView }),
      toggleActivated: (quarter) => set((state) => ({ activated: toggle(state.activated, quarter) })),
      choose: (cardId, category) =>
        set((state) => ({ choices: { ...state.choices, [cardId]: category } })),
    }),
    { name: 'card-rewards-preferences' }
  )
);

/** The saved order, plus any category added to the site since it was saved. */
export const allCategories = (order: string[]) => {
  const known = order.filter((name) => CATEGORIES.some((category) => category === name));
  return [...known, ...CATEGORIES.filter((category) => !known.includes(category))];
};
