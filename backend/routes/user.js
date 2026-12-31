const express = require('express');
const verifyToken = require('../middleware/verifyToken');
const asyncHandler = require('../lib/asyncHandler');
const withTransaction = require('../lib/transaction');
const pool = require('../lib/db');

const router = express.Router();
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const FOREIGN_KEY_VIOLATION = '23503';
const UNIQUE_VIOLATION = '23505';

const isUuid = (value) => typeof value === 'string' && UUID.test(value);

router.use(verifyToken);

// Cards saved by the signed-in user, in their chosen order
router.get('/', asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT c.*, uc.position, COALESCE(json_agg(row_to_json(cr)) FILTER (WHERE cr.id IS NOT NULL), '[]') AS rewards
     FROM cards c
     JOIN user_cards uc ON c.id = uc.card_id
     LEFT JOIN card_rewards cr ON c.id = cr.card_id
     WHERE uc.user_id = $1
     GROUP BY c.id, uc.position
     ORDER BY uc.position ASC`,
    [req.user.id]
  );
  res.json({ cards: result.rows });
}));

// Add a card to the end of the user's collection
router.post('/', asyncHandler(async (req, res) => {
  const { card_id: cardId } = req.body;
  if (!isUuid(cardId)) {
    return res.status(400).json({ success: false, message: 'A valid card_id is required' });
  }

  const alreadySaved = () =>
    res.status(409).json({ success: false, message: 'Card is already in your collection' });

  try {
    const result = await pool.query(
      `INSERT INTO user_cards (user_id, card_id, position)
       SELECT $1::uuid, $2::uuid,
              (SELECT COALESCE(MAX(position), -1) + 1 FROM user_cards WHERE user_id = $1::uuid)
       WHERE NOT EXISTS (
         SELECT 1 FROM user_cards WHERE user_id = $1::uuid AND card_id = $2::uuid
       )
       RETURNING id`,
      [req.user.id, cardId]
    );
    if (result.rows.length === 0) return alreadySaved();
    res.json({ success: true });
  } catch (error) {
    if (error.code === UNIQUE_VIOLATION) return alreadySaved();
    if (error.code === FOREIGN_KEY_VIOLATION) {
      return res.status(404).json({ success: false, message: 'Card not found' });
    }
    throw error;
  }
}));

// Save a new card order
router.put('/reorder', asyncHandler(async (req, res) => {
  const { cardOrders } = req.body;
  const valid =
    Array.isArray(cardOrders) &&
    cardOrders.every((order) => isUuid(order?.cardId) && Number.isInteger(order.position));
  if (!valid) {
    return res.status(400).json({ success: false, error: 'Invalid cardOrders format' });
  }

  await pool.query(
    `UPDATE user_cards AS uc
     SET position = o.position
     FROM unnest($2::uuid[], $3::int[]) AS o(card_id, position)
     WHERE uc.user_id = $1 AND uc.card_id = o.card_id`,
    [req.user.id, cardOrders.map((o) => o.cardId), cardOrders.map((o) => o.position)]
  );
  res.json({ success: true });
}));

// Remove a card and close the gap it leaves in the order
router.delete('/:cardId', asyncHandler(async (req, res) => {
  const { cardId } = req.params;
  if (!isUuid(cardId)) {
    return res.status(400).json({ success: false, error: 'Invalid card ID format' });
  }

  const removed = await withTransaction(async (client) => {
    const result = await client.query(
      'DELETE FROM user_cards WHERE user_id = $1 AND card_id = $2 RETURNING position',
      [req.user.id, cardId]
    );
    if (result.rows.length === 0) return false;

    await client.query(
      'UPDATE user_cards SET position = position - 1 WHERE user_id = $1 AND position > $2',
      [req.user.id, result.rows[0].position]
    );
    return true;
  });

  if (!removed) {
    return res.status(404).json({ success: false, error: 'Card not found in user collection' });
  }
  res.json({ success: true, message: 'Card successfully removed' });
}));

module.exports = router;
