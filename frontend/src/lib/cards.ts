import type { Card, Reward } from '@/types';

/** The categories people plan their cards around, in the order they are shown. */
export const CATEGORIES = [
  'Dining',
  'Grocery',
  'Travel',
  'Gas',
  'Online',
  'Entertainment',
  'Transit',
  'Utilities',
] as const;

/** Every category a purchase can be moved to by hand. */
export const PURCHASE_CATEGORIES = [...CATEGORIES, 'Healthcare', 'Insurance', 'Other'] as const;

const CATEGORY_LABELS: Record<string, string> = {
  Grocery: 'Groceries',
  Online: 'Online shopping',
  All: 'Everything else',
  Other: 'Everything else',
};

export const categoryLabel = (category: string) => CATEGORY_LABELS[category] ?? category;

/** Main colour of each card: lights the page, and fills the card when there is no photo. */
const CARD_COLORS: [RegExp, string][] = [
  [/sapphire reserve/i, '#2c4a7c'],
  [/sapphire preferred/i, '#1f5fa8'],
  [/freedom flex/i, '#1c9ad6'],
  [/freedom/i, '#2b3fae'],
  [/slate/i, '#3c6f8f'],
  [/united club/i, '#55585f'],
  [/united/i, '#4d6f93'],
  [/southwest/i, '#2f4fc4'],
  [/hyatt/i, '#38577a'],
  [/marriott/i, '#8f3d3d'],
  [/disney/i, '#4a4fb5'],
  [/instacart/i, '#2f8a4a'],
  [/doordash/i, '#c43a2a'],
  [/prime/i, '#1d6fa5'],
  [/delta.*gold|american express gold/i, '#c9a24a'],
  [/platinum card|delta.*platinum/i, '#9aa3ad'],
  [/green card/i, '#5fa377'],
  [/blue/i, '#2766c0'],
  [/customized/i, '#c4263a'],
  [/travel rewards/i, '#2b55b8'],
  [/premium rewards/i, '#5c5f66'],
  [/bank of ?america/i, '#8d93a6'],
  [/spark 1% /i, '#b98a4e'],
  [/spark/i, '#11784a'],
  [/savor/i, '#c2502f'],
  [/quicksilver/i, '#7d8896'],
  [/venture x/i, '#17618c'],
  [/capital one/i, '#24468f'],
];

export const cardColor = (name: string) =>
  CARD_COLORS.find(([pattern]) => pattern.test(name))?.[1] ?? '#4d5668';

/** What people call the card: "Capital One Savor Rewards" is "Savor". */
export function shortName(name: string): string {
  const short = name
    .replace(/^The Platinum Card$/, 'Amex Platinum')
    .replace(/^The (New )?/, '')
    .replace(/^American Express /, 'Amex ')
    .replace(/^(Chase|Capital One) /, '')
    .replace(/ (American Express|Credit)? ?Card$/, '')
    .replace(/ Rewards$/, '');
  return short === 'Platinum Mastercard' ? 'Capital One Platinum' : short;
}

export const formatRate = (rate: number | string) => `${Number(Number(rate).toFixed(2))}x`;

export const formatPercent = (value: number) => `${Number(value.toFixed(2))}%`;

export const formatCents = (value: number) => `${Number(value.toFixed(2))}¢`;

export const formatMoney = (value: number) =>
  value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

export const formatFee = (fee: number) =>
  fee > 0 ? `$${fee.toLocaleString('en-US')} a year` : 'No annual fee';

// These rules match backend/services/rewardRules.js, so pages agree with recommendations.

const today = () => new Date().toISOString().slice(0, 10);

export function isActive(reward: Reward): boolean {
  const day = today();
  return (
    (!reward.start_date || reward.start_date.slice(0, 10) <= day) &&
    (!reward.end_date || reward.end_date.slice(0, 10) >= day)
  );
}

/** Highest multiplier a card pays for a category, booked directly or through the issuer's portal. */
export function rateFor(card: Card, category: string, portal = false): number {
  const rates = card.rewards
    .filter((r) => r.category === category || r.category === 'All')
    .filter((r) => Boolean(r.portal_only) === portal && isActive(r))
    .map((r) => Number(r.multiplier));
  return Math.max(portal ? 0 : 1, ...rates);
}

/** Percent back: points earned times what each is worth. */
export const percentBack = (rate: number, centsPerPoint: number) =>
  Math.round(rate * centsPerPoint * 100) / 100;

export interface CategoryPick {
  category: string;
  card: Card;
  rate: number;
  percent: number;
  /** Set when booking through a card's travel portal beats every direct rate. */
  portal: { card: Card; rate: number; percent: number } | null;
}

/** The card to use for each category. Ties go to the card listed first. */
export function pickCards(cards: Card[], centsPerPoint: (cardId: string) => number): CategoryPick[] {
  if (cards.length === 0) return [];

  const best = (category: string, portal: boolean) =>
    cards
      .map((card) => {
        const rate = rateFor(card, category, portal);
        return { card, rate, percent: percentBack(rate, centsPerPoint(card.id)) };
      })
      .reduce((top, option) => (option.percent > top.percent ? option : top));

  return CATEGORIES.map((category) => {
    const direct = best(category, false);
    const portal = best(category, true);
    return { category, ...direct, portal: portal.percent > direct.percent ? portal : null };
  });
}

/** Running rewards, best first, one per category and way of booking. */
export function activeRewards(card: Card): Reward[] {
  const seen = new Set<string>();
  return card.rewards
    .filter(isActive)
    .sort((a, b) => Number(b.multiplier) - Number(a.multiplier))
    .filter((r) => {
      const key = `${r.category}-${Boolean(r.portal_only)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/** True if every word typed appears in the card's name or bank. */
export function matchesSearch(card: Card, text: string): boolean {
  const haystack = `${card.name} ${card.issuer ?? ''} ${card.issuer === 'American Express' ? 'amex' : ''}`.toLowerCase();
  return text.toLowerCase().split(/\s+/).every((word) => haystack.includes(word));
}
