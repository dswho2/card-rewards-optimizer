'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { ArrowLeft } from 'lucide-react';
import CardArt from '@/components/CardArt';
import Glow from '@/components/Glow';
import CardPointsControl from '@/components/points/CardPointsControl';
import TiltCard from '@/components/TiltCard';
import { Button } from '@/components/ui/button';
import { usePoints } from '@/contexts/PointsContext';
import { cardColor, cardHref, categoryInText, formatCents, formatFee, listInText, shortName, type CategoryPick } from '@/lib/cards';
import { cn } from '@/lib/utils';
import type { Card } from '@/types';
import BonusSettings from './BonusSettings';
import CardRates from './CardRates';

interface CardViewProps {
  card: Card;
  /** All of the user's cards, to switch between. */
  cards: Card[];
  picks: CategoryPick[];
  /** Left out for sample cards. */
  onRemove?: (card: Card) => void;
}

/** Categories where this card is the only best one, and those where others match it, by who they are. */
function standing(card: Card, picks: CategoryPick[]) {
  const bestFor: string[] = [];
  const ties = new Map<string, string[]>();
  for (const { category, winners } of picks) {
    if (!winners.some((winner) => winner.card.id === card.id && winner.rate > 1)) continue;
    const others = winners.filter((winner) => winner.card.id !== card.id);
    const group = listInText(others.map((winner) => shortName(winner.card.name)));
    if (others.length === 0) bestFor.push(categoryInText(category));
    else ties.set(group, [...(ties.get(group) ?? []), categoryInText(category)]);
  }
  return { bestFor, ties: [...ties] };
}

/** One card at full size, with everything about it that can be set. */
export default function CardView({ card, cards, picks, onRemove }: CardViewProps) {
  const router = useRouter();
  const { values } = usePoints();
  const stripRef = useRef<HTMLElement>(null);
  const name = shortName(card.name);
  const points = values?.cards[card.id];
  const program = values?.programs.find((p) => p.id === points?.program);
  const { bestFor, ties } = standing(card, picks);

  // Keeps this card in sight when there are more than fit across
  useEffect(() => {
    const strip = stripRef.current;
    const current = strip?.querySelector<HTMLElement>('[aria-current]');
    if (!strip || !current) return;
    const middle = current.getBoundingClientRect().left - strip.getBoundingClientRect().left + current.offsetWidth / 2;
    strip.scrollBy({ left: middle - strip.clientWidth / 2 });
  }, [card.id]);

  return (
    <>
      <Glow color={cardColor(card.name)} />

      <div className="mb-8 flex flex-wrap items-center gap-x-6 gap-y-4">
        <Link
          href="/cards"
          className="-ml-3 flex h-11 items-center gap-2 rounded-xl px-3 font-medium text-muted transition-colors hover:bg-raised hover:text-foreground"
        >
          <ArrowLeft className="size-5" /> All cards
        </Link>
        {cards.length > 1 && (
          <nav
            ref={stripRef}
            aria-label="Your cards"
            className="-mx-4 flex min-w-0 gap-3 overflow-x-auto px-4 py-2 [scrollbar-width:none] sm:mx-0 sm:ml-auto sm:max-w-md sm:px-1"
          >
            {cards.map((other) => (
              <Link
                key={other.id}
                href={cardHref(other.id)}
                replace
                scroll={false}
                aria-label={shortName(other.name)}
                title={shortName(other.name)}
                aria-current={other.id === card.id ? 'page' : undefined}
                className={cn(
                  'w-16 shrink-0 rounded-md outline-offset-2 transition duration-200',
                  other.id === card.id ? 'outline-2 outline-highlight' : 'opacity-60 hover:-translate-y-0.5 hover:opacity-100'
                )}
              >
                <CardArt name={other.name} imageUrl={other.image_url} small sizes="80px" />
              </Link>
            ))}
          </nav>
        )}
      </div>

      <div className="grid items-start gap-8 md:grid-cols-2 md:gap-14">
        <div className="md:sticky md:top-24">
          <TiltCard className="mx-auto max-w-lg">
            <motion.div
              key={card.id}
              initial={{ opacity: 0, rotateY: -50, scale: 0.9 }}
              animate={{ opacity: 1, rotateY: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 170, damping: 20 }}
            >
              <CardArt
                name={card.name}
                issuer={card.issuer}
                imageUrl={card.image_url}
                sizes="512px"
                priority
                className="shadow-[0_40px_80px_-24px_rgb(0_0_0/0.75)]"
              />
            </motion.div>
          </TiltCard>
        </div>

        <div className="min-w-0">
          <h1 className="text-4xl font-semibold tracking-tight">{name}</h1>
          <p className="mt-2 text-lg text-muted">{card.issuer}, {formatFee(card.annual_fee).toLowerCase()}</p>
          {bestFor.length + ties.length > 0 && (
            <div className="mt-4 space-y-1">
              {bestFor.length > 0 && (
                <p><span className="text-muted">Your best card for </span>{listInText(bestFor)}</p>
              )}
              {ties.map(([others, categories]) => (
                <p key={others}>
                  <span className="text-muted">Tied for best on </span>{listInText(categories)}
                  <span className="text-muted"> with </span>{others}
                </p>
              ))}
            </div>
          )}

          <section className="mt-8 rounded-3xl border bg-surface p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">{program ? 'What a point is worth' : 'Cash back'}</h2>
                <p className="text-sm text-muted">
                  {program?.name ??
                    (points?.pointsWith
                      ? `Holding ${points.pointsWith} too would turn this into points, with a value you can set here.`
                      : 'Paid in cash, so there is no points value to set.')}
                </p>
              </div>
              {program && points && (
                <p className="text-3xl font-semibold tracking-tight">{formatCents(points.centsPerPoint)}</p>
              )}
            </div>
            {program && (
              <div className="mt-4">
                <CardPointsControl cardId={card.id} label="I plan to use them for" />
                <p className="mt-4 text-sm text-muted">
                  Used whenever this card is compared for a purchase. Transfer values are estimates.
                </p>
              </div>
            )}
          </section>

          <BonusSettings cards={[card]} single />

          <section className="mt-10">
            <h2 className="mb-3 text-lg font-semibold">What it earns</h2>
            <CardRates card={card} />
          </section>

          {onRemove && (
            <Button
              variant="secondary"
              className="mt-8"
              onClick={() => {
                onRemove(card);
                router.push('/cards');
              }}
            >
              Remove from my cards
            </Button>
          )}
        </div>
      </div>
    </>
  );
}
