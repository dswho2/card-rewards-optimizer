import { cardColor, percentBack, rateFor } from '@/lib/cards';
import type { Card, CardSettings } from '@/types';

/** At or below this, a category has no real bonus card. */
const WEAK_PERCENT = 1.5;
/** The scale runs to this percent, or further if a card pays more. */
const FULL_SCALE = 5;

export interface MapRow {
  category: string;
  /** Percent back by card id. */
  percents: Map<string, number>;
  /** The best cards, including ties. Empty when none pays a real bonus. */
  winners: string[];
}

export function buildRows(
  cards: Card[],
  categories: string[],
  settings: CardSettings,
  centsPerPoint: (cardId: string) => number
): MapRow[] {
  return categories.map((category) => {
    const options = cards.map((card) => {
      const rate = rateFor(card, category, settings);
      return { id: card.id, rate, percent: percentBack(rate, centsPerPoint(card.id)) };
    });
    const top = Math.max(...options.map((option) => option.percent));
    return {
      category,
      percents: new Map(options.map(({ id, percent }) => [id, percent])),
      winners: options
        .filter(({ rate, percent }) => percent === top && rate > 1 && percent > WEAK_PERCENT)
        .map(({ id }) => id),
    };
  });
}

export const scaleTop = (rows: MapRow[]) =>
  Math.max(FULL_SCALE, ...rows.flatMap((row) => [...row.percents.values()]));

/** What is being pointed at: a category's row or a card's column. */
export type Pointed = { category: string } | { cardId: string } | null;

/** A card and where its column is, counted in columns. Between two while it is dragged. */
export interface Column {
  card: Card;
  at: number;
  dragged: boolean;
}

/** What both views draw. */
export interface MapProps {
  columns: Column[];
  rows: MapRow[];
  layout: MapLayout;
  pointed: Pointed;
  /** The percent drawn at full size. */
  max: number;
}

/** A card's hue, bright enough to give off light. Silver and black cards stay neutral. */
export function glowColor(name: string, dark: boolean): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(cardColor(name).slice(i, i + 2), 16) / 255);
  const high = Math.max(r, g, b);
  const low = Math.min(r, g, b);
  const range = high - low;
  const hue = range === 0 ? 0
    : high === r ? ((g - b) / range + 6) % 6
    : high === g ? (b - r) / range + 2
    : (r - g) / range + 4;
  const saturation = range === 0 ? 0 : range / (1 - Math.abs(high + low - 1));
  const neutral = saturation < 0.18;
  const s = neutral ? saturation * 100 : Math.min(92, saturation * 100 + 22);
  const l = dark ? (neutral ? 78 : 63) : neutral ? 48 : 52;
  return `hsl(${Math.round(hue * 60)}, ${Math.round(s)}%, ${l}%)`;
}

export interface MapLayout {
  small: boolean;
  /** Too many cards to fit, so category names have to cover the ones sliding under them. */
  scrolls: boolean;
  width: number;
  height: number;
  /** Room for category names on the left. */
  left: number;
  columnWidth: number;
  artWidth: number;
}

export function layoutFor(available: number, cards: number, rows: number): MapLayout {
  const small = available < 600;
  const left = small ? 96 : 172;
  // Leaves the last column's numbers room beside it
  const right = small ? 4 : 22;
  const columnWidth = Math.max(small ? 34 : 50, (available - left - right) / Math.max(1, cards));
  return {
    small,
    width: left + columnWidth * cards + right,
    scrolls: left + columnWidth * cards + right > available + 1,
    // The same in both views, so switching never moves the page
    height: (small ? 56 : 88) + rows * (small ? 44 : 56),
    left,
    columnWidth,
    artWidth: Math.min(88, columnWidth * 0.76),
  };
}
