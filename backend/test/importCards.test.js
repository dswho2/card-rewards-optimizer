const test = require('node:test');
const assert = require('node:assert/strict');
const { pool, setup } = require('./support/localDb');
const { importCards, readCards } = require('../scripts/importCards');

const reward = { category: 'Dining', multiplier: 9, reward_type: 'rotating', cap: 1500, portal_only: false, start_date: '2027-01-01', end_date: '2027-03-31', notes: null };

test('importing card data', async () => {
  await setup();
  const before = await readCards(pool);
  const [first, second] = before;
  const { rows: [user] } = await pool.query("INSERT INTO users (username, hashed_password) VALUES ('a', 'b') RETURNING id");
  await pool.query('INSERT INTO user_cards (user_id, card_id) VALUES ($1, $2)', [user.id, first.id]);
  const file = [{ ...first, annual_fee: 1234, image_url: null, rewards: [reward] }, second];

  const preview = await importCards(pool, file);
  assert.equal(preview.rewards.length, 1);
  assert.equal(preview.unchanged, 1);
  assert.deepEqual(await readCards(pool), before, 'a preview changes nothing');

  let backup;
  await importCards(pool, file, { apply: true, onBackup: (cards) => { backup = cards; } });
  const changed = (await readCards(pool)).find((card) => card.id === first.id);
  assert.equal(changed.annual_fee, 1234);
  assert.equal(changed.image_url, first.image_url, 'the picture is kept');
  assert.deepEqual(changed.rewards, [reward], 'dates are exact');
  assert.equal((await pool.query('SELECT * FROM user_cards')).rows.length, 1, 'wallets are kept');

  await assert.rejects(importCards(pool, [{ ...first, annual_fee: 1, rewards: [{ category: 'Gas' }] }], { apply: true }));
  await importCards(pool, backup, { apply: true });
  const sorted = (cards) => cards.map((c) => ({ ...c, rewards: c.rewards.map((r) => JSON.stringify(r)).sort() }));
  assert.deepEqual(sorted(await readCards(pool)), sorted(before), 'a backup restores everything');
});
