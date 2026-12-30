'use client';

import CardArt from '@/components/CardArt';
import TiltCard from '@/components/TiltCard';
import Modal from '@/components/ui/Modal';
import { Button } from '@/components/ui/button';
import { usePoints } from '@/contexts/PointsContext';
import { useUser } from '@/contexts/UserContext';
import { useCardActions } from '@/hooks/useCardActions';
import { activeRewards, categoryLabel, formatCents, formatFee, formatPercent, formatRate, percentBack, shortName } from '@/lib/cards';
import type { Card } from '@/types';

export default function CardDetailsDialog({ card, onClose }: { card: Card; onClose: () => void }) {
  const { values, centsPerPoint } = usePoints();
  const { cards: owned } = useUser();
  const { add, remove, addingId } = useCardActions();
  const cents = centsPerPoint(card.id);
  const program = values?.programs.find((p) => p.id === values.cards[card.id]?.program);
  const isOwned = owned.some((c) => c.id === card.id);
  const rewards = activeRewards(card);

  return (
    <Modal title={shortName(card.name)} onClose={onClose}>
      <div className="-mx-6 overflow-y-auto px-6">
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
                {categoryLabel(reward.category)}
                {reward.portal_only && <span className="block text-sm text-muted">Booked through the travel portal</span>}
                {reward.cap && (
                  <span className="block text-sm text-muted">Up to ${Number(reward.cap).toLocaleString('en-US')} in spending</span>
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
