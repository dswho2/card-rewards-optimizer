const express = require('express');
const { body, validationResult } = require('express-validator');
const CategoryService = require('../services/categoryService');
const RewardCalculator = require('../services/rewardCalculator');
const verifyToken = require('../middleware/verifyToken');
const asyncHandler = require('../lib/asyncHandler');
const pool = require('../lib/db');

const router = express.Router();
const categoryService = new CategoryService();
const rewardCalculator = new RewardCalculator();

const CARD_FIELDS = `c.*, COALESCE(json_agg(row_to_json(cr)) FILTER (WHERE cr.id IS NOT NULL), '[]') AS rewards`;

// Whose cards to use comes from the token, never the request body: a userId in
// the body would let anyone read another person's cards.
router.post('/', verifyToken.optional, [
  body('description').isString().trim().isLength({ min: 1, max: 500 }),
  body('amount').optional({ values: 'null' }).isFloat({ min: 0 }).toFloat(),
  body('date').optional({ values: 'null' }).isISO8601(),
  body('detectionMethod').optional({ values: 'null' }).isIn(['keyword', 'semantic', 'openai']),
], asyncHandler(async (req, res) => {
  const startedAt = Date.now();

  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ error: 'Invalid input', details: errors.array() });
  }

  const { description, detectionMethod } = req.body;
  const amount = req.body.amount ?? 0;
  const date = req.body.date ? new Date(req.body.date) : new Date();
  const userId = req.user?.id ?? null;

  const [detected, cards] = await Promise.all([
    categoryService.categorize(description, detectionMethod),
    userId ? getUserCards(userId) : getDemoCards(),
  ]);

  const analyzed = await Promise.all(
    cards.map((card) => analyzeCard(card, detected.category, amount, date, userId))
  );

  // Most valuable first, then the easiest to use
  const recommendations = analyzed
    .sort((a, b) =>
      b.totalValue - a.totalValue || b.effectiveRate - a.effectiveRate || b.simplicity - a.simplicity
    )
    .slice(0, 10);

  res.json({
    category: detected.category,
    confidence: detected.confidence,
    source: detected.source,
    reasoning: detected.reasoning,
    details: detected.details,
    recommendations,
    alternatives: recommendations.slice(1, 6),
    metadata: {
      description,
      amount,
      date,
      cardsAnalyzed: cards.length,
      processingTime: Date.now() - startedAt,
    },
  });
}));

async function analyzeCard(card, category, amount, date, userId) {
  const reward = await rewardCalculator.calculateReward(card, category, amount, date, userId);

  return {
    cardId: card.id,
    cardName: card.name,
    issuer: card.issuer,
    network: card.network,
    annualFee: card.annual_fee,
    imageUrl: card.image_url,
    effectiveRate: reward.effectiveRate,
    rewardValue: reward.rewardValue,
    reasoning: reward.notes,
    conditions: reward.portalOnly ? ['Portal booking required'] : [],
    capStatus: reward.capStatus,
    category: reward.category,
    multiplier: reward.multiplier,
    simplicity: rewardCalculator.calculateSimplicity(reward),
    totalValue: amount > 0 ? parseFloat(reward.rewardValue) : reward.effectiveRate,
  };
}

async function getUserCards(userId) {
  const result = await pool.query(
    `SELECT ${CARD_FIELDS}
     FROM cards c
     LEFT JOIN card_rewards cr ON c.id = cr.card_id
     WHERE c.id IN (SELECT card_id FROM user_cards WHERE user_id = $1)
     GROUP BY c.id
     ORDER BY c.name`,
    [userId]
  );
  return result.rows;
}

/** A sample of popular cards for signed-out visitors. */
async function getDemoCards() {
  const result = await pool.query(
    `SELECT ${CARD_FIELDS}
     FROM cards c
     LEFT JOIN card_rewards cr ON c.id = cr.card_id
     WHERE c.issuer IN ('Chase', 'American Express', 'Bank of America', 'Capital One')
     GROUP BY c.id
     ORDER BY c.annual_fee, c.name
     LIMIT 15`
  );
  return result.rows;
}

module.exports = router;
