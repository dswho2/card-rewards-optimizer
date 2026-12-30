import { useMemo } from 'react';
import { usePreferences } from '@/store/usePreferences';
import type { CardSettings } from '@/types';

/** Which rotating quarters are activated, and what each choose-your-own card is set to. */
export function useCardSettings(): CardSettings {
  const activated = usePreferences((s) => s.activated);
  const choices = usePreferences((s) => s.choices);
  return useMemo(() => ({ activated, choices }), [activated, choices]);
}
