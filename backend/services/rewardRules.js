// Shared rules for deciding which reward applies to a purchase.
// Used by both the recommender and the portfolio analyzer so they always agree.
// frontend/src/lib/cards.ts follows the same rules.

// Where to look when a card has no rate of its own for a category: a card that pays 2x
// on "Travel" pays it on flights too, unless it lists a separate rate for flights.
const BROADER = { Flights: 'Travel', Hotels: 'Travel', Transit: 'Travel' };

const BASE_RATE = 1;

/** Normalize a DATE column, ISO string or Date to YYYY-MM-DD so days compare as days. */
function toDay(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

/** Start and end dates are both inclusive. */
function isActive(reward, date = new Date()) {
  const day = toDay(date);
  const start = toDay(reward.start_date);
  const end = toDay(reward.end_date);
  return (!start || start <= day) && (!end || end >= day);
}

/** Identifies one quarter of a rotating card, such as "<card id>:2027-01-01". */
const quarterKey = (cardId, reward) => `${cardId}:${toDay(reward.start_date)}`;

// What a choose-your-own card pays on until its owner picks. Rewards come out of the
// database in no fixed order, so "the first one" would change from one query to the next.
const DEFAULT_CHOICE = 'Gas';

/**
 * The rewards a card is paying its owner on a day. Rotating categories only pay once
 * activated, and a choose-your-own card only pays its bonus in the category chosen.
 */
function rewardsInEffect(card, settings = {}, date = new Date()) {
  const rewards = typeof card.rewards === 'string' ? JSON.parse(card.rewards) : card.rewards || [];
  const choices = rewards.filter((r) => r.reward_type === 'choice').map((r) => r.category).sort();
  const wanted = settings.choices?.[card.id];
  const chosen = [wanted, DEFAULT_CHOICE].find((name) => choices.includes(name)) || choices[0];

  return rewards.filter((reward) => {
    if (!isActive(reward, date)) return false;
    if (reward.reward_type === 'rotating') return (settings.activated || []).includes(quarterKey(card.id, reward));
    if (reward.reward_type === 'choice') return reward.category === chosen;
    return true;
  });
}

/** Running rotating rewards the user hasn't activated, but still can. */
function awaitingActivation(card, settings = {}, date = new Date()) {
  return (card.rewards || []).filter(
    (reward) =>
      reward.reward_type === 'rotating' &&
      isActive(reward, date) &&
      !(settings.activated || []).includes(quarterKey(card.id, reward)) &&
      (!activateBy(reward) || activateBy(reward) >= toDay(date))
  );
}

/** The activation deadline written in a rotating reward's notes, as YYYY-MM-DD. */
function activateBy(reward) {
  const [, text] = /activate by ([a-z]+ \d{1,2}, \d{4})/i.exec(reward.notes || '') || [];
  const date = text && new Date(`${text} UTC`);
  return date && !Number.isNaN(date.getTime()) ? toDay(date) : null;
}

/**
 * Rewards that could pay for a purchase. `stores` are the named merchants in it, so a rate
 * that only counts at one store ("United", "Amazon") is never applied anywhere else.
 */
function applicableRewards(rewards, category, stores = []) {
  const pick = (portal) => {
    const group = (rewards || []).filter((r) => Boolean(r.portal_only) === portal);
    // City transit isn't sold on travel portals
    const broader = portal && category === 'Transit' ? undefined : BROADER[category];
    const own = group.filter((r) => r.category === category);
    return [
      ...(own.length > 0 ? own : group.filter((r) => r.category === broader)),
      ...group.filter((r) => r.category === 'All' || stores.includes(r.category)),
    ];
  };
  return [...pick(false), ...pick(true)];
}

/** The rate a card pays on everything, used once a category cap runs out. */
function baseRate(rewards) {
  const flat = (rewards || []).filter((r) => r.category === 'All');
  return Math.max(BASE_RATE, ...flat.map((r) => Number(r.multiplier)));
}

/** Highest-rate reward a card pays for a category, or null if it only earns the base rate. */
function bestReward(rewards, category) {
  return applicableRewards(rewards, category).reduce(
    (best, reward) =>
      !best || Number(reward.multiplier) > Number(best.multiplier) ? reward : best,
    null
  );
}

function bestRate(rewards, category) {
  const reward = bestReward(rewards, category);
  return Math.max(BASE_RATE, reward ? Number(reward.multiplier) : 0);
}

const MAX_SETTINGS = 500;

/** Keeps only settings of the right shape. Ids that match no card are simply never used. */
function cleanCardSettings(input) {
  const activated = Array.isArray(input?.activated) ? input.activated : [];
  const choices = input?.choices && typeof input.choices === 'object' ? Object.entries(input.choices) : [];
  return {
    activated: activated.filter((key) => typeof key === 'string').slice(0, MAX_SETTINGS),
    choices: Object.fromEntries(choices.filter(([, value]) => typeof value === 'string').slice(0, MAX_SETTINGS)),
  };
}

module.exports = {
  isActive, rewardsInEffect, awaitingActivation, activateBy, applicableRewards, baseRate, bestReward, bestRate,
  cleanCardSettings, toDay,
};
