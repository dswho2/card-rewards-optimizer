const db = require('../lib/db');
const { bestRate, bestReward, cleanCardSettings, rewardsInEffect } = require('./rewardRules');
const { cleanSettings, valueCard } = require('./pointPrograms');

const GAP_CATEGORIES = [
  'Dining', 'Grocery', 'Gas', 'Flights', 'Hotels', 'Travel', 'Transit', 'Streaming', 'Entertainment', 'Online', 'Drugstores',
];

const byRateThenFee = (a, b) => b.rate - a.rate || a.card.annual_fee - b.card.annual_fee;

class PortfolioAnalyzer {
  constructor() {
    this.MIN_IMPROVEMENT_THRESHOLD = 1.0; // 1%+ improvement to suggest
    this.HIGH_PRIORITY_THRESHOLD = 3.0; // 3%+ = high priority
    this.MEDIUM_PRIORITY_THRESHOLD = 1.5; // 1.5%+ = medium priority
    this.MAX_RECOMMENDATIONS = 5; // Per category search
    this.MAX_PER_GAP = 3; // Per category in the gap analysis
  }

  async analyzePortfolio(userId, mode, category = null, pointSettings = {}, cardSettings = {}) {
    if (mode === 'category' && !category) {
      throw new Error('Category is required for category mode');
    }

    const [allCards, ownedIds] = await Promise.all([this.getAllCards(), this.getOwnedCardIds(userId)]);
    const owned = allCards.filter((card) => ownedIds.has(card.id));
    const available = allCards.filter((card) => !ownedIds.has(card.id));

    // Rates below are percent back: points earned times what those points are worth
    const settings = cleanSettings(pointSettings);
    const heldNames = owned.map((card) => card.name);
    const choices = cleanCardSettings(cardSettings);
    for (const card of allCards) {
      // Rates for ordinary purchases. Travel portals don't sell those, and a rotating category
      // only lasts a quarter, so a card you don't have isn't suggested because of one.
      card.direct = rewardsInEffect(card, choices).filter((reward) => !reward.portal_only);
      card.centsPerPoint = valueCard(card, [...heldNames, card.name], settings).centsPerPoint;
    }

    return mode === 'auto'
      ? this.findPortfolioGaps(owned, available)
      : this.findBestCardsForCategory(owned, available, category);
  }

  findPortfolioGaps(owned, available) {
    const gaps = GAP_CATEGORIES.map((category) => {
      const userBestRate = this.topRate(owned, category);
      const marketBestRate = Math.max(userBestRate, this.topRate(available, category));
      const improvement = marketBestRate - userBestRate;

      return {
        category,
        userCurrentRate: userBestRate,
        marketBestRate,
        improvementPotential: improvement,
        priority: this.calculatePriority(improvement),
        recommendations: this.betterCards(available, category, userBestRate + 0.5, this.MAX_PER_GAP).map(
          ({ card, rate }) => this.formatRecommendation(card, category, userBestRate, rate)
        ),
      };
    })
      .filter((gap) => gap.improvementPotential >= this.MIN_IMPROVEMENT_THRESHOLD)
      .sort((a, b) => b.improvementPotential - a.improvementPotential);

    return {
      gaps,
      summary: {
        totalGaps: gaps.length,
        highPriorityGaps: gaps.filter((gap) => gap.priority === 'high').length,
        totalImprovementPotential: gaps.reduce((sum, gap) => sum + gap.improvementPotential, 0),
      },
    };
  }

  findBestCardsForCategory(owned, available, category) {
    const userBestRate = this.topRate(owned, category);
    const marketBestRate = Math.max(userBestRate, this.topRate(available, category));

    return {
      category,
      userCurrentCards: this.betterCards(owned, category, 1).map(({ card, rate }) => ({
        cardId: card.id,
        cardName: card.name,
        issuer: card.issuer,
        rate,
        annualFee: card.annual_fee,
        reward: bestReward(card.direct, category),
        imageUrl: card.image_url,
      })),
      marketLeaders: this.betterCards(available, category, userBestRate, this.MAX_RECOMMENDATIONS).map(
        ({ card, rate }) => this.formatRecommendation(card, category, userBestRate, rate)
      ),
      analysis: {
        userBestRate,
        marketBestRate,
        hasGoodCoverage: userBestRate >= marketBestRate - 1.0,
      },
    };
  }

  percentBack(card, category) {
    return Math.round(bestRate(card.direct, category) * card.centsPerPoint * 100) / 100;
  }

  /** Highest rate any of these cards pays for a category (1x if there are none). */
  topRate(cards, category) {
    return Math.max(1, ...cards.map((card) => this.percentBack(card, category)));
  }

  /** Cards paying more than minRate, best first. */
  betterCards(cards, category, minRate, limit = Infinity) {
    return cards
      .map((card) => ({ card, rate: this.percentBack(card, category) }))
      .filter(({ rate }) => rate > minRate)
      .sort(byRateThenFee)
      .slice(0, limit);
  }

  formatRecommendation(card, category, currentRate, newRate) {
    return {
      cardId: card.id,
      cardName: card.name,
      issuer: card.issuer,
      category,
      currentRate,
      newRate,
      improvement: `+${(newRate - currentRate).toFixed(1)}%`,
      improvementValue: newRate - currentRate,
      annualFee: card.annual_fee,
      rewards: card.rewards,
      imageUrl: card.image_url,
    };
  }

  calculatePriority(improvement) {
    if (improvement >= this.HIGH_PRIORITY_THRESHOLD) return 'high';
    if (improvement >= this.MEDIUM_PRIORITY_THRESHOLD) return 'medium';
    return 'low';
  }

  async getAllCards() {
    const result = await db.query(`
      SELECT c.*, COALESCE(json_agg(row_to_json(cr)) FILTER (WHERE cr.id IS NOT NULL), '[]') AS rewards
      FROM cards c
      LEFT JOIN card_rewards cr ON c.id = cr.card_id
      GROUP BY c.id
    `);
    return result.rows;
  }

  async getOwnedCardIds(userId) {
    const result = await db.query('SELECT card_id FROM user_cards WHERE user_id = $1', [userId]);
    return new Set(result.rows.map((row) => row.card_id));
  }
}

module.exports = PortfolioAnalyzer;
