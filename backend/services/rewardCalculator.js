const pool = require('../lib/db');
const { applicableRewards, baseRate } = require('./rewardRules');

const NO_CAP = { remaining: null, total: null, percentage: 0 };
const UNDEFINED_TABLE = '42P01';

class RewardCalculator {
  /**
   * Calculate the best reward a card earns for a purchase.
   */
  async calculateReward(card, category, amount = 0, date = new Date(), userId = null) {
    const rewards = typeof card.rewards === 'string' ? JSON.parse(card.rewards) : card.rewards;
    const fallbackRate = baseRate(rewards, date);

    const options = await Promise.all(
      applicableRewards(rewards, category, date).map(async (reward) => {
        const spent =
          reward.cap && userId
            ? await this.getCurrentSpending(userId, card.id, category, reward, date)
            : 0;
        return { reward, spent, rate: this.effectiveRate(reward, spent, amount, fallbackRate) };
      })
    );

    const best = options.reduce((top, option) => (!top || option.rate > top.rate ? option : top), null);

    if (!best) {
      return this.getBaseReward(amount, fallbackRate);
    }

    return {
      category: best.reward.category,
      multiplier: Number(best.reward.multiplier),
      effectiveRate: best.rate,
      rewardValue: amount > 0 ? ((amount * best.rate) / 100).toFixed(2) : '0.00',
      portalOnly: best.reward.portal_only || false,
      capStatus: this.capStatus(best.reward, best.spent, userId),
      notes: best.reward.notes || '',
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
    const year = date.getFullYear();
    const month = date.getMonth();
    const notes = (reward.notes || '').toLowerCase();

    if (notes.includes('month') || notes.includes('/mo')) {
      return { startDate: new Date(year, month, 1), endDate: new Date(year, month + 1, 0) };
    }
    if (/quarter|\bq[1-4]\b/.test(notes)) {
      const first = Math.floor(month / 3) * 3;
      return { startDate: new Date(year, first, 1), endDate: new Date(year, first + 3, 0) };
    }
    return { startDate: new Date(year, 0, 1), endDate: new Date(year, 11, 31) };
  }

  getBaseReward(amount, rate = 1) {
    return {
      category: 'All',
      multiplier: rate,
      effectiveRate: rate,
      rewardValue: amount > 0 ? ((amount * rate) / 100).toFixed(2) : '0.00',
      portalOnly: false,
      capStatus: NO_CAP,
      notes: 'Base reward rate',
    };
  }

  /**
   * Higher means easier to use. Breaks ties between equal rates.
   */
  calculateSimplicity(rewardInfo) {
    let score = 100;
    if (rewardInfo.portalOnly) score -= 30;
    if (rewardInfo.capStatus.total) score -= 20;
    if (rewardInfo.notes.toLowerCase().includes('activation')) score -= 25;
    return Math.max(0, score);
  }
}

module.exports = RewardCalculator;
