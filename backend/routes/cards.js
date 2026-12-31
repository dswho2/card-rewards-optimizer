const express = require('express');
const pool = require('../lib/db');
const PortfolioAnalyzer = require('../services/portfolioAnalyzer');
const verifyToken = require('../middleware/verifyToken');
const asyncHandler = require('../lib/asyncHandler');

const router = express.Router();
const analyzer = new PortfolioAnalyzer();

const FEE_FILTERS = {
  '0': 'c.annual_fee = 0',
  '<100': 'c.annual_fee < 100',
  '>=100': 'c.annual_fee >= 100',
};

router.get('/', asyncHandler(async (req, res) => {
  const { search, issuer, network, annual_fee, reward_category, min_multiplier } = req.query;

  const conditions = [];
  const params = [];
  const param = (value) => `$${params.push(value)}`;

  if (search) conditions.push(`c.name ILIKE ${param(`%${search}%`)}`);
  if (issuer) conditions.push(`c.issuer = ${param(String(issuer))}`);
  if (network) conditions.push(`c.network = ${param(String(network))}`);
  if (Object.hasOwn(FEE_FILTERS, annual_fee ?? '')) conditions.push(FEE_FILTERS[annual_fee]);

  // Category and minimum rate must hold for the same reward, and it must still be running.
  const minRate = Number(min_multiplier) || 0;
  if (reward_category || minRate > 0) {
    const rewardConditions = [
      'cr2.card_id = c.id',
      '(cr2.start_date IS NULL OR cr2.start_date <= CURRENT_DATE)',
      '(cr2.end_date IS NULL OR cr2.end_date >= CURRENT_DATE)',
    ];
    if (reward_category) {
      rewardConditions.push(`LOWER(cr2.category) = LOWER(${param(String(reward_category))})`);
    }
    if (minRate > 0) rewardConditions.push(`cr2.multiplier >= ${param(minRate)}`);
    conditions.push(`EXISTS (SELECT 1 FROM card_rewards cr2 WHERE ${rewardConditions.join(' AND ')})`);
  }

  const result = await pool.query(
    `SELECT c.*, COALESCE(json_agg(row_to_json(cr)) FILTER (WHERE cr.id IS NOT NULL), '[]') AS rewards
     FROM cards c
     LEFT JOIN card_rewards cr ON c.id = cr.card_id
     ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''}
     GROUP BY c.id
     ORDER BY c.issuer, c.name`,
    params
  );

  res.json({ cards: result.rows });
}));

// Compare the user's cards with everything else in the database
router.post('/analyze-portfolio', verifyToken, asyncHandler(async (req, res) => {
  const { mode, category } = req.body;

  if (mode !== 'auto' && mode !== 'category') {
    return res.status(400).json({ error: 'Invalid mode. Must be "auto" or "category"' });
  }
  if (mode === 'category' && (typeof category !== 'string' || !category)) {
    return res.status(400).json({ error: 'Category is required when mode is "category"' });
  }

  const result = await analyzer.analyzePortfolio(
    req.user.id, mode, category, req.body.pointSettings, req.body.cardSettings
  );
  res.json({ success: true, mode, ...result, analyzedAt: new Date().toISOString() });
}));

module.exports = router;
