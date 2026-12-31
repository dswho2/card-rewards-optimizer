import type { Card, CardSettings, Reward } from '@/types';

/** The categories people plan their cards around, in the order they are shown. */
export const CATEGORIES = [
  'Dining',
  'Grocery',
  'Gas',
  'Flights',
  'Hotels',
  'Travel',
  'Transit',
  'Streaming',
  'Entertainment',
  'Online',
  'Drugstores',
  'Utilities',
] as const;

/** Every category a purchase can be moved to by hand. */
export const PURCHASE_CATEGORIES = [...CATEGORIES, 'Healthcare', 'Insurance', 'Other'] as const;

const CATEGORY_LABELS: Record<string, string> = {
  Grocery: 'Groceries',
  Travel: 'Other travel',
  Online: 'Online shopping',
  All: 'Everything else',
  Other: 'Everything else',
};

export const categoryLabel = (category: string) => CATEGORY_LABELS[category] ?? category;

/** The label as it reads mid-sentence. Store names such as "United" keep their capital. */
export const categoryInText = (category: string) =>
  category in CATEGORY_LABELS || PURCHASE_CATEGORIES.some((name) => name === category)
    ? categoryLabel(category).toLowerCase()
    : category;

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
  [/active cash/i, '#a3343c'],
  [/autograph journey/i, '#4a4346'],
  [/autograph/i, '#6a2a66'],
  [/reflect/i, '#a01c28'],
  [/signify/i, '#3f4248'],
  [/one key/i, '#2a3570'],
  [/choice privileges select/i, '#34453f'],
  [/choice privileges/i, '#e8722a'],
];

export const cardColor = (name: string) =>
  CARD_COLORS.find(([pattern]) => pattern.test(name))?.[1] ?? '#4d5668';

/** What people call the card: "Capital One Savor Rewards" is "Savor". */
export function shortName(name: string): string {
  const short = name
    .replace(/^The Platinum Card$/, 'Amex Platinum')
    .replace(/^The (New )?/, '')
    .replace(/^Bank of America /, 'BofA ')
    .replace(/^American Express /, 'Amex ')
    .replace(/^(Chase|Capital One|Wells Fargo) /, '')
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

/** Today where the user is, as YYYY-MM-DD. */
export function today(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

const toDay = (date: string) => date.slice(0, 10);

export function isActive(reward: Reward): boolean {
  const day = today();
  return (
    (!reward.start_date || toDay(reward.start_date) <= day) &&
    (!reward.end_date || toDay(reward.end_date) >= day)
  );
}

/** What a choose-your-own card can be set to. Empty for other cards. */
// Rewards come out of the database in no fixed order, so sort them before showing or picking one
export const choicesFor = (card: Card) =>
  card.rewards.filter((r) => r.reward_type === 'choice').map((r) => r.category).sort();

/** What a choose-your-own card pays on until its owner picks. */
const DEFAULT_CHOICE = 'Gas';

export function chosenCategory(card: Card, settings: CardSettings): string | undefined {
  const choices = choicesFor(card);
  const wanted = settings.choices[card.id];
  return [wanted, DEFAULT_CHOICE].find((name) => choices.includes(name)) ?? choices[0];
}

/**
 * The rewards a card is paying its owner today. Rotating categories only pay once
 * activated, and a choose-your-own card only pays its bonus in the category chosen.
 */
export function rewardsInEffect(card: Card, settings: CardSettings): Reward[] {
  const chosen = chosenCategory(card, settings);
  return card.rewards.filter((reward) => {
    if (!isActive(reward)) return false;
    if (reward.reward_type === 'rotating') return settings.activated.includes(quarterKey(card.id, reward));
    if (reward.reward_type === 'choice') return reward.category === chosen;
    return true;
  });
}

const quarterKey = (cardId: string, reward: Reward) => `${cardId}:${toDay(reward.start_date ?? '')}`;

/** Purchase categories in their usual order, then store names. */
const rank = ({ category }: Reward) => {
  const index = CATEGORIES.findIndex((name) => name === category);
  return index === -1 ? CATEGORIES.length : index;
};

/** Best first. Equal rates always come out in the same order. */
const byRate = (a: Reward, b: Reward) =>
  Number(b.multiplier) - Number(a.multiplier) || rank(a) - rank(b) || a.category.localeCompare(b.category);

export interface Quarter {
  /** Identifies this quarter of this card in the user's settings. */
  key: string;
  start: string;
  end: string;
  current: boolean;
  rewards: Reward[];
  /** When it has to be activated by, or can be activated from. */
  activation: { kind: 'by' | 'from'; date: string } | null;
}

/** A rotating card's current and coming quarters. Empty for other cards. */
export function quartersFor(card: Card): Quarter[] {
  const quarters = new Map<string, Quarter>();
  for (const reward of card.rewards) {
    if (reward.reward_type !== 'rotating' || !reward.start_date || !reward.end_date) continue;
    if (toDay(reward.end_date) < today()) continue;
    const key = quarterKey(card.id, reward);
    const quarter = quarters.get(key) ?? {
      key,
      start: toDay(reward.start_date),
      end: toDay(reward.end_date),
      current: isActive(reward),
      rewards: [],
      activation: activationDate(reward),
    };
    quarter.rewards.push(reward);
    quarters.set(key, quarter);
  }
  quarters.forEach((quarter) => quarter.rewards.sort(byRate));
  return [...quarters.values()].sort((a, b) => a.start.localeCompare(b.start));
}

function activationDate(reward: Reward): Quarter['activation'] {
  const match = /(activate by|activation opens) ([a-z]+ \d{1,2}, \d{4})/i.exec(reward.notes ?? '');
  if (!match) return null;
  const date = new Date(`${match[2]} UTC`);
  if (Number.isNaN(date.getTime())) return null;
  return { kind: /by/i.test(match[1]) ? 'by' : 'from', date: toDay(date.toISOString()) };
}

/** "2027-03-14" as "March 14". */
export const formatDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });

/** A reward's notes without the activation dates, which are shown separately. */
export const rewardNotes = (notes = '') => notes.replace(/\. Activat[^.]*?\d{4}/i, '');

// Where to look when a card has no rate of its own for a category
const BROADER: Record<string, string> = { Flights: 'Travel', Hotels: 'Travel', Transit: 'Travel' };

/** Highest multiplier a card pays for a category, booked directly or through the issuer's portal. */
export function rateFor(card: Card, category: string, settings: CardSettings, portal = false): number {
  const group = rewardsInEffect(card, settings).filter((r) => Boolean(r.portal_only) === portal);
  const own = group.filter((r) => r.category === category);
  // City transit isn't sold on travel portals
  const broader = portal && category === 'Transit' ? undefined : BROADER[category];
  const rates = [
    ...(own.length > 0 ? own : group.filter((r) => r.category === broader)),
    ...group.filter((r) => r.category === 'All'),
  ].map((r) => Number(r.multiplier));
  return Math.max(portal ? 0 : 1, ...rates);
}

/** Names in a sentence: "A, B, and C". */
export const listInText = (names: string[], type: Intl.ListFormatType = 'conjunction') =>
  new Intl.ListFormat('en-US', { type }).format(names);

/** Percent back: points earned times what each is worth. */
export const percentBack = (rate: number, centsPerPoint: number) =>
  Math.round(rate * centsPerPoint * 100) / 100;

interface RatedCard {
  card: Card;
  rate: number;
  percent: number;
}

export interface CategoryPick {
  category: string;
  /** The best card, or every card tied for best, in the user's order. */
  winners: RatedCard[];
  /** Set when booking through a card's travel portal beats every direct rate. */
  portal: RatedCard | null;
}

/** The cards to use for each category. */
export function pickCards(
  cards: Card[],
  categories: string[],
  settings: CardSettings,
  centsPerPoint: (cardId: string) => number
): CategoryPick[] {
  if (cards.length === 0) return [];

  const best = (category: string, portal: boolean) => {
    const options = cards.map((card) => {
      const rate = rateFor(card, category, settings, portal);
      return { card, rate, percent: percentBack(rate, centsPerPoint(card.id)) };
    });
    const top = Math.max(...options.map((option) => option.percent));
    return options.filter((option) => option.percent === top);
  };

  return categories.map((category) => {
    const winners = best(category, false);
    const [portal] = best(category, true);
    return { category, winners, portal: portal.percent > winners[0].percent ? portal : null };
  });
}

const isPartner = (reward: Reward) => Number(reward.reward_type === 'partner');

/** A card's bonus rates as its owner has it set up, best first. Limited partner offers go last. */
export const bonusRewards = (card: Card, settings: CardSettings) =>
  rewardsInEffect(card, settings)
    .filter((r) => r.category !== 'All')
    .sort((a, b) => isPartner(a) - isPartner(b) || byRate(a, b));

/** Everything a card can earn today, best first, whether or not it has been activated. */
export const activeRewards = (card: Card) => card.rewards.filter(isActive).sort(byRate);

/** "Travel" on a card with no separate rate for flights or hotels, and "Other travel" otherwise. */
export function rewardLabel(card: Card, reward: Reward): string {
  if (reward.category !== 'Travel') return categoryLabel(reward.category);
  const split = card.rewards.some(
    (r) => (r.category === 'Flights' || r.category === 'Hotels') && Boolean(r.portal_only) === Boolean(reward.portal_only)
  );
  return split ? 'Other travel' : 'Travel';
}

/** A reward's label as it reads mid-sentence. */
export function rewardInText(card: Card, reward: Reward): string {
  return reward.category === 'Travel' ? rewardLabel(card, reward).toLowerCase() : categoryInText(reward.category);
}

/** Where one card is shown at full size. */
export const cardHref = (cardId: string) => `/cards?card=${encodeURIComponent(cardId)}`;

/** True if every word typed appears in the card's name or bank. */
export function matchesSearch(card: Card, text: string): boolean {
  const haystack = `${card.name} ${card.issuer ?? ''} ${card.issuer === 'American Express' ? 'amex' : ''}`.toLowerCase();
  return text.toLowerCase().split(/\s+/).every((word) => haystack.includes(word));
}
