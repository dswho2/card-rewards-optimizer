'use client';

import { usePoints } from '@/contexts/PointsContext';
import { useCardSettings } from '@/hooks/useCardSettings';
import {
  activeRewards, categoryInText, choicesFor, chosenCategory, formatDay, formatPercent, formatRate, percentBack,
  quartersFor, rewardLabel, rewardNotes,
} from '@/lib/cards';
import type { Card } from '@/types';

/** Everything a card earns, with points counted at the user's value. */
export default function CardRates({ card }: { card: Card }) {
  const { centsPerPoint } = usePoints();
  const cents = centsPerPoint(card.id);
  const settings = useCardSettings();
  const choices = choicesFor(card);
  // A choose-your-own bonus is one line, whichever category it is set to
  const rewards = activeRewards(card).filter(
    (r) => r.reward_type !== 'choice' || r.category === chosenCategory(card, settings)
  );
  const next = quartersFor(card).find((quarter) => !quarter.current);

  return (
    <>
      <ul>
        {rewards.map((reward, index) => (
          <li key={index} className="flex items-baseline justify-between gap-4 border-t py-3">
            <span>
              {rewardLabel(card, reward)}
              {reward.portal_only && !reward.notes && <span className="text-muted"> through the travel portal</span>}
              {reward.reward_type === 'rotating' && (
                <span className="block text-sm text-highlight">
                  This quarter only, until {formatDay(reward.end_date!.slice(0, 10))}
                </span>
              )}
              {reward.reward_type === 'choice' && (
                <span className="block text-sm text-highlight">
                  Or choose {choices.filter((name) => name !== reward.category).map((name) => (name === 'Travel' ? 'travel' : categoryInText(name))).join(', ')}
                </span>
              )}
              {reward.category !== 'All' && reward.notes && reward.notes !== rewardLabel(card, reward) && (
                <span className="block text-sm text-muted">{rewardNotes(reward.notes)}</span>
              )}
            </span>
            <span className="whitespace-nowrap">
              <span className="text-muted">{formatRate(reward.multiplier)}</span>{' '}
              <span className="ml-2 font-semibold">{formatPercent(percentBack(Number(reward.multiplier), cents))}</span>
            </span>
          </li>
        ))}
        {rewards.length === 0 && <li className="border-t py-3 text-muted">This card doesn&apos;t earn rewards.</li>}
      </ul>
      {next && (
        <p className="border-t py-3 text-sm text-muted">
          From {formatDay(next.start)}:{' '}
          {next.rewards.map((r) => `${formatRate(r.multiplier)} ${categoryInText(r.category)}`).join(', ')}
        </p>
      )}
    </>
  );
}
