const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { pool, setup } = require('./support/localDb');
const request = require('supertest');
const app = require('../index');

const password = 'correct horse';
const auth = (token) => ({ Authorization: `Bearer ${token}` });
let cards;

const signUp = async (username) =>
  (await request(app).post('/api/signup').send({ username, password })).body.token;
const save = (token, name) =>
  request(app).post('/api/user-cards').set(auth(token)).send({ card_id: cards.find((c) => c.name === name).id });
const owned = async (token) => (await request(app).get('/api/user-cards').set(auth(token))).body.cards;

before(async () => {
  await setup();
  cards = (await request(app).get('/api/cards')).body.cards;
});
after(() => pool.end());

test('sign up signs you in; bad credentials are refused', async () => {
  const signup = await request(app).post('/api/signup').send({ username: 'ann', password });
  assert.equal(signup.status, 201);
  assert.ok(signup.body.token);

  const post = (path, body) => request(app).post(path).send(body);
  assert.equal((await post('/api/signup', { username: 'ann', password })).status, 409);
  assert.equal((await post('/api/signup', { username: 'bob', password: 'short' })).status, 400);
  assert.equal((await post('/api/login', { username: 'ann', password })).status, 200);
  assert.equal((await post('/api/login', { username: 'ann', password: 'wrong' })).status, 401);
  assert.equal((await post('/api/login', { username: { a: 1 }, password })).status, 400);
});

test('expired or missing tokens get 401', async () => {
  assert.equal((await request(app).get('/api/user-cards')).status, 401);
  assert.equal((await request(app).get('/api/user-cards').set(auth('nonsense'))).status, 401);
});

test('cards can be added once, reordered and removed', async () => {
  const token = await signUp('cara');
  const names = cards.slice(0, 3).map((c) => c.name);
  for (const name of names) assert.equal((await save(token, name)).status, 200);
  assert.equal((await save(token, names[0])).status, 409);
  assert.deepEqual((await owned(token)).map((c) => c.name), names);

  const reversed = (await owned(token)).reverse().map((c, position) => ({ cardId: c.id, position }));
  const reorder = await request(app).put('/api/user-cards/reorder').set(auth(token)).send({ cardOrders: reversed });
  assert.equal(reorder.status, 200);
  assert.deepEqual((await owned(token)).map((c) => c.name), [...names].reverse());

  const remove = () => request(app).delete(`/api/user-cards/${reversed[0].cardId}`).set(auth(token));
  assert.equal((await remove()).status, 200);
  assert.equal((await remove()).status, 404);
  assert.deepEqual((await owned(token)).map((c) => c.position), [0, 1]);
});

test('unknown cards and malformed requests are rejected', async () => {
  const token = await signUp('dee');
  const add = (card_id) => request(app).post('/api/user-cards').set(auth(token)).send({ card_id });
  assert.equal((await add('nope')).status, 400);
  assert.equal((await add('00000000-0000-4000-8000-000000000000')).status, 404);
  const broken = await request(app).post('/api/login').set('Content-Type', 'application/json').send('{oops');
  assert.equal(broken.status, 400);
});

test('recommendations use the signed-in user, not a userId in the body', async () => {
  const token = await signUp('eve');
  await save(token, 'Chase Sapphire Preferred');
  const userId = JSON.parse(Buffer.from(token.split('.')[1], 'base64url')).id;
  const recommend = (headers = {}) =>
    request(app).post('/api/recommend-card').set(headers).send({ description: 'dinner', amount: 50, userId });

  const mine = (await recommend(auth(token))).body;
  assert.deepEqual(mine.recommendations.map((r) => r.cardName), ['Chase Sapphire Preferred']);
  assert.equal(mine.category, 'Dining');
  assert.equal(typeof mine.metadata.processingTime, 'number');

  const stranger = (await recommend({ Authorization: 'Bearer null' })).body;
  assert.ok(stranger.metadata.cardsAnalyzed > 1, 'signed-out requests get sample cards');
});

test('negative amounts are refused', async () => {
  const res = await request(app).post('/api/recommend-card').send({ description: 'dinner', amount: -5 });
  assert.equal(res.status, 400);
});

test('card search filters combine', async () => {
  const search = async (query) => (await request(app).get('/api/cards').query(query)).body.cards;
  assert.equal(cards.length, 51);
  const found = await search({ reward_category: 'Dining', min_multiplier: 3, annual_fee: '0' });
  assert.ok(found.length > 0 && found.length < cards.length);
  for (const card of found) {
    assert.equal(card.annual_fee, 0);
    assert.ok(card.rewards.some((r) => r.category === 'Dining' && r.multiplier >= 3));
  }
});

test('portfolio analysis finds gaps and skips owned cards', async () => {
  const token = await signUp('fay');
  await save(token, 'Chase Sapphire Preferred');
  const analyze = (body) => request(app).post('/api/cards/analyze-portfolio').set(auth(token)).send(body);

  const auto = (await analyze({ mode: 'auto' })).body;
  assert.ok(auto.gaps.length > 0);
  assert.equal(auto.summary.totalGaps, auto.gaps.length);
  for (const gap of auto.gaps) {
    assert.ok(gap.recommendations.length > 0);
    assert.ok(gap.recommendations.every((r) => r.cardName !== 'Chase Sapphire Preferred' && r.newRate > r.currentRate));
  }

  const dining = (await analyze({ mode: 'category', category: 'Dining' })).body;
  assert.equal(dining.userCurrentCards[0].cardName, 'Chase Sapphire Preferred');
  assert.equal((await analyze({ mode: 'category' })).status, 400);
});

test('a corrected category and points settings change the recommendation', async () => {
  const ask = async (body) =>
    (await request(app).post('/api/recommend-card').send({ description: 'dinner', amount: 100, ...body })).body;

  const dinner = await ask({});
  assert.equal(dinner.recommendations[0].cardName, 'American Express Gold Card');
  assert.equal(dinner.recommendations[0].rewardValue, '6.80');

  const asCash = await ask({ pointSettings: { redeem: { amex: 'cash' } } });
  assert.notEqual(asCash.recommendations[0].cardName, 'American Express Gold Card');

  assert.equal((await ask({ category: 'Gas' })).category, 'Gas');
  assert.equal((await request(app).post('/api/recommend-card').send({ description: 'x', category: 'Nope' })).status, 400);
});

test('point values cover every card and the sample wallet', async () => {
  const { body } = await request(app).post('/api/point-values').send({});
  assert.equal(Object.keys(body.cards).length, cards.length);
  assert.equal(body.sampleCardIds.length, 5);
  assert.ok(body.programs.find((p) => p.id === 'chase').options.every((o) => o.centsPerPoint > 0));
});

test('rotating categories count once the user says they are activated', async () => {
  const flex = cards.find((c) => c.name === 'Chase Freedom Flex');
  const ask = async (cardSettings) => {
    const { body } = await request(app).post('/api/recommend-card').send({
      description: 'groceries', amount: 100, date: '2027-01-15', cardSettings,
    });
    return body.recommendations.find((r) => r.cardId === flex.id);
  };

  const before = await ask();
  assert.equal(before.effectiveRate, 1);
  assert.equal(before.rotating.effectiveRate, 5);
  assert.equal(before.rotating.activateBy, '2027-03-14');

  const after = await ask({ activated: [before.rotating.quarter] });
  assert.equal(after.effectiveRate, 5);
  assert.equal(after.rotating, null);
});

test('naming the store brings in its card', async () => {
  const token = await signUp('gus');
  await save(token, 'The New United Quest Card');
  const rate = async (description) => (await request(app).post('/api/recommend-card').set(auth(token))
    .send({ description, amount: 100 })).body.recommendations[0].effectiveRate;
  assert.equal(await rate('United flight to Denver'), 4);
  assert.equal(await rate('Flight to Denver'), 2);
});

test('every reward uses a known category and a sensible rate', () => {
  const { STORES } = require('../services/stores');
  const known = new Set(['All', 'Dining', 'Grocery', 'Gas', 'Flights', 'Hotels', 'Travel', 'Transit', 'Streaming',
    'Entertainment', 'Online', 'Drugstores', ...Object.keys(STORES)]);
  for (const card of cards) {
    for (const reward of card.rewards) {
      assert.ok(known.has(reward.category), `${card.name}: ${reward.category}`);
      assert.ok(reward.multiplier >= 1 && reward.multiplier <= 10, `${card.name}: ${reward.multiplier}`);
    }
  }
});
