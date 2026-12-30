// Shared rules for deciding which reward applies to a purchase.
// Used by both the recommender and the portfolio analyzer so they always agree.

const CATEGORY_SYNONYMS = {
  Grocery: ['Supermarket', 'Market', 'Food Store'],
  Dining: ['Restaurant', 'Cafe', 'Bar', 'Eatery'],
  Gas: ['Fuel', 'Gasoline', 'Petrol'],
  Travel: ['Hotel', 'Motel', 'Resort', 'Flight', 'Airline'],
  Entertainment: ['Streaming', 'Movies', 'Cinema', 'Theater', 'Concert'],
  Transit: ['Public Transport', 'Metro', 'Subway', 'Bus'],
};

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

function matchesCategory(rewardCategory, purchaseCategory) {
  if (!rewardCategory || !purchaseCategory) return false;
  return (
    rewardCategory === 'All' ||
    rewardCategory === purchaseCategory ||
    (CATEGORY_SYNONYMS[rewardCategory] || []).includes(purchaseCategory)
  );
}

function applicableRewards(rewards, category, date = new Date()) {
  return (rewards || []).filter(
    (reward) => matchesCategory(reward.category, category) && isActive(reward, date)
  );
}

/** The rate a card pays on everything, used once a category cap runs out. */
function baseRate(rewards, date = new Date()) {
  const flat = (rewards || []).filter((r) => r.category === 'All' && isActive(r, date));
  return Math.max(BASE_RATE, ...flat.map((r) => Number(r.multiplier)));
}

/** Highest-rate reward a card pays for a category, or null if it only earns the base rate. */
function bestReward(rewards, category, date = new Date()) {
  return applicableRewards(rewards, category, date).reduce(
    (best, reward) =>
      !best || Number(reward.multiplier) > Number(best.multiplier) ? reward : best,
    null
  );
}

function bestRate(rewards, category, date = new Date()) {
  const reward = bestReward(rewards, category, date);
  return Math.max(BASE_RATE, reward ? Number(reward.multiplier) : 0);
}

module.exports = { isActive, matchesCategory, applicableRewards, baseRate, bestReward, bestRate };
