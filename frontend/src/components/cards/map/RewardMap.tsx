'use client';

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowDownWideNarrow } from 'lucide-react';
import CardArt from '@/components/CardArt';
import CategoryIcon from '@/components/CategoryIcon';
import { usePoints } from '@/contexts/PointsContext';
import { useCardSettings } from '@/hooks/useCardSettings';
import { cardHref, categoryInText, categoryLabel, formatPercent, listInText, shortName, type CategoryPick } from '@/lib/cards';
import { cn } from '@/lib/utils';
import { usePreferences } from '@/store/usePreferences';
import type { Card } from '@/types';
import type { Handles } from './handles';
import Lights, { lightsRowAt } from './Lights';
import { buildRows, layoutFor, scaleTop, type Column, type MapRow, type Pointed } from './layout';
import { stageFor, stageRowAt } from './stage';
import { useColumnDrag } from './useColumnDrag';

// Loaded only when chosen, since it brings a 3D engine with it
const Skyline = dynamic(() => import('./Skyline'), { ssr: false });

const VIEWS = [
  { id: 'lights', label: 'Lights' },
  { id: 'skyline', label: '3D' },
] as const;

interface RewardMapProps {
  cards: Card[];
  picks: CategoryPick[];
  onReorder: (cards: Card[]) => void;
}

/** Every card against every category, flat or in 3D. */
export default function RewardMap({ cards, picks, onReorder }: RewardMapProps) {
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
  const order = useMemo(() => {
    const ids = cards.map((card) => card.id);
    return sortRow ? ids.sort((a, b) => (sortRow.percents.get(b) ?? 0) - (sortRow.percents.get(a) ?? 0)) : ids;
  }, [cards, sortRow]);

  const layout = layoutFor(available, cards.length, rows.length);
  const flat = view === 'lights';
  const stage = useMemo(
    () => stageFor(available, layout.height, cards.length, rows.length),
    [available, layout.height, cards.length, rows.length]
  );
  const { drag, onPointerDown, onKeyDown, wasDrag } = useColumnDrag({
    order,
    step: flat ? layout.columnWidth : stage.step,
    scroller: frameRef,
    onReorder: (ids) => {
      setSortedBy(null);
      onReorder(ids.flatMap((id) => cards.find((card) => card.id === id) ?? []));
    },
  });
  // Always in the same order, so moving a column never remounts it
  const columns: Column[] = cards.map((card) => ({
    card,
    at: drag?.id === card.id ? drag.at : (drag?.order ?? order).indexOf(card.id),
    dragged: drag?.id === card.id,
  })).sort((a, b) => a.card.id.localeCompare(b.card.id));

  const pointed: Pointed = drag ? { cardId: drag.id } : hovered ?? (sortRow ? { category: sortRow.category } : null);
  const activeRow = rows.find((row) => pointed && 'category' in pointed && row.category === pointed.category);
  const activeCard = pointed && 'cardId' in pointed ? pointed.cardId : null;

  const point = (category: string | undefined, tapped: boolean) => {
    const again = tapped && hovered && 'category' in hovered && hovered.category === category;
    setHovered(category && !again ? { category } : null);
  };

  const max = scaleTop(rows);
  const pointAt = (event: React.PointerEvent | React.MouseEvent, tapped = false) => {
    if (drag) return;
    const target = (event.target as Element).closest<HTMLElement>('[data-card], [data-category]');
    if (target?.dataset.card) return setHovered({ cardId: target.dataset.card });
    if (target?.dataset.category) return point(target.dataset.category, tapped);
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    const row = flat ? lightsRowAt(y, { rows, layout }) : stageRowAt(x, y, pointed, { columns, rows, max, stage });
    point(rows[row]?.category, tapped);
  };

  const handles: Handles = {
    cardHandle: (card, place) => {
      const faded = activeCard ? activeCard !== card.id : activeRow && !activeRow.winners.includes(card.id);
      const dragged = drag?.id === card.id;
      return (
        <Link
          href={cardHref(card.id)}
          data-card={card.id}
          draggable={false}
          aria-label={`${shortName(card.name)} details. Left and right arrow keys move it.`}
          onPointerDown={(event) => onPointerDown(event, card.id)}
          onKeyDown={(event) => onKeyDown(event, card.id)}
          onClick={(event) => wasDrag() && event.preventDefault()}
          onContextMenu={(event) => drag && event.preventDefault()}
          onFocus={(event) => event.currentTarget.matches(':focus-visible') && setHovered({ cardId: card.id })}
          onBlur={() => setHovered(null)}
          className={cn(
            'absolute block touch-manipulation select-none rounded-md transition-transform duration-200 [-webkit-touch-callout:none]',
            dragged ? 'scale-115 cursor-grabbing' : activeCard === card.id && 'scale-108'
          )}
          style={place}
        >
          {/* Toned down rather than see-through, so nothing behind it shows */}
          <CardArt
            name={card.name}
            issuer={card.issuer}
            imageUrl={card.image_url}
            sizes="120px"
            className={cn(
              'shadow-lg transition duration-200',
              dragged && 'shadow-2xl',
              faded && 'brightness-150 contrast-[0.35] saturate-50 dark:brightness-[0.45] dark:contrast-100'
            )}
          />
        </Link>
      );
    },
    categoryButton: (row, place) => {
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
            'absolute flex h-9 -translate-y-1/2 items-center gap-2.5 rounded-xl pl-1 text-left text-[13px] font-medium leading-tight transition-colors duration-200 sm:pl-3 sm:text-base',
            !flat && 'max-sm:text-xs',
            pointed && !active && 'text-muted'
          )}
          style={place}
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
    },
  };
  const map = { columns, rows, layout, pointed, max, ...handles };

  return (
    <div className="rounded-3xl border bg-surface p-3 sm:p-6">
      <div className="mb-5 flex items-center justify-between gap-3">
        <p className="px-1 text-sm text-muted">
          {flat ? 'Bigger and brighter pays more.' : 'Taller pays more.'}
          {cards.length > 1 && ' Drag a card to move it.'}
        </p>
        <div role="group" aria-label="View" className="flex shrink-0 rounded-2xl bg-raised p-1">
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

      <div ref={frameRef} className="overflow-x-auto overflow-y-hidden" style={{ minHeight: flat ? layout.height : stage.height }}>
        {available > 0 && (
          <div
            className={cn('relative', drag && 'cursor-grabbing')}
            style={{ width: flat ? layout.width : stage.width, height: flat ? layout.height : stage.height }}
            onPointerMove={(event) => event.pointerType === 'mouse' && pointAt(event)}
            onPointerLeave={(event) => event.pointerType === 'mouse' && setHovered(null)}
            onClick={(event) => {
              // Tapping the same place again stops pointing. Keyboard clicks have no position.
              if (event.detail > 0) pointAt(event, (event.nativeEvent as PointerEvent).pointerType !== 'mouse');
            }}
          >
            {flat ? <Lights {...map} /> : <Skyline {...map} stage={stage} />}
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

const summary = (row: MapRow, cards: Card[]) =>
  row.winners.length > 0
    ? `use ${listInText(row.winners.map((id) => nameOf(cards, id)), 'disjunction')} for ${formatPercent(row.percents.get(row.winners[0]) ?? 0)} back.`
    : 'none of your cards pays a real bonus.';

interface ReadoutProps extends Omit<RewardMapProps, 'onReorder'> {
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
    const wins = rows.filter((other) => other.winners.includes(cardId));
    const named = (group: MapRow[]) => listInText(group.map((other) => categoryInText(other.category)));
    const alone = wins.filter((other) => other.winners.length === 1);
    const tied = wins.filter((other) => other.winners.length > 1);
    const standing = [
      alone.length > 0 && `your best card for ${named(alone)}`,
      tied.length > 0 && `tied for best on ${named(tied)}`,
    ].filter(Boolean).join(', and ');
    return (
      <p className="text-muted">
        <span className="font-semibold text-foreground">{nameOf(cards, cardId)}:</span>{' '}
        {standing || 'never your best card in these categories'}.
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
