import { percentBack, rateFor } from '@/lib/cards';
import type { Card, CardSettings } from '@/types';

/** At or below this, a category has no real bonus card. */
const WEAK_PERCENT = 1.5;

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

/** What is being pointed at: a category's row or a card's column. */
export type Pointed = { category: string } | { cardId: string } | null;

/** The card's own colour, kept light enough to glow and to read dark text on. */
export const lightColor = (color: string) => `oklch(from ${color} clamp(0.7, l, 0.82) c h)`;

/** Text on a light in a card's colour, in both themes. */
export const ON_LIGHT = '#0b0c0f';

export interface MapLayout {
  small: boolean;
  width: number;
  height: number;
  /** Room for category names on the left. */
  left: number;
  /** Room for the cards along the top. */
  top: number;
  columnWidth: number;
  rowHeight: number;
  /** The tallest a tower gets. */
  towerHeight: number;
  artWidth: number;
}

export function layoutFor(available: number, cards: number, rows: number): MapLayout {
  const small = available < 600;
  const left = small ? 100 : 168;
  const top = small ? 36 : 80;
  const towerHeight = small ? 60 : 96;
  const columnWidth = Math.max(small ? 34 : 46, (available - left) / cards);
  // The same height in both views, so switching never moves the page
  const depth = Math.max(rows * (small ? 42 : 48), towerHeight + rows * 34);
  return {
    small,
    width: left + columnWidth * cards,
    height: top + depth,
    left,
    top,
    columnWidth,
    rowHeight: depth / rows,
    towerHeight,
    artWidth: Math.min(84, columnWidth * 0.72),
  };
}

/** How much of a full light a card gets, from 1% back up. */
export const strengthOf = (percent: number, max: number) =>
  Math.min(1, Math.max(0, (percent - 1) / (max - 1)));

/** How large the back row is drawn next to the front one. */
const BACK = 0.8;

/**
 * The floor the towers stand on, seen straight on from above. Rows stay level and towers stay
 * upright, so everything lines up with its name and its card.
 */
export function floorFor({ left, top, height, columnWidth, towerHeight, width }: MapLayout, rows: number) {
  const backY = top + towerHeight * BACK + 12;
  const frontY = height - 4;
  const middle = left + (width - left) / 2;
  const scaleAt = (row: number) => 1 / (1 / BACK + (row / rows) * (1 - 1 / BACK));
  const reach = (frontY - backY) / (1 - BACK);

  return {
    scaleAt,
    /** Screen position of a point on the floor. `row` counts back to front. */
    y: (row: number) => backY + reach * (scaleAt(row) - BACK),
    x: (column: number, row: number) => middle + ((column + 0.5) * columnWidth + left - middle) * scaleAt(row),
    middle,
  };
}
