/**
 * Load the card data file into the database in DATABASE_URL.
 *
 *   npm run import-cards                      show what would change
 *   npm run import-cards -- --apply           save a backup, then make the changes
 *   npm run import-cards -- --apply <file>    load another file, such as a backup
 *
 * Everything happens in one transaction, so it all works or nothing changes. Cards keep their
 * id and picture, so nobody's wallet is affected. Cards missing from the file are left alone.
 */
const { randomUUID } = require('crypto');
const fs = require('fs');
const path = require('path');
const { generateBlobUrl } = require('./blobUrlGenerator');

const DATA_FILE = path.join(__dirname, '../data/Chase_AE_BOFA_C1.json');
const BACKUPS = path.join(__dirname, '../backups');
const REWARD_FIELDS = ['category', 'multiplier', 'reward_type', 'cap', 'portal_only', 'start_date', 'end_date', 'notes'];

const keyOf = (card) => `${card.name}|${card.issuer}`.trim().toLowerCase();

const cleanReward = (reward) => ({
  category: reward.category.trim(),
  multiplier: Number(reward.multiplier),
  reward_type: reward.reward_type?.trim() || 'fixed',
  cap: reward.cap === null || reward.cap === undefined ? null : Number(reward.cap),
  portal_only: Boolean(reward.portal_only),
  start_date: reward.start_date || null,
  end_date: reward.end_date || null,
  notes: reward.notes?.trim() || null,
});

function checkCards(cards) {
  const seen = new Set();
  for (const card of cards) {
    if (!card.name?.trim() || !card.issuer?.trim() || !Array.isArray(card.rewards)) {
      throw new Error(`Not a complete card: ${card.name || JSON.stringify(card).slice(0, 80)}`);
    }
    if (seen.has(keyOf(card))) throw new Error(`Listed twice: ${card.name}`);
    seen.add(keyOf(card));
    const bad = card.rewards.find((r) => !r.category?.trim() || !Number.isFinite(Number(r.multiplier)));
    if (bad) throw new Error(`${card.name} has an incomplete reward: ${JSON.stringify(bad)}`);
  }
}

/** Every card in the database, in the same shape as the data file. */
async function readCards(client) {
  const { rows: cards } = await client.query('SELECT id, name, issuer, network, annual_fee, image_url FROM cards ORDER BY name');
  const { rows: rewards } = await client.query(
    `SELECT card_id, category, multiplier, reward_type, cap, portal_only,
            start_date::text AS start_date, end_date::text AS end_date, notes
     FROM card_rewards`
  );
  return cards.map((card) => ({
    ...card,
    rewards: rewards.filter((r) => r.card_id === card.id).map(cleanReward),
  }));
}

const signature = (rewards) => rewards.map((r) => JSON.stringify(REWARD_FIELDS.map((f) => r[f]))).sort().join('\n');

/** Returns what changed, or would change when `apply` is false. `client` must be one connection. */
async function importCards(client, cards, { apply = false, onBackup = () => {} } = {}) {
  checkCards(cards);
  await client.query('BEGIN');
  try {
    const current = await readCards(client);
    const { rows: twice } = await client.query(
      'SELECT user_id FROM user_cards GROUP BY user_id, card_id HAVING COUNT(*) > 1'
    );
    const summary = {
      added: [], fees: [], rewards: [], unchanged: 0, duplicateWalletCards: twice.length,
      onlyInDatabase: current.filter((c) => !cards.some((n) => keyOf(n) === keyOf(c))).map((c) => c.name),
    };
    if (apply) {
      if (twice.length) throw new Error(`${twice.length} wallet cards are saved twice. Remove the extras first.`);
      onBackup(current);
      await client.query(
        'CREATE UNIQUE INDEX IF NOT EXISTS user_cards_user_id_card_id_key ON user_cards(user_id, card_id)'
      );
    }

    for (const card of cards) {
      const matches = current.filter((c) => keyOf(c) === keyOf(card));
      if (matches.length > 1) throw new Error(`The database has ${matches.length} cards called ${card.name}`);
      const existing = matches[0];
      const rewards = card.rewards.map(cleanReward);
      const fee = Number(card.annual_fee) || 0;
      const newFee = existing && existing.annual_fee !== fee;
      const newRewards = !existing || signature(existing.rewards) !== signature(rewards);

      if (!existing) summary.added.push(card.name);
      else if (newFee) summary.fees.push(`${card.name}: $${existing.annual_fee} to $${fee}`);
      if (existing && newRewards) summary.rewards.push(card.name);
      if (existing && !newFee && !newRewards) summary.unchanged += 1;
      if (!apply) continue;

      let id = existing?.id;
      if (!existing) {
        id = randomUUID();
        await client.query(
          'INSERT INTO cards (id, name, issuer, network, annual_fee, image_url) VALUES ($1, $2, $3, $4, $5, $6)',
          [id, card.name.trim(), card.issuer.trim(), card.network?.trim() || null, fee, generateBlobUrl(card.name, card.issuer)]
        );
      } else if (newFee) {
        await client.query('UPDATE cards SET annual_fee = $1 WHERE id = $2', [fee, id]);
      }
      if (!newRewards) continue;
      await client.query('DELETE FROM card_rewards WHERE card_id = $1', [id]);
      for (const reward of rewards) {
        // Dates stay as text, so the computer's time zone can't move them by a day
        await client.query(
          `INSERT INTO card_rewards (id, card_id, ${REWARD_FIELDS.join(', ')})
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [randomUUID(), id, ...REWARD_FIELDS.map((field) => reward[field])]
        );
      }
    }
    await client.query(apply ? 'COMMIT' : 'ROLLBACK');
    return summary;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  }
}

async function main() {
  const args = process.argv.slice(2);
  const apply = args.includes('--apply');
  const file = args.find((arg) => !arg.startsWith('--')) || DATA_FILE;
  const cards = JSON.parse(fs.readFileSync(file, 'utf8'));

  const pool = require('../lib/db');
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set. Add it to backend/.env.');
  const client = await pool.connect();
  try {
    const summary = await importCards(client, cards, {
      apply,
      onBackup: (current) => {
        fs.mkdirSync(BACKUPS, { recursive: true });
        const backup = path.join(BACKUPS, `cards-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
        fs.writeFileSync(backup, JSON.stringify(current, null, 2));
        console.log(`Backup saved: ${backup}`);
      },
    });
    console.log(JSON.stringify(summary, null, 2));
    console.log(apply ? 'Done.' : 'Nothing was changed. Add --apply to make these changes.');
  } finally {
    client.release();
    await pool.end();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { importCards, readCards };
