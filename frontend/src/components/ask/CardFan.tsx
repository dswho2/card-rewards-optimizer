'use client';

import { useState } from 'react';
import { motion } from 'motion/react';
import CardArt from '@/components/CardArt';
import Glow from '@/components/Glow';
import { activeRewards, cardColor, categoryLabel, formatRate, shortName } from '@/lib/cards';
import type { Card } from '@/types';

const MAX_CARDS = 5;

function strongestReward(card: Card): string {
  const [best] = activeRewards(card).filter((reward) => !reward.portal_only);
  if (!best) return 'No bonus categories';
  return `${formatRate(best.multiplier)} on ${categoryLabel(best.category).toLowerCase()}`;
}

/** The wallet held open like a hand of cards. Pointing at one lifts it out. */
export default function CardFan({ cards }: { cards: Card[] }) {
  const [liftedId, setLiftedId] = useState<string | null>(null);
  const shown = cards.slice(0, MAX_CARDS);
  const middle = (shown.length - 1) / 2;
  const lifted = shown.find((card) => card.id === liftedId) ?? null;

  if (shown.length === 0) return null;

  return (
    <div aria-hidden className="mt-14 select-none">
      <Glow color={cardColor((lifted ?? shown[Math.round(middle)]).name)} />
      <div className="relative mx-auto h-44 max-w-3xl sm:h-64" onPointerLeave={() => setLiftedId(null)}>
        {shown.map((card, index) => {
          const offset = index - middle;
          const isLifted = card.id === liftedId;
          return (
            <motion.div
              key={card.id}
              className="absolute left-1/2 top-8 -ml-20 w-40 origin-bottom sm:-ml-32 sm:w-64"
              style={{ zIndex: isLifted ? 10 : index }}
              initial={{ opacity: 0, y: 90, x: 0, rotate: 0 }}
              animate={{
                opacity: 1,
                x: `${offset * 46}%`,
                y: isLifted ? -28 : Math.abs(offset) * 12,
                rotate: isLifted ? 0 : offset * 6,
                scale: isLifted ? 1.08 : 1,
              }}
              transition={{ type: 'spring', stiffness: 260, damping: 24, delay: liftedId ? 0 : index * 0.05 }}
              onPointerEnter={() => setLiftedId(card.id)}
              onPointerDown={() => setLiftedId(card.id)}
            >
              <CardArt
                name={card.name}
                issuer={card.issuer}
                imageUrl={card.image_url}
                sizes="256px"
                priority
                className="shadow-[0_18px_40px_-12px_rgb(0_0_0/0.6)]"
              />
            </motion.div>
          );
        })}
      </div>
      <p className="mt-6 h-6 text-center text-muted">
        {lifted && (
          <>
            <span className="font-medium text-foreground">{shortName(lifted.name)}</span>
            {', '}
            {strongestReward(lifted)}
          </>
        )}
      </p>
    </div>
  );
}
