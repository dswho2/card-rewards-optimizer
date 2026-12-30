'use client';

import CardArt from '@/components/CardArt';
import TiltCard from '@/components/TiltCard';
import Modal from '@/components/ui/Modal';
import { Button } from '@/components/ui/button';
import { usePoints } from '@/contexts/PointsContext';
import { useUser } from '@/contexts/UserContext';
import { useCardActions } from '@/hooks/useCardActions';
import { useCardSettings } from '@/hooks/useCardSettings';
import {
  activeRewards, categoryInText, choicesFor, chosenCategory, formatCents, formatDay, formatFee, formatPercent, formatRate, percentBack,
  quartersFor, rewardLabel, rewardNotes, shortName,
} from '@/lib/cards';
import type { Card } from '@/types';

export default function CardDetailsDialog({ card, onClose }: { card: Card; onClose: () => void }) {
  const { values, centsPerPoint } = usePoints();
  const { cards: owned } = useUser();
  const { add, remove, addingId } = useCardActions();
  const cents = centsPerPoint(card.id);
  const program = values?.programs.find((p) => p.id === values.cards[card.id]?.program);
  const isOwned = owned.some((c) => c.id === card.id);
  const settings = useCardSettings();
  const choices = choicesFor(card);
  // A choose-your-own bonus is one line, whichever category it is set to
  const rewards = activeRewards(card).filter(
    (r) => r.reward_type !== 'choice' || r.category === chosenCategory(card, settings)
  );
  const next = quartersFor(card).find((quarter) => !quarter.current);

  return (
    <Modal title={shortName(card.name)} onClose={onClose}>
      <div className="-mx-6 modal-scroll px-6">
        <TiltCard className="mx-auto max-w-72 py-2">
          <CardArt name={card.name} issuer={card.issuer} imageUrl={card.image_url} sizes="288px" />
        </TiltCard>
        <p className="mt-4 text-center text-muted">
          {card.issuer}, {formatFee(card.annual_fee).toLowerCase()}
        </p>

        <ul className="mt-5">
          {rewards.map((reward, index) => (
            <li key={index} className="flex items-baseline justify-between gap-4 border-t py-3">
              <span>
                {rewardLabel(card, reward)}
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
                {reward.category !== 'All' && reward.notes && (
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
        <p className="border-t pt-3 text-sm text-muted">
          {program ? `Earns ${program.name}, counted at ${formatCents(cents)} each.` : 'Counted as cash back.'}
        </p>
      </div>

      <div className="mt-6">
        {isOwned ? (
          <Button variant="secondary" className="w-full" onClick={() => { remove(card); onClose(); }}>
            Remove from my cards
          </Button>
        ) : (
          <Button className="w-full" disabled={addingId !== null} onClick={async () => { onClose(); await add(card); }}>
            I have this card
          </Button>
        )}
      </div>
    </Modal>
  );
}
