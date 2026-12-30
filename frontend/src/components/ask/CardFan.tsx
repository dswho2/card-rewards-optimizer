'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { arrayMove } from '@dnd-kit/sortable';
import { motion } from 'motion/react';
import CardArt from '@/components/CardArt';
import Glow from '@/components/Glow';
import { useCardSettings } from '@/hooks/useCardSettings';
import { bonusRewards, cardColor, cardHref, formatRate, rewardInText, shortName } from '@/lib/cards';
import type { Card, CardSettings } from '@/types';

/** How far apart cards sit, as a share of a card's width. Less where there isn't room. */
const MAX_STEP = 0.46;
/** Any closer and a card is too thin to point at, so the rest are left to My cards. */
const MIN_STEP = 0.2;
/** How far the tilted end cards lean out past the fan, in card widths. */
const TILT = 0.1;
/** Pixels a press can wander and still be a click. */
const SLOP = 6;
const HOLD_MS = 300;

function strongestReward(card: Card, settings: CardSettings): string {
  const [best] = bonusRewards(card, settings).filter((reward) => !reward.portal_only);
  if (!best) return 'the same rate everywhere';
  return `${formatRate(best.multiplier)} on ${rewardInText(card, best)}`;
}

interface Press {
  id: string;
  x: number;
  y: number;
  /** The same place, in card widths from the middle of the fan. */
  across: number;
  /** Already open before this press, so on a phone a second tap goes to its details. */
  wasLifted: boolean;
  hold?: ReturnType<typeof setTimeout>;
}

interface Drag {
  id: string;
  order: string[];
  /** The card's centre, in card widths from the middle of the fan. */
  at: number;
  /** Where on the card it was picked up. */
  grip: number;
}

interface CardFanProps {
  cards: Card[];
  /** Left out for sample cards, which can't be moved. */
  onReorder?: (cards: Card[]) => void;
}

/**
 * The wallet held open like a hand of cards. Pointing at a card slides the ones on top of it
 * aside, so it shows in full while every other card keeps an edge to point at. Clicking opens
 * its details, and dragging moves it.
 */
export default function CardFan({ cards, onReorder }: CardFanProps) {
  const router = useRouter();
  const settings = useCardSettings();
  const areaRef = useRef<HTMLDivElement>(null);
  const press = useRef<Press | null>(null);
  const dragging = useRef(false);
  const [size, setSize] = useState({ card: 0, area: 0 });
  const [liftedId, setLiftedId] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);

  // Opened, the fan is two cards wide plus a step for each of the rest
  const spare = size.card ? size.area / size.card - 2 : 3 * MIN_STEP;
  const count = Math.min(cards.length, 2 + Math.max(0, Math.floor(spare / MIN_STEP + 0.01)));
  const step = size.card ? Math.min(MAX_STEP, spare / Math.max(1, count - 2)) : MAX_STEP;

  const inHand = cards.slice(0, count);
  const shown = drag
    ? drag.order.map((id) => inHand.find((card) => card.id === id)).filter((card): card is Card => Boolean(card))
    : inHand;
  const middle = (count - 1) / 2;
  const liftedIndex = shown.findIndex((card) => card.id === liftedId);
  const lifted = shown[liftedIndex];
  const hasCards = count > 0;

  useLayoutEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    const measure = () =>
      setSize({ card: (area.firstElementChild as HTMLElement).offsetWidth, area: area.offsetWidth });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    return () => observer.disconnect();
  }, [hasCards]);

  // Keeps the page from scrolling under a finger that is moving a card
  useEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    const hold = (event: TouchEvent) => dragging.current && event.preventDefault();
    area.addEventListener('touchmove', hold, { passive: false });
    return () => area.removeEventListener('touchmove', hold);
  }, [hasCards]);

  useEffect(() => () => clearTimeout(press.current?.hold), []);

  if (!hasCards) return null;

  /** How much wider the fan gets when it opens. */
  const opening = 1 - step;

  const restingAt = (index: number) => (index - middle) * step;
  /** A card's centre, in card widths from the middle of the fan. */
  const centre = (index: number) => {
    if (drag) return shown[index].id === drag.id ? drag.at : restingAt(index);
    // The last card is already on top, so nothing has to move out of its way
    if (liftedIndex < 0 || liftedIndex === count - 1) return restingAt(index);
    return restingAt(index) - opening / 2 + (index > liftedIndex ? opening : 0);
  };

  const across = (event: React.PointerEvent) => {
    const box = areaRef.current!.getBoundingClientRect();
    return (event.clientX - box.left - box.width / 2) / size.card;
  };

  // Works from where cards are heading, not where they are mid-animation, so nothing flickers
  const indexAt = (x: number) => {
    // Once open, count everything the fan can reach, so it never closes under the pointer
    const edge = middle * step + 0.5 + (lifted ? opening / 2 : TILT);
    if (Math.abs(x) > edge) return -1;
    return Math.max(0, shown.findLastIndex((_, i) => centre(i) - 0.5 <= x));
  };

  const pointAt = (event: React.PointerEvent) => {
    const card = shown[indexAt(across(event))];
    if (card) setLiftedId(card.id);
    else if (event.pointerType === 'mouse') setLiftedId(null);
    return card;
  };

  const endPress = () => {
    clearTimeout(press.current?.hold);
    press.current = null;
  };

  const pickUp = (id: string, x: number, pointerId: number) => {
    const index = shown.findIndex((card) => card.id === id);
    endPress();
    dragging.current = true;
    areaRef.current?.setPointerCapture(pointerId);
    setLiftedId(id);
    setDrag({ id, order: shown.map((card) => card.id), at: centre(index), grip: x - centre(index) });
  };

  const drop = (keep: boolean) => {
    dragging.current = false;
    setDrag(null);
    if (keep && drag && shown.some((card, i) => card !== inHand[i])) onReorder?.([...shown, ...cards.slice(count)]);
  };

  const handleDown = (event: React.PointerEvent) => {
    if (event.button !== 0 || !event.isPrimary) return;
    const card = pointAt(event);
    if (!card) return;
    const x = across(event);
    const { pointerId } = event;
    press.current = {
      id: card.id,
      x: event.clientX,
      y: event.clientY,
      across: x,
      wasLifted: liftedId === card.id,
      // A finger sliding across looks through the cards, so moving one takes a short hold
      hold: event.pointerType !== 'mouse' && onReorder && cards.length > 1
        ? setTimeout(() => pickUp(card.id, x, pointerId), HOLD_MS)
        : undefined,
    };
  };

  const handleMove = (event: React.PointerEvent) => {
    if (drag) {
      const at = across(event) - drag.grip;
      const from = drag.order.indexOf(drag.id);
      const to = Math.max(0, Math.min(count - 1, Math.round(at / step + middle)));
      setDrag({ ...drag, at, order: from === to ? drag.order : arrayMove(drag.order, from, to) });
      return;
    }
    const held = press.current;
    if (held) {
      if (Math.hypot(event.clientX - held.x, event.clientY - held.y) <= SLOP) return;
      if (event.pointerType === 'mouse' && onReorder && cards.length > 1) {
        pickUp(held.id, held.across, event.pointerId);
        return;
      }
      endPress();
    }
    pointAt(event);
  };

  const handleUp = (event: React.PointerEvent) => {
    if (drag) {
      drop(true);
      return;
    }
    const held = press.current;
    endPress();
    if (held && (event.pointerType === 'mouse' || held.wasLifted)) router.push(cardHref(held.id));
  };

  const more = cards.length - count;
  const lean = Math.min(5, 10 / Math.max(1, middle));

  return (
    <div className="mt-14 select-none">
      <Glow color={cardColor((lifted ?? shown[Math.round(middle)]).name)} />
      <div
        ref={areaRef}
        className={`relative mx-auto h-36 max-w-4xl touch-pan-y sm:h-64 ${drag ? 'cursor-grabbing' : lifted ? 'cursor-pointer' : ''}`}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={() => {
          endPress();
          if (drag) drop(false);
        }}
        onPointerLeave={(event) => {
          if (drag || event.pointerType !== 'mouse') return;
          endPress();
          setLiftedId(null);
        }}
        onContextMenu={(event) => event.preventDefault()}
      >
        {shown.map((card, index) => {
          const offset = index - middle;
          const isLifted = index === liftedIndex;
          const isDragged = drag?.id === card.id;
          return (
            <motion.div
              key={card.id}
              className="absolute left-1/2 top-8 -ml-16 w-32 origin-bottom sm:-ml-32 sm:w-64"
              style={{ zIndex: isDragged ? count : index }}
              initial={{ opacity: 0, y: 90, x: '0%', rotate: 0 }}
              animate={{
                opacity: 1,
                x: `${centre(index) * 100}%`,
                y: isLifted ? -20 : lifted ? 6 : Math.abs(offset) * lean * 2,
                rotate: lifted ? 0 : offset * lean,
                scale: isDragged ? 1.05 : 1,
              }}
              transition={
                isDragged
                  ? { type: 'spring', stiffness: 1400, damping: 80 }
                  : { type: 'spring', stiffness: 320, damping: 32, delay: lifted ? 0 : index * 0.03 }
              }
            >
              <button
                type="button"
                aria-label={`${shortName(card.name)} details`}
                onFocus={(event) => event.currentTarget.matches(':focus-visible') && setLiftedId(card.id)}
                // Presses are handled above, where they can also become drags. This is the keyboard.
                onClick={(event) => event.detail === 0 && router.push(cardHref(card.id))}
                className="block w-full cursor-[inherit] rounded-xl"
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
              </button>
            </motion.div>
          );
        })}
      </div>
      <p className="mt-6 min-h-6 text-center text-muted">
        {lifted ? (
          <>
            <span className="font-medium text-foreground">{shortName(lifted.name)}</span>
            {', '}
            {strongestReward(lifted, settings)}
          </>
        ) : (
          <>
            <span className="pointer-coarse:hidden">Click a card for details{onReorder && ', or drag to reorder'}</span>
            <span className="hidden pointer-coarse:inline">
              Tap a card twice for details{onReorder && ', or hold to move it'}
            </span>
          </>
        )}
      </p>
      {more > 0 && (
        <p className="mt-1 text-center text-sm text-muted">
          <Link href="/cards" className="underline underline-offset-4 hover:text-foreground">
            {more} more in My cards
          </Link>
        </p>
      )}
    </div>
  );
}
