'use client';

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowDownWideNarrow } from 'lucide-react';
import CardArt from '@/components/CardArt';
import CategoryIcon from '@/components/CategoryIcon';
import { usePoints } from '@/contexts/PointsContext';
import { useCardSettings } from '@/hooks/useCardSettings';
import { cardHref, categoryInText, categoryLabel, formatPercent, shortName, type CategoryPick } from '@/lib/cards';
import { cn } from '@/lib/utils';
import { usePreferences } from '@/store/usePreferences';
import type { Card } from '@/types';
import Lights from './Lights';
import Skyline, { skylineRowAt } from './Skyline';
import { buildRows, floorFor, layoutFor, type MapRow, type Pointed } from './layout';

const VIEWS = [
  { id: 'lights', label: 'Lights' },
  { id: 'skyline', label: '3D' },
] as const;

/** Lights stop growing at this percent unless a card pays more. */
const FULL_SIZE = 5;

interface RewardMapProps {
  cards: Card[];
  picks: CategoryPick[];
}

/** Every card against every category, flat or in 3D. */
export default function RewardMap({ cards, picks }: RewardMapProps) {
  const settings = useCardSettings();
  const { centsPerPoint } = usePoints();
  const view = usePreferences((s) => s.rewardView);
  const setView = usePreferences((s) => s.setRewardView);
  const frameRef = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(0);
  const [hovered, setHovered] = useState<Pointed>(null);
  /** Clicked category. Stays chosen, with cards sorted by it, until clicked again. */
  const [sortedBy, setSortedBy] = useState<string | null>(null);

  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const measure = () => setAvailable(frame.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  const rows = useMemo(
    () => buildRows(cards, picks.map((pick) => pick.category), settings, centsPerPoint),
    [cards, picks, settings, centsPerPoint]
  );
  const sortRow = rows.find((row) => row.category === sortedBy);
  const ordered = useMemo(
    () => (sortRow
      ? [...cards].sort((a, b) => (sortRow.percents.get(b.id) ?? 0) - (sortRow.percents.get(a.id) ?? 0))
      : cards),
    [cards, sortRow]
  );
  const max = Math.max(FULL_SIZE, ...rows.flatMap((row) => [...row.percents.values()]));

  const layout = layoutFor(available, cards.length, rows.length);
  const floor = floorFor(layout, rows.length);
  const flat = view === 'lights';
  const pointed: Pointed = hovered ?? (sortRow ? { category: sortRow.category } : null);
  const activeRow = rows.find((row) => pointed && 'category' in pointed && row.category === pointed.category);
  const activeCard = pointed && 'cardId' in pointed ? pointed.cardId : null;
  const map = { cards: ordered, rows, layout, max };

  const point = (category: string | undefined, tapped: boolean) => {
    const again = tapped && hovered && 'category' in hovered && hovered.category === category;
    setHovered(category && !again ? { category } : null);
  };

  const pointAt = (event: React.PointerEvent | React.MouseEvent, tapped = false) => {
    const target = (event.target as Element).closest<HTMLElement>('[data-card], [data-category]');
    if (target?.dataset.card) return setHovered({ cardId: target.dataset.card });
    if (target?.dataset.category) return point(target.dataset.category, tapped);
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    const chosen = activeRow ? rows.indexOf(activeRow) : -1;
    const row = flat ? Math.floor((y - layout.top) / layout.rowHeight) : skylineRowAt(x, y, chosen, map);
    point(rows[row]?.category, tapped);
  };

  return (
    <div className="rounded-3xl border bg-surface p-3 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="px-1 text-sm text-muted">
          {flat ? 'Bigger, brighter lights pay more.' : 'Taller towers pay more. Choose a category to compare every card.'}
        </p>
        <div role="group" aria-label="View" className="flex rounded-2xl bg-raised p-1">
          {VIEWS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => setView(id)}
              className={cn(
                'h-10 min-w-16 rounded-xl px-4 text-sm font-medium transition-colors',
                view === id ? 'bg-foreground text-background' : 'text-muted hover:text-foreground'
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div ref={frameRef} className="overflow-x-auto overflow-y-hidden" style={{ minHeight: layout.height }}>
        {available > 0 && (
          <div
            className="relative"
            style={{ width: layout.width, height: layout.height }}
            onPointerMove={(event) => event.pointerType === 'mouse' && pointAt(event)}
            onPointerLeave={(event) => event.pointerType === 'mouse' && setHovered(null)}
            onClick={(event) => {
              // Tapping the same place again stops pointing. Keyboard clicks have no position.
              if (event.detail > 0) pointAt(event, (event.nativeEvent as PointerEvent).pointerType !== 'mouse');
            }}
          >
            {flat ? <Lights {...map} pointed={pointed} /> : <Skyline {...map} pointed={pointed} />}

            {ordered.map((card, column) => {
              const x = flat ? layout.left + (column + 0.5) * layout.columnWidth : floor.x(column, 0);
              const faded = activeCard ? activeCard !== card.id : activeRow && !activeRow.winners.includes(card.id);
              return (
                <Link
                  key={card.id}
                  href={cardHref(card.id)}
                  data-card={card.id}
                  aria-label={`${shortName(card.name)} details`}
                  title={shortName(card.name)}
                  onFocus={(event) => event.currentTarget.matches(':focus-visible') && setHovered({ cardId: card.id })}
                  onBlur={() => setHovered(null)}
                  className="absolute left-0 top-1 rounded-md transition-transform duration-500 ease-out"
                  style={{ width: layout.artWidth, transform: `translateX(${x - layout.artWidth / 2}px)` }}
                >
                  {/* Toned down rather than see-through, so nothing behind it shows */}
                  <CardArt
                    name={card.name}
                    issuer={card.issuer}
                    imageUrl={card.image_url}
                    sizes="96px"
                    className={cn('shadow-lg transition duration-200', faded && 'brightness-150 contrast-[0.35] saturate-50 dark:brightness-[0.45] dark:contrast-100')}
                  />
                </Link>
              );
            })}

            {/* Category names stay in view when there are too many cards to fit */}
            <div
              className={cn('sticky left-0', layout.width > available && 'bg-surface')}
              style={{ width: layout.left, height: layout.height }}
            >
              {rows.map((row, index) => {
                const y = flat ? layout.top + (index + 0.5) * layout.rowHeight : floor.y(index + 0.5);
                const active = row === activeRow;
                return (
                  <button
                    key={row.category}
                    type="button"
                    data-category={row.category}
                    aria-pressed={sortedBy === row.category}
                    aria-label={`${categoryLabel(row.category)}: ${summary(row, cards)} Sort cards by this category`}
                    onClick={() => setSortedBy(sortedBy === row.category ? null : row.category)}
                    onFocus={(event) => event.currentTarget.matches(':focus-visible') && setHovered({ category: row.category })}
                    onBlur={() => setHovered(null)}
                    className={cn(
                      'absolute left-0 top-0 flex items-center gap-2.5 rounded-xl pl-1 text-left text-[13px] font-medium leading-tight transition duration-500 ease-out sm:pl-3 sm:text-base',
                      pointed && !active && 'text-muted'
                    )}
                    style={{ width: layout.left - 4, height: 34, transform: `translateY(${y - 17}px)` }}
                  >
                    {!layout.small && (
                      <CategoryIcon
                        category={row.category}
                        className={cn('size-4 shrink-0', active ? 'text-highlight' : 'text-muted')}
                      />
                    )}
                    {categoryLabel(row.category)}
                    {sortedBy === row.category && <ArrowDownWideNarrow aria-hidden className="size-4 shrink-0 text-highlight" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 min-h-18 px-1 text-center sm:min-h-12" aria-live="polite">
        <Readout rows={rows} cards={cards} picks={picks} row={activeRow} cardId={activeCard} />
      </div>
    </div>
  );
}

const nameOf = (cards: Card[], id: string) => {
  const card = cards.find((other) => other.id === id);
  return card ? shortName(card.name) : '';
};

const list = (names: string[], word: string) => new Intl.ListFormat('en-US', {
  type: word === 'or' ? 'disjunction' : 'conjunction',
}).format(names);

const summary = (row: MapRow, cards: Card[]) =>
  row.winners.length > 0
    ? `use ${list(row.winners.map((id) => nameOf(cards, id)), 'or')} for ${formatPercent(row.percents.get(row.winners[0]) ?? 0)} back.`
    : 'none of your cards pays a real bonus.';

interface ReadoutProps extends RewardMapProps {
  rows: MapRow[];
  row: MapRow | undefined;
  cardId: string | null;
}

/** One line on whatever is being pointed at, or on what the wallet is missing. */
function Readout({ rows, cards, picks, row, cardId }: ReadoutProps) {
  if (row) {
    const portal = picks.find((pick) => pick.category === row.category)?.portal;
    return (
      <p className="text-muted">
        <span className="font-semibold text-foreground">{categoryLabel(row.category)}:</span> {summary(row, cards)}
        {portal && (
          <> {formatPercent(portal.percent)} with {shortName(portal.card.name)} if booked through its travel portal.</>
        )}
      </p>
    );
  }
  if (cardId) {
    const best = rows.filter((other) => other.winners.includes(cardId)).map((other) => categoryInText(other.category));
    return (
      <p className="text-muted">
        <span className="font-semibold text-foreground">{nameOf(cards, cardId)}:</span>{' '}
        {best.length > 0 ? `your best card for ${list(best, 'and')}.` : 'never your best card in these categories.'}
      </p>
    );
  }
  const gaps = rows.filter((other) => other.winners.length === 0);
  if (gaps.length === 0) return <p className="text-muted">You have a bonus card for every category here.</p>;
  return (
    <p className="text-muted">
      No bonus card yet. Find one for{' '}
      {gaps.map((gap, index) => (
        <span key={gap.category}>
          {index > 0 && (index === gaps.length - 1 ? ' or ' : ', ')}
          <Link
            href={`/discover?category=${gap.category}#browse`}
            className="text-foreground underline underline-offset-4"
          >
            {categoryInText(gap.category)}
          </Link>
        </span>
      ))}
      .
    </p>
  );
}
