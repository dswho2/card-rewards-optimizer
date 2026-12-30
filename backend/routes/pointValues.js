const express = require('express');
const pool = require('../lib/db');
const verifyToken = require('../middleware/verifyToken');
const asyncHandler = require('../lib/asyncHandler');
const { cleanSettings, valueCard, describePrograms } = require('../services/pointPrograms');
const SAMPLE_WALLET = require('../services/sampleWallet');

const router = express.Router();

// What points are worth under the settings sent, for each program and each card.
// Settings are kept in the browser, so this only calculates; nothing is saved.
router.post('/', verifyToken.optional, asyncHandler(async (req, res) => {
  const settings = cleanSettings(req.body?.pointSettings);
  const [{ rows: cards }, owned] = await Promise.all([
    pool.query('SELECT id, name FROM cards'),
    req.user ? pool.query('SELECT card_id FROM user_cards WHERE user_id = $1', [req.user.id]) : null,
  ]);

  const sample = cards.filter((card) => SAMPLE_WALLET.includes(card.name));
  const ownedIds = owned && new Set(owned.rows.map((row) => row.card_id));
  const held = (ownedIds ? cards.filter((card) => ownedIds.has(card.id)) : sample).map((card) => card.name);

  res.json({
    programs: describePrograms(settings, held),
    cards: Object.fromEntries(cards.map((card) => [card.id, valueCard(card, [...held, card.name], settings)])),
    sampleCardIds: SAMPLE_WALLET.flatMap((name) => sample.find((card) => card.name === name)?.id ?? []),
  });
}));

module.exports = router;
