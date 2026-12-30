'use client';

import Link from 'next/link';
import { Plane } from 'lucide-react';
import CardArt from '@/components/CardArt';
import CategoryIcon from '@/components/CategoryIcon';
import { categoryInText, categoryLabel, formatPercent, formatRate, shortName, type CategoryPick } from '@/lib/cards';
import { cn } from '@/lib/utils';

/** At or below this, a category has no real bonus card. */
const WEAK_PERCENT = 1.5;

interface CoverageListProps {
  picks: CategoryPick[];
  /** The category being pointed at. */
  pointed: string | null;
  /** The card being pointed at above, whose categories light up. */
  pointedCardId: string | null;
  onPoint: (category: string | null) => void;
}

export default function CoverageList({ picks, pointed, pointedCardId, onPoint }: CoverageListProps) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {picks.map(({ category, card, rate, percent, portal }) => {
        const weak = rate <= 1 || percent <= WEAK_PERCENT;
        const isPointed = pointed === category;
        const lit = isPointed || (pointed === null && pointedCardId === card.id);
        const faded = pointed === null && pointedCardId !== null && !lit;
        return (
          <li
            key={category}
            onPointerEnter={(event) => event.pointerType === 'mouse' && onPoint(category)}
            onPointerLeave={() => onPoint(null)}
            className={cn(
              'rounded-3xl border bg-surface p-4 transition duration-200',
              lit && 'border-highlight',
              isPointed && 'bg-[color-mix(in_oklab,var(--highlight)_10%,var(--surface))] ring-1 ring-highlight',
              faded && 'opacity-45'
            )}
          >
            <div className="flex items-center gap-4">
              <CategoryIcon
                category={category}
                className={cn('size-5 shrink-0 transition-colors', lit ? 'text-highlight' : 'text-muted')}
              />
              <div className="min-w-0 flex-1">
                <p className={cn('text-sm transition-colors', isPointed ? 'text-foreground' : 'text-muted')}>
                  {categoryLabel(category)}
                </p>
                <p className="font-semibold">{shortName(card.name)}</p>
              </div>
              <div className="text-right">
                <p className={cn('text-xl font-semibold', weak && 'text-muted')}>{formatPercent(percent)}</p>
                <p className="text-sm text-muted">{formatRate(rate)}</p>
              </div>
              <CardArt name={card.name} imageUrl={card.image_url} small sizes="80px" className="w-16 shrink-0" />
            </div>
            {portal && (
              <p className="mt-3 flex items-center gap-2 border-t pt-3 text-sm text-muted">
                <Plane aria-hidden className="size-4 shrink-0" />
                {formatPercent(portal.percent)} with {shortName(portal.card.name)}, booked through its travel portal
              </p>
            )}
            {weak && (
              <p className="mt-3 border-t pt-3 text-sm">
                <Link
                  href={`/discover?category=${category}#browse`}
                  className="text-muted underline underline-offset-4 hover:text-foreground"
                >
                  Find a stronger card for {categoryInText(category)}
                </Link>
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
