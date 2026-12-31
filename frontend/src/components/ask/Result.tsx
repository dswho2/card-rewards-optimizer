'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarClock, Plane } from 'lucide-react';
import type { DetectionMethod } from '@/app/api/user';
import AnimatedNumber from '@/components/AnimatedNumber';
import CardArt from '@/components/CardArt';
import Glow from '@/components/Glow';
import CardPointsControl from '@/components/points/CardPointsControl';
import TiltCard from '@/components/TiltCard';
import { Button } from '@/components/ui/button';
import { useSearch } from '@/contexts/SearchContext';
import {
  PURCHASE_CATEGORIES, cardColor, cardHref, categoryLabel, formatCents, formatFee, formatMoney, formatPercent,
  formatDay, formatRate, rewardNotes, shortName,
} from '@/lib/cards';
import { cn } from '@/lib/utils';
import { usePreferences } from '@/store/usePreferences';
import type { CardRecommendation, RecommendationResponse } from '@/types';

const DETECT_AGAIN: { value: DetectionMethod; label: string }[] = [
  { value: 'keyword', label: 'By keywords' },
  { value: 'semantic', label: 'By meaning' },
  { value: 'openai', label: 'With AI' },
];

function CategoryPicker({ category }: { category: string }) {
  const { query, search } = useSearch();

  const change = (value: string) => {
    if (!query) return;
    const { description, amount } = query;
    const method = DETECT_AGAIN.find((option) => option.value === value);
    search(method
      ? { description, amount, detectionMethod: method.value }
      : { description, amount, category: value });
  };

  return (
    <label className="flex items-center gap-3 text-muted">
      Counted as
      <select
        value={category}
        onChange={(event) => change(event.target.value)}
        className="h-11 rounded-xl border bg-surface px-3 font-medium text-foreground transition-colors hover:border-muted"
      >
        {PURCHASE_CATEGORIES.map((option) => (
          <option key={option} value={option}>
            {categoryLabel(option)}
          </option>
        ))}
        <optgroup label="Detect it again">
          {DETECT_AGAIN.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </optgroup>
      </select>
    </label>
  );
}

const earning = ({ effectiveRate, points }: CardRecommendation) =>
  points.program
    ? `${formatRate(effectiveRate)} points, worth ${formatCents(points.centsPerPoint)} each`
    : `${formatPercent(effectiveRate)} cash back`;

export default function Result({ result }: { result: RecommendationResponse }) {
  const { recommendations: cards, category, metadata } = result;
  const { amount } = metadata;
  const toggleActivated = usePreferences((s) => s.toggleActivated);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const answerRef = useRef<HTMLElement>(null);

  const show = (cardId: string) => {
    setSelectedId(cardId);
    answerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const best = cards[0];
  const runnerUp = cards[1];
  const selected = cards.find((card) => card.cardId === selectedId) ?? best;
  const isBest = selected === best;

  const valueOf = (card: Pick<CardRecommendation, 'rewardValue' | 'percentBack'>) =>
    amount > 0 ? Number(card.rewardValue) : card.percentBack;
  const formatValue = amount > 0 ? formatMoney : formatPercent;

  const viaPortal = cards
    .filter((card) => card.portal && valueOf(card.portal) > valueOf(best))
    .sort((a, b) => valueOf(b.portal!) - valueOf(a.portal!))[0];

  const ifActivated = cards
    .filter((card) => card.rotating && valueOf(card.rotating) > valueOf(best))
    .sort((a, b) => valueOf(b.rotating!) - valueOf(a.rotating!))[0];

  const difference = () => {
    if (!isBest) {
      const gap = valueOf(best) - valueOf(selected);
      return gap > 0
        ? `${formatValue(gap)} less than ${shortName(best.cardName)}`
        : `The same as ${shortName(best.cardName)}`;
    }
    if (!runnerUp) return null;
    const gap = valueOf(best) - valueOf(runnerUp);
    return gap > 0
      ? `${formatValue(gap)} more than ${shortName(runnerUp.cardName)}`
      : `Tied with ${shortName(runnerUp.cardName)}`;
  };

  return (
    <div>
      <Glow color={cardColor(selected.cardName)} />

      <section ref={answerRef} aria-live="polite" className="grid scroll-mt-24 items-center gap-6 md:grid-cols-2 md:gap-14">
        <TiltCard className="mx-auto w-3/5 max-w-md md:w-full">
          <AnimatePresence mode="popLayout" initial>
            <motion.div
              key={selected.cardId}
              initial={{ opacity: 0, rotateY: -70, y: 40, scale: 0.85 }}
              animate={{ opacity: 1, rotateY: 0, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -40, scale: 0.9, transition: { duration: 0.18 } }}
              transition={{ type: 'spring', stiffness: 170, damping: 20 }}
            >
              <CardArt
                name={selected.cardName}
                issuer={selected.issuer}
                imageUrl={selected.imageUrl}
                sizes="448px"
                priority
                className="shadow-[0_40px_80px_-24px_rgb(0_0_0/0.75)]"
              />
            </motion.div>
          </AnimatePresence>
        </TiltCard>

        <div>
          <p
            className={cn(
              'inline-block rounded-full px-3 py-1 font-semibold',
              isBest ? 'bg-accent text-on-accent' : 'bg-raised text-muted'
            )}
          >
            {isBest ? 'Use this card' : 'Comparing'}
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            {shortName(selected.cardName)}
          </h2>
          <p className="mt-3 flex items-baseline gap-3">
            <span className="text-6xl font-semibold tracking-tighter sm:text-7xl">
              <AnimatedNumber value={valueOf(selected)} format={formatValue} />
            </span>
            <span className="text-xl text-muted">back</span>
          </p>
          <p className="mt-3 text-lg">{difference()}</p>

          <div className="mt-6 flex flex-col items-start gap-3 border-t pt-5 text-muted">
            <p>{earning(selected)}</p>
            {selected.points.program && (
              // Stay on this card even if the change makes another one better
              <CardPointsControl
                cardId={selected.cardId}
                label="Using points for"
                onChange={() => setSelectedId(selected.cardId)}
              />
            )}
            {selected.category !== 'All' && selected.reasoning && <p>{rewardNotes(selected.reasoning)}</p>}
            <Link href={cardHref(selected.cardId)} className="underline underline-offset-4 hover:text-foreground">
              Card details
            </Link>
          </div>
        </div>
      </section>

      {ifActivated?.rotating && (
        <div className="mt-10 flex flex-wrap items-center gap-4 rounded-3xl border bg-surface p-5">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-raised">
            <CalendarClock className="size-5" />
          </span>
          <span className="min-w-0 flex-1 basis-56">
            <span className="block font-medium">
              {formatValue(valueOf(ifActivated.rotating))} with {shortName(ifActivated.cardName)}, once activated
            </span>
            <span className="block text-muted">
              It earns {formatRate(ifActivated.rotating.effectiveRate)} here this quarter
              {ifActivated.rotating.activateBy && ` if you activate by ${formatDay(ifActivated.rotating.activateBy)}`}
            </span>
          </span>
          <Button
            variant="secondary"
            onClick={() => {
              setSelectedId(null);
              toggleActivated(ifActivated.rotating!.quarter);
            }}
          >
            I&apos;ve activated it
          </Button>
        </div>
      )}

      {viaPortal?.portal && (
        <button
          type="button"
          onClick={() => show(viaPortal.cardId)}
          className="group mt-10 flex w-full items-center gap-4 rounded-3xl border bg-surface p-5 text-left transition hover:border-muted"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-raised transition group-hover:-rotate-12">
            <Plane className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-medium">
              {formatValue(valueOf(viaPortal.portal))} if you book through {viaPortal.portal.name}
            </span>
            <span className="block text-muted">
              {shortName(viaPortal.cardName)} earns {formatRate(viaPortal.portal.effectiveRate)} there,
              and {formatRate(viaPortal.effectiveRate)} booked directly
            </span>
          </span>
        </button>
      )}

      <section className="mt-12">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-xl font-semibold">Your cards, ranked</h3>
          <CategoryPicker category={category} />
        </div>
        <ul className="flex flex-col gap-2">
          {cards.map((card, index) => {
            const isSelected = card === selected;
            return (
              <motion.li
                key={card.cardId}
                layout
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 300, damping: 30, delay: Math.min(index, 6) * 0.04 }}
              >
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => show(card.cardId)}
                  className={cn(
                    'group grid w-full grid-cols-[4rem_1fr_auto] items-center gap-4 rounded-2xl border p-3 text-left transition-colors sm:grid-cols-[5rem_1fr_minmax(0,14rem)_6rem] sm:gap-5',
                    isSelected ? 'border-highlight bg-surface' : 'border-transparent hover:bg-surface'
                  )}
                >
                  <CardArt
                    name={card.cardName}
                    imageUrl={card.imageUrl}
                    sizes="80px"
                    small
                    className="transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105"
                  />
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-x-2">
                      <span className="font-medium">{shortName(card.cardName)}</span>
                      {index === 0 && (
                        <span className="rounded-full bg-accent px-2 text-sm font-semibold text-on-accent">Best</span>
                      )}
                    </span>
                    <span className="block text-sm text-muted">{earning(card)}</span>
                    {card.portal && (
                      <span className="block text-sm text-muted">
                        {formatValue(valueOf(card.portal))} through {card.portal.name}
                      </span>
                    )}
                    {card.rotating && (
                      <span className="block text-sm text-muted">
                        {formatValue(valueOf(card.rotating))} once this quarter is activated
                      </span>
                    )}
                  </span>
                  <span aria-hidden className="hidden h-2 overflow-hidden rounded-full bg-raised sm:block">
                    <motion.span
                      className="block h-full origin-left rounded-full"
                      style={{ backgroundColor: index === 0 ? 'var(--highlight)' : 'var(--muted)' }}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: valueOf(card) / (valueOf(best) || 1) }}
                      transition={{ type: 'spring', stiffness: 120, damping: 22, delay: 0.15 + index * 0.05 }}
                    />
                  </span>
                  <span className="text-right text-lg font-semibold">{formatValue(valueOf(card))}</span>
                </button>
              </motion.li>
            );
          })}
        </ul>
        <p className="mt-5 px-3 text-sm text-muted">
          Dollar values depend on what your points are worth.{' '}
          <Link href="/points" className="underline underline-offset-4 hover:text-foreground">Change points values</Link>
        </p>
        {isBest && best.annualFee > 0 && (
          <p className="mt-1 px-3 text-sm text-muted">
            {shortName(best.cardName)} costs {formatFee(best.annualFee)}, which isn&apos;t counted here.
          </p>
        )}
      </section>
    </div>
  );
}
