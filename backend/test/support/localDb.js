// An in-memory Postgres (PGlite) that stands in for lib/db, so the API can run and be
// tested without a DATABASE_URL. Load this before requiring the app.
const fs = require('fs');
const path = require('path');
const { PGlite } = require('@electric-sql/pglite');
const { generateBlobUrl } = require('../../scripts/blobUrlGenerator');

process.env.JWT_SECRET ||= 'local-development-only';

const root = path.join(__dirname, '../..');
const db = new PGlite();

const query = async (text, params) => {
  const result = await db.query(text, params);
  return { rows: result.rows, rowCount: result.affectedRows ?? result.rows.length };
};
// PGlite has a single connection, so a "client" is the same database.
const pool = { query, connect: async () => ({ query, release() {} }), end: () => db.close() };

const dbPath = require.resolve('../../lib/db.js');
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: pool };

async function setup() {
  const source = fs.readFileSync(path.join(root, 'scripts/initSchema.ts'), 'utf8');
  const schema = source.match(/const schema = `([\s\S]*?)`;/)[1];
  await db.exec(schema.replace(/CREATE EXTENSION[^;]*;/, '')); // gen_random_uuid() is built in

  const cards = JSON.parse(fs.readFileSync(path.join(root, 'data/Chase_AE_BOFA_C1.json'), 'utf8'));
  for (const card of cards) {
    const { rows } = await query(
      `INSERT INTO cards (name, issuer, network, annual_fee, image_url)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [card.name, card.issuer, card.network, card.annual_fee, generateBlobUrl(card.name, card.issuer)]
    );
    for (const r of card.rewards) {
      await query(
        `INSERT INTO card_rewards (card_id, category, multiplier, reward_type, cap, portal_only, start_date, end_date, notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [rows[0].id, r.category, r.multiplier, r.reward_type, r.cap, r.portal_only, r.start_date, r.end_date, r.notes]
      );
    }
  }
}

module.exports = { pool, setup };
