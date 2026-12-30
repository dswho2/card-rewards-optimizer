'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import CardArt from '@/components/CardArt';
import Glow from '@/components/Glow';
import { useCardSettings } from '@/hooks/useCardSettings';
import { bonusRewards, cardColor, formatRate, rewardInText, shortName } from '@/lib/cards';
import type { Card, CardSettings } from '@/types';

const MAX_CARDS = 5;
/** How far apart cards sit, as a share of a card's width. Less where there isn't room. */
const MAX_STEP = 0.46;
/** How far the tilted end cards lean out past the fan, in card widths. */
const TILT = 0.1;

function strongestReward(card: Card, settings: CardSettings): string {
  const [best] = bonusRewards(card, settings).filter((reward) => !reward.portal_only);
  if (!best) return 'the same rate everywhere';
  return `${formatRate(best.multiplier)} on ${rewardInText(card, best)}`;
}

/**
 * The wallet held open like a hand of cards. Pointing at a card slides the ones on top of it
 * aside, so it shows in full while every other card keeps an edge to point at.
 */
export default function CardFan({ cards }: { cards: Card[] }) {
  const settings = useCardSettings();
  const areaRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ card: 0, step: MAX_STEP });
  const [liftedId, setLiftedId] = useState<string | null>(null);

  const shown = cards.slice(0, MAX_CARDS);
  const count = shown.length;
  const middle = (count - 1) / 2;
  const liftedIndex = shown.findIndex((card) => card.id === liftedId);
  const lifted = shown[liftedIndex];

  useLayoutEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    const measure = () => {
      const card = (area.firstElementChild as HTMLElement).offsetWidth;
      // Opened, the fan is two cards wide plus a step for each of the rest
      const room = (area.offsetWidth / card - 2) / Math.max(1, count - 2);
      setSize({ card, step: Math.min(MAX_STEP, room) });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    return () => observer.disconnect();
  }, [count]);

  if (count === 0) return null;

  /** How much wider the fan gets when it opens. */
  const opening = 1 - size.step;

  /** A card's centre, in card widths from the middle of the fan. */
  const centre = (index: number) => {
    const rest = (index - middle) * size.step;
    // The last card is already on top, so nothing has to move out of its way
    if (liftedIndex < 0 || liftedIndex === count - 1) return rest;
    return rest - opening / 2 + (index > liftedIndex ? opening : 0);
  };

  // Works from where cards are heading, not where they are mid-animation, so nothing flickers
  const pointAt = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left - box.width / 2) / size.card;
    // Once open, count everything the fan can reach, so it never closes under the pointer
    const edge = middle * size.step + 0.5 + (lifted ? opening / 2 : TILT);
    if (Math.abs(x) > edge) {
      if (event.pointerType === 'mouse') setLiftedId(null);
      return;
    }
    const index = Math.max(0, shown.findLastIndex((_, i) => centre(i) - 0.5 <= x));
    setLiftedId(shown[index].id);
  };

  return (
    <div aria-hidden className="mt-14 select-none">
      <Glow color={cardColor((lifted ?? shown[Math.round(middle)]).name)} />
      <div
        ref={areaRef}
        className="relative mx-auto h-36 max-w-4xl touch-pan-y sm:h-64"
        onPointerMove={pointAt}
        onPointerDown={pointAt}
        onPointerLeave={(event) => event.pointerType === 'mouse' && setLiftedId(null)}
      >
        {shown.map((card, index) => {
          const offset = index - middle;
          const isLifted = index === liftedIndex;
          return (
            <motion.div
              key={card.id}
              className="absolute left-1/2 top-8 -ml-16 w-32 origin-bottom sm:-ml-32 sm:w-64"
              initial={{ opacity: 0, y: 90, x: '0%', rotate: 0 }}
              animate={{
                opacity: 1,
                x: `${centre(index) * 100}%`,
                y: isLifted ? -20 : lifted ? 6 : Math.abs(offset) * 10,
                rotate: lifted ? 0 : offset * 5,
              }}
              transition={{ type: 'spring', stiffness: 320, damping: 32, delay: lifted ? 0 : index * 0.03 }}
            >
              <CardArt
                name={card.name}
                issuer={card.issuer}
                imageUrl={card.image_url}
                sizes="256px"
                priority
                className={`transition duration-300 ${
                  isLifted
                    ? 'shadow-[0_28px_50px_-14px_rgb(0_0_0/0.8)]'
                    : lifted
                      ? 'brightness-[0.55] shadow-[0_12px_30px_-12px_rgb(0_0_0/0.6)]'
                      : 'shadow-[0_18px_40px_-12px_rgb(0_0_0/0.6)]'
                }`}
              />
            </motion.div>
          );
        })}
      </div>
      <p className="mt-6 min-h-6 text-center text-muted">
        {lifted && (
          <>
            <span className="font-medium text-foreground">{shortName(lifted.name)}</span>
            {', '}
            {strongestReward(lifted, settings)}
          </>
        )}
      </p>
    </div>
  );
}
