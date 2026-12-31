'use client';

import { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { getPortfolioGaps, type PortfolioGap } from '@/app/api/user';
import CardArt from '@/components/CardArt';
import CategoryIcon from '@/components/CategoryIcon';
import LoadError from '@/components/LoadError';
import { usePoints } from '@/contexts/PointsContext';
import { useCardSettings } from '@/hooks/useCardSettings';
import { categoryLabel, formatFee, formatPercent, shortName } from '@/lib/cards';
import { getErrorMessage } from '@/lib/errors';
import type { Card } from '@/types';

interface UpgradesProps {
  catalog: Card[];
  onOpen: (card: Card) => void;
}

/** Categories where a card the user doesn't have would earn noticeably more. */
export default function Upgrades({ catalog, onOpen }: UpgradesProps) {
  const { settings, walletKey } = usePoints();
  const cardSettings = useCardSettings();
  const [gaps, setGaps] = useState<PortfolioGap[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    let stale = false;
    setError(null);
    getPortfolioGaps(settings, cardSettings)
      .then((next) => !stale && setGaps(next))
      .catch((err) => !stale && setError(getErrorMessage(err)));
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a changed wallet changes the answer
  }, [settings, cardSettings, walletKey]);

  useEffect(load, [load]);

  if (error) return <LoadError message={error} onRetry={load} />;
  if (!gaps) return <div aria-busy="true" className="h-72 animate-pulse rounded-3xl bg-surface" />;
  if (gaps.length === 0) {
    return (
      <p className="rounded-3xl border bg-surface p-8 text-center text-muted">
        Your cards are already close to the best in every category we check.
      </p>
    );
  }

  const highest = Math.max(...gaps.map((gap) => gap.marketBestRate));

  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {gaps.map((gap, index) => (
        <motion.li
          key={gap.category}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.05, type: 'spring', stiffness: 240, damping: 28 }}
          className="rounded-3xl border bg-surface p-5"
        >
          <h3 className="flex items-center gap-3 text-lg font-semibold">
            <CategoryIcon category={gap.category} className="size-5 text-muted" />
            {categoryLabel(gap.category)}
          </h3>

          <dl className="mt-4 grid grid-cols-[4.5rem_1fr_3.5rem] items-center gap-x-3 gap-y-2 text-sm">
            {[
              { label: 'You now', value: gap.userCurrentRate, color: 'var(--muted)' },
              { label: 'Could be', value: gap.marketBestRate, color: 'var(--highlight)' },
            ].map((row) => (
              <div key={row.label} className="contents">
                <dt className="text-muted">{row.label}</dt>
                <dd aria-hidden className="h-2 rounded-full bg-raised">
                  <motion.div
                    className="h-full origin-left rounded-full"
                    style={{ backgroundColor: row.color }}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: row.value / highest }}
                    transition={{ delay: 0.2 + index * 0.05, type: 'spring', stiffness: 110, damping: 20 }}
                  />
                </dd>
                <dd className="text-right font-semibold">{formatPercent(row.value)}</dd>
              </div>
            ))}
          </dl>

          <ul className="-mx-2 mt-4 border-t pt-2">
            {gap.recommendations.map((suggestion) => {
              const card = catalog.find((c) => c.id === suggestion.cardId);
              return card ? (
                <li key={card.id}>
                  <button
                    type="button"
                    onClick={() => onOpen(card)}
                    className="group flex w-full items-center gap-4 rounded-2xl p-2 text-left transition-colors hover:bg-raised"
                  >
                    <CardArt
                      name={card.name}
                      imageUrl={card.image_url}
                      small
                      sizes="80px"
                      className="w-16 shrink-0 transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{shortName(card.name)}</span>
                      <span className="block text-sm text-muted">{formatFee(card.annual_fee)}</span>
                    </span>
                    <span className="font-semibold">{formatPercent(suggestion.newRate)}</span>
                  </button>
                </li>
              ) : null;
            })}
          </ul>
        </motion.li>
      ))}
    </ul>
  );
}
