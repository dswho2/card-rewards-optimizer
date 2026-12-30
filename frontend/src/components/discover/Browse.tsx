'use client';

import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import CardArt from '@/components/CardArt';
import TiltCard from '@/components/TiltCard';
import { Button } from '@/components/ui/button';
import { fieldClass } from '@/components/ui/field';
import { usePoints } from '@/contexts/PointsContext';
import { useCardSettings } from '@/hooks/useCardSettings';
import { useUser } from '@/contexts/UserContext';
import { CATEGORIES, activeRewards, categoryInText, categoryLabel, formatFee, formatPercent, formatRate, matchesSearch, percentBack, rateFor, shortName } from '@/lib/cards';
import { cn } from '@/lib/utils';
import type { Card } from '@/types';

const FEES: Record<string, (fee: number) => boolean> = {
  none: (fee) => fee === 0,
  under100: (fee) => fee < 100,
  over100: (fee) => fee >= 100,
};

interface BrowseProps {
  catalog: Card[];
  initialCategory: string | null;
  onOpen: (card: Card) => void;
}

export default function Browse({ catalog, initialCategory, onOpen }: BrowseProps) {
  const { centsPerPoint } = usePoints();
  const { cards: owned } = useUser();
  const cardSettings = useCardSettings();
  const [text, setText] = useState('');
  const [issuer, setIssuer] = useState('');
  const [fee, setFee] = useState('');
  const [category, setCategory] = useState<string | null>(initialCategory);

  const issuers = useMemo(
    () => [...new Set(catalog.map((card) => card.issuer).filter((name): name is string => Boolean(name)))].sort(),
    [catalog]
  );

  const results = useMemo(() => {
    const matches = catalog
      .filter((card) => matchesSearch(card, text))
      .filter((card) => !issuer || card.issuer === issuer)
      .filter((card) => !fee || FEES[fee](card.annual_fee))
      .map((card) => {
        const rate = category ? rateFor(card, category, cardSettings) : 0;
        return { card, rate, percent: percentBack(rate, centsPerPoint(card.id)) };
      });
    return category
      ? matches.sort((a, b) => b.percent - a.percent || a.card.annual_fee - b.card.annual_fee)
      : matches;
  }, [catalog, text, issuer, fee, category, cardSettings, centsPerPoint]);

  const clear = () => {
    setText('');
    setIssuer('');
    setFee('');
    setCategory(null);
  };

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-[1fr_12rem_12rem]">
        <input
          type="search"
          aria-label="Search cards"
          placeholder="Search by card or bank"
          className={fieldClass}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <select aria-label="Bank" className={fieldClass} value={issuer} onChange={(e) => setIssuer(e.target.value)}>
          <option value="">All banks</option>
          {issuers.map((name) => <option key={name}>{name}</option>)}
        </select>
        <select aria-label="Annual fee" className={fieldClass} value={fee} onChange={(e) => setFee(e.target.value)}>
          <option value="">Any annual fee</option>
          <option value="none">No annual fee</option>
          <option value="under100">Under $100</option>
          <option value="over100">$100 or more</option>
        </select>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Rank by category">
        {CATEGORIES.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={category === name}
            onClick={() => setCategory(category === name ? null : name)}
            className={cn(
              'h-10 rounded-full border px-4 transition duration-200 hover:-translate-y-0.5',
              category === name
                ? 'border-transparent bg-foreground text-background'
                : 'bg-surface text-muted hover:border-muted hover:text-foreground'
            )}
          >
            {categoryLabel(name)}
          </button>
        ))}
      </div>

      <p aria-live="polite" className="mb-6 mt-5 text-muted">
        {results.length} {results.length === 1 ? 'card' : 'cards'}
        {category && `, best for ${categoryInText(category)} first`}
      </p>

      {results.length === 0 ? (
        <div className="rounded-3xl border border-dashed p-10 text-center">
          <p className="text-muted">No cards match those filters.</p>
          <Button variant="secondary" className="mt-5" onClick={clear}>Clear filters</Button>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
          <AnimatePresence mode="popLayout" initial={false}>
            {results.map(({ card, rate, percent }) => {
              const [top] = activeRewards(card);
              return (
                <motion.li
                  key={card.id}
                  layout="position"
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.92 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 32 }}
                >
                  <button type="button" onClick={() => onOpen(card)} className="block w-full rounded-2xl text-left">
                    <TiltCard>
                      <CardArt
                        name={card.name}
                        issuer={card.issuer}
                        imageUrl={card.image_url}
                        sizes="(min-width: 1024px) 270px, 45vw"
                      />
                    </TiltCard>
                    <span className="mt-3 block font-semibold">{shortName(card.name)}</span>
                    <span className="block text-sm text-muted">{formatFee(card.annual_fee)}</span>
                    <span className="mt-1 block text-sm">
                      {category ? (
                        <><strong>{formatPercent(percent)}</strong> back, {formatRate(rate)}</>
                      ) : top ? (
                        `Up to ${formatRate(top.multiplier)}`
                      ) : (
                        'No rewards'
                      )}
                      {owned.some((c) => c.id === card.id) && <span className="block text-highlight">In your cards</span>}
                    </span>
                  </button>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </>
  );
}
