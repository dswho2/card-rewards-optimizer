const express = require('express');
const { body, validationResult } = require('express-validator');
const CategoryService = require('../services/categoryService');
const RewardCalculator = require('../services/rewardCalculator');
const verifyToken = require('../middleware/verifyToken');
const asyncHandler = require('../lib/asyncHandler');
const { cleanSettings, valueCard, portalName } = require('../services/pointPrograms');
const { activateBy, awaitingActivation, cleanCardSettings, toDay } = require('../services/rewardRules');
const { findStores } = require('../services/stores');
const SAMPLE_WALLET = require('../services/sampleWallet');
const pool = require('../lib/db');

const router = express.Router();
const categoryService = new CategoryService();
const rewardCalculator = new RewardCalculator();

const PURCHASE_CATEGORIES = [
  'Dining', 'Grocery', 'Gas', 'Flights', 'Hotels', 'Travel', 'Transit', 'Streaming',
  'Entertainment', 'Online', 'Drugstores', 'Utilities', 'Healthcare', 'Insurance', 'Other',
];

const CARD_FIELDS = `c.*, COALESCE(json_agg(row_to_json(cr)) FILTER (WHERE cr.id IS NOT NULL), '[]') AS rewards`;

// Whose cards to use comes from the token, never the request body: a userId in
// the body would let anyone read another person's cards.
router.post('/', verifyToken.optional, [
  body('description').isString().trim().isLength({ min: 1, max: 500 }),
  body('amount').optional({ values: 'null' }).isFloat({ min: 0 }).toFloat(),
  body('date').optional({ values: 'null' }).isISO8601(),
  body('pointSettings').optional({ values: 'null' }).isObject(),
  body('cardSettings').optional({ values: 'null' }).isObject(),
  // Set when the user corrects the detected category
  body('category').optional({ values: 'null' }).isIn(PURCHASE_CATEGORIES),
  body('detectionMethod').optional({ values: 'null' }).isIn(['keyword', 'semantic', 'openai']),
], asyncHandler(async (req, res) => {
  const startedAt = Date.now();

  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ error: 'Invalid input', details: errors.array() });
  }

  const { description, detectionMethod, category } = req.body;
  const amount = req.body.amount ?? 0;
  const date = req.body.date ? new Date(req.body.date) : new Date();
  const userId = req.user?.id ?? null;

  const [detected, cards] = await Promise.all([
    category
      ? { category, confidence: 1, source: 'user', reasoning: 'Chosen by you' }
      : categoryService.categorize(description, detectionMethod),
    userId ? getUserCards(userId) : getSampleCards(),
  ]);

  const pointSettings = cleanSettings(req.body.pointSettings);
  const heldNames = cards.map((card) => card.name);
  const purchase = {
    category: detected.category,
    amount,
    date,
    userId,
    stores: findStores(description),
    settings: cleanCardSettings(req.body.cardSettings),
  };
  const analyzed = await Promise.all(
    cards.map((card) => analyzeCard(card, purchase, valueCard(card, heldNames, pointSettings)))
  );

  // Most valuable first, then the easiest to use. Portal rates don't count here, because
  // they only apply to bookings made on the issuer's travel site. Cards still tied stay in the
  // order the user keeps them in.
  const recommendations = analyzed
    .sort((a, b) =>
      b.totalValue - a.totalValue || b.percentBack - a.percentBack || b.simplicity - a.simplicity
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

async function analyzeCard(card, purchase, points) {
  const { category, amount, settings, ...options } = purchase;
  const calculate = (cardSettings) =>
    rewardCalculator.calculateReward(card, category, amount, {
      ...options, centsPerPoint: points.centsPerPoint, settings: cardSettings,
    });

  const reward = await calculate(settings);
  const { portal } = reward;

  // What it would earn if this quarter's rotating categories were switched on
  const [waiting] = awaitingActivation(card, settings, options.date);
  const quarter = waiting && `${card.id}:${toDay(waiting.start_date)}`;
  const activated = waiting
    ? await calculate({ ...settings, activated: [...settings.activated, quarter] })
    : reward;

  return {
    cardId: card.id,
    cardName: card.name,
    issuer: card.issuer,
    network: card.network,
    annualFee: card.annual_fee,
    imageUrl: card.image_url,
    effectiveRate: reward.effectiveRate,
    percentBack: reward.percentBack,
    rewardValue: reward.rewardValue,
    reasoning: reward.notes,
    capStatus: reward.capStatus,
    category: reward.category,
    multiplier: reward.multiplier,
    simplicity: rewardCalculator.calculateSimplicity(reward),
    totalValue: amount > 0 ? parseFloat(reward.rewardValue) : reward.percentBack,
    points,
    portal: portal && {
      name: portalName(card.issuer),
      effectiveRate: portal.effectiveRate,
      percentBack: portal.percentBack,
      rewardValue: portal.rewardValue,
    },
    rotating: activated.effectiveRate > reward.effectiveRate ? {
      quarter,
      activateBy: activateBy(waiting),
      effectiveRate: activated.effectiveRate,
      percentBack: activated.percentBack,
      rewardValue: activated.rewardValue,
    } : null,
  };
}

async function getUserCards(userId) {
  const result = await pool.query(
    `SELECT ${CARD_FIELDS}
     FROM cards c
     JOIN user_cards uc ON uc.card_id = c.id AND uc.user_id = $1
     LEFT JOIN card_rewards cr ON c.id = cr.card_id
     GROUP BY c.id
     ORDER BY MIN(uc.position), c.name`,
    [userId]
  );
  return result.rows;
}

async function getSampleCards() {
  const result = await pool.query(
    `SELECT ${CARD_FIELDS}
     FROM cards c
     LEFT JOIN card_rewards cr ON c.id = cr.card_id
     WHERE c.name = ANY($1)
     GROUP BY c.id
     ORDER BY c.name`,
    [SAMPLE_WALLET]
  );
  return result.rows;
}

module.exports = router;
