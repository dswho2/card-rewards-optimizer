'use client';

import Link from 'next/link';
import { Plane } from 'lucide-react';
import CardArt from '@/components/CardArt';
import CategoryIcon from '@/components/CategoryIcon';
import { categoryLabel, formatPercent, formatRate, shortName, type CategoryPick } from '@/lib/cards';
import { cn } from '@/lib/utils';

/** At or below this, a category has no real bonus card. */
const WEAK_PERCENT = 1.7;

interface CoverageListProps {
  picks: CategoryPick[];
  pointedCardId: string | null;
  onPoint: (cardId: string | null) => void;
}

export default function CoverageList({ picks, pointedCardId, onPoint }: CoverageListProps) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {picks.map(({ category, card, rate, percent, portal }) => {
        const weak = rate <= 1 || percent <= WEAK_PERCENT;
        return (
          <li
            key={category}
            onPointerEnter={() => onPoint(card.id)}
            onPointerLeave={() => onPoint(null)}
            className={cn(
              'rounded-3xl border bg-surface p-4 transition duration-300 hover:border-muted',
              pointedCardId === card.id && 'border-highlight',
              pointedCardId && pointedCardId !== card.id && 'opacity-40'
            )}
          >
            <div className="flex items-center gap-4">
              <CategoryIcon category={category} className="size-5 shrink-0 text-muted" />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-muted">{categoryLabel(category)}</p>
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
                  Find a stronger card for {categoryLabel(category).toLowerCase()}
                </Link>
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
