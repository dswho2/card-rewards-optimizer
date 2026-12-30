import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PointSettings } from '@/types';

interface PointSettingsState extends PointSettings {
  redeemFor: (programId: string, optionId: string) => void;
  /** `null` goes back to the default. */
  setValue: (key: string, cents: number | null) => void;
  reset: () => void;
}

/** How the user values points. Kept in this browser, with or without an account. */
export const usePointSettings = create<PointSettingsState>()(
  persist(
    (set) => ({
      redeem: {},
      values: {},
      redeemFor: (programId, optionId) =>
        set((state) => ({ redeem: { ...state.redeem, [programId]: optionId } })),
      setValue: (key, cents) =>
        set((state) => {
          const values = { ...state.values };
          if (cents === null) delete values[key];
          else values[key] = cents;
          return { values };
        }),
      reset: () => set({ redeem: {}, values: {} }),
    }),
    { name: 'card-rewards-point-settings', partialize: ({ redeem, values }) => ({ redeem, values }) }
  )
);
