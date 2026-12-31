const pool = require('../lib/db');
const { applicableRewards, baseRate, rewardsInEffect } = require('./rewardRules');

const NO_CAP = { remaining: null, total: null, percentage: 0 };
const UNDEFINED_TABLE = '42P01';

class RewardCalculator {
  /**
   * The best reward a card earns for a purchase made directly with the merchant, plus
   * `portal` if booking through the issuer's travel site would earn more.
   * `stores` are the merchants named in the purchase, and `settings` the user's card settings.
   */
  async calculateReward(card, category, amount = 0, options = {}) {
    const { date = new Date(), userId = null, centsPerPoint = 1, stores = [], settings = {} } = options;
    const rewards = rewardsInEffect(card, settings, date);
    const fallbackRate = baseRate(rewards);

    const candidates = await Promise.all(
      applicableRewards(rewards, category, stores).map(async (reward) => {
        const spent =
          reward.cap && userId
            ? await this.getCurrentSpending(userId, card.id, category, reward, date)
            : 0;
        return { reward, spent, rate: this.effectiveRate(reward, spent, amount, fallbackRate) };
      })
    );

    const best = (group) =>
      group.reduce((top, option) => (!top || option.rate > top.rate ? option : top), null);
    const describe = ({ reward, spent, rate }) => ({
      category: reward.category,
      multiplier: Number(reward.multiplier),
      ...this.worth(rate, amount, centsPerPoint),
      capStatus: this.capStatus(reward, spent, userId),
      notes: reward.notes || '',
    });

    const direct = best(candidates.filter(({ reward }) => !reward.portal_only));
    const portal = best(candidates.filter(({ reward }) => reward.portal_only));

    const result = direct ? describe(direct) : this.getBaseReward(amount, fallbackRate, centsPerPoint);
    return {
      ...result,
      portal: portal && portal.rate > result.effectiveRate ? describe(portal) : null,
    };
  }

  /** What a rate is worth: as a percentage of the purchase, and in dollars. */
  worth(rate, amount, centsPerPoint) {
    const percentBack = Math.round(rate * centsPerPoint * 100) / 100;
    return {
      effectiveRate: rate,
      percentBack,
      rewardValue: amount > 0 ? ((amount * rate * centsPerPoint) / 100).toFixed(2) : '0.00',
    };
  }

  /**
   * Rate after caps: spending past the cap earns the card's base rate.
   */
  effectiveRate(reward, spent, amount, fallbackRate) {
    const rate = Number(reward.multiplier);
    const cap = Number(reward.cap);
    if (!cap) return rate;

    const remaining = Math.max(0, cap - spent);
    if (remaining === 0) return fallbackRate;
    if (amount <= remaining) return rate;

    const cappedShare = remaining / amount;
    const blended = rate * cappedShare + fallbackRate * (1 - cappedShare);
    return Math.round(blended * 100) / 100;
  }

  capStatus(reward, spent, userId) {
    const total = Number(reward.cap);
    if (!total || !userId) return NO_CAP;

    const remaining = Math.max(0, total - spent);
    const used = total - remaining;
    return { remaining, total, used, percentage: Math.round((used / total) * 100) };
  }

  /**
   * Spending already counted against a cap in the current period.
   */
  async getCurrentSpending(userId, cardId, category, reward, date) {
    const { startDate, endDate } = this.getCapPeriod(reward, date);

    try {
      const result = await pool.query(
        `SELECT COALESCE(SUM(amount), 0) AS total
         FROM user_spending
         WHERE user_id = $1 AND card_id = $2 AND category = $3
           AND date >= $4 AND date <= $5`,
        [userId, cardId, category, startDate, endDate]
      );
      return parseFloat(result.rows[0].total) || 0;
    } catch (error) {
      // Spending tracking is optional: without the table, nothing has been recorded.
      if (error.code !== UNDEFINED_TABLE) {
        console.error('Error getting current spending:', error);
      }
      return 0;
    }
  }

  /**
   * Determine the cap period from the reward's notes (yearly unless stated).
   */
  getCapPeriod(reward, currentDate) {
    const date = new Date(currentDate);
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth();
    const range = (from, to) => ({
      startDate: new Date(Date.UTC(year, from, 1)),
      endDate: new Date(Date.UTC(year, to, 0)),
    });
    const notes = (reward.notes || '').toLowerCase();

    if (notes.includes('month') || notes.includes('/mo')) {
      return range(month, month + 1);
    }
    if (/quarter|\bq[1-4]\b/.test(notes)) {
      const first = Math.floor(month / 3) * 3;
      return range(first, first + 3);
    }
    return range(0, 12);
  }

  getBaseReward(amount, rate = 1, centsPerPoint = 1) {
    return {
      category: 'All',
      multiplier: rate,
      ...this.worth(rate, amount, centsPerPoint),
      capStatus: NO_CAP,
      notes: 'Base reward rate',
    };
  }

  /**
   * Higher means easier to use. Breaks ties between equal rates.
   */
  calculateSimplicity(rewardInfo) {
    let score = 100;
    if (rewardInfo.capStatus.total) score -= 20;
    return Math.max(0, score);
  }
}

module.exports = RewardCalculator;
