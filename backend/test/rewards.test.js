const { test } = require('node:test');
const assert = require('node:assert/strict');
require('./support/localDb');
const RewardCalculator = require('../services/rewardCalculator');
const { isActive, bestRate, rewardsInEffect, activateBy, cleanCardSettings } = require('../services/rewardRules');
const CategoryService = require('../services/categoryService');
const { findStores } = require('../services/stores');
const { cleanSettings, valueCard, describePrograms } = require('../services/pointPrograms');

const calculator = new RewardCalculator();
const day = new Date('2026-06-15T18:00:00Z');
const card = (...rewards) => ({ id: 'x', rewards });

test('reward dates include their first and last day', () => {
  const reward = { start_date: '2026-06-15', end_date: '2026-06-15' };
  assert.equal(isActive(reward, day), true);
  assert.equal(isActive(reward, new Date('2026-06-16T00:00:00Z')), false);
  assert.equal(isActive(reward, new Date('2026-06-14T23:00:00Z')), false);
});

test('a flat-rate card counts in every category', () => {
  assert.equal(bestRate([{ category: 'All', multiplier: 2 }], 'Dining'), 2);
});

test('expired rewards are ignored', async () => {
  const result = await calculator.calculateReward(
    card({ category: 'Dining', multiplier: 5, end_date: '2025-12-31' }, { category: 'All', multiplier: 1.5 }),
    'Dining', 100, { date: day }
  );
  assert.equal(result.effectiveRate, 1.5);
  assert.equal(result.rewardValue, '1.50');
});

test('spending above a cap earns the base rate', async () => {
  const result = await calculator.calculateReward(
    card({ category: 'Grocery', multiplier: 6, cap: 1000 }, { category: 'All', multiplier: 1 }),
    'Grocery', 2000, { date: day }
  );
  assert.equal(result.effectiveRate, 3.5);
  assert.equal(result.rewardValue, '70.00');
});

test('a cap that is used up falls back to the flat rate', () => {
  assert.equal(calculator.effectiveRate({ multiplier: 5, cap: 1500 }, 1500, 50, 1.5), 1.5);
});

test('cap periods come from the notes', () => {
  const start = (notes) => calculator.getCapPeriod({ notes }, day).startDate.getUTCMonth();
  assert.equal(start('up to $500 per month'), 5);
  assert.equal(start('rotating quarterly categories'), 3);
  assert.equal(start(null), 0);
});

test('merchant names only match whole words', () => {
  const service = new CategoryService();
  assert.notEqual(service.enhancedKeywordMatch('bartender tip').category, 'Transit');
  assert.equal(service.enhancedKeywordMatch('BART ticket').category, 'Transit');
  assert.equal(service.enhancedKeywordMatch("McDonald's drive-thru").category, 'Dining');
});

test('a cached category keeps the method that found it', async () => {
  const service = new CategoryService();
  const first = await service.categorize('Netflix subscription');
  const second = await service.categorize('Netflix subscription');
  assert.equal(second.cached, true);
  assert.equal(second.source, first.source);
});

test('travel portal rates are reported beside the direct rate, not instead of it', async () => {
  const result = await calculator.calculateReward(
    card({ category: 'Travel', multiplier: 8, portal_only: true }, { category: 'Travel', multiplier: 4 }),
    'Travel', 100, { date: day, centsPerPoint: 1.5 }
  );
  assert.equal(result.effectiveRate, 4);
  assert.equal(result.percentBack, 6);
  assert.equal(result.rewardValue, '6.00');
  assert.equal(result.portal.rewardValue, '12.00');
});

test('points are worth what they are redeemed for', () => {
  const worth = (name, held, settings = {}) =>
    valueCard({ name }, [name, ...held], cleanSettings(settings)).centsPerPoint;
  const reserve = 'Chase Sapphire Reserve';
  const preferred = 'Chase Sapphire Preferred';

  assert.equal(worth('Blue Cash Preferred Card', []), 1);
  // 1 cent until the user picks a transfer partner
  assert.equal(worth(preferred, []), 1);
  assert.equal(worth(reserve, []), 1);
  assert.equal(worth('American Express Gold Card', []), 1);
  assert.equal(worth('Capital One Venture Rewards', []), 1);
  assert.equal(worth(reserve, [], { redeem: { chase: 'southwest' } }), 1.2);
  assert.equal(worth(preferred, [], { redeem: { chase: 'custom' } }), 1);
  // Best listed option: Aeroplan at 1.4
  const best = { redeem: { chase: 'best', capitalone: 'best' } };
  assert.equal(worth(preferred, [], best), 1.4);
  assert.equal(worth(preferred, [], { redeem: { chase: 'cash' } }), 1);
  assert.equal(worth(preferred, [], { redeem: { chase: 'custom' }, values: { 'chase.custom': 2 } }), 2);
  // Raising one partner raises the best value with it
  assert.equal(worth(preferred, [], { ...best, values: { 'united.typical': 1.9 } }), 1.9);

  // A partner's points keep their own value, times the transfer ratio
  assert.equal(worth(preferred, [], { redeem: { chase: 'united' }, values: { 'united.typical': 3 } }), 3);
  assert.equal(worth(preferred, [], { redeem: { chase: 'hyatt' } }), 1.05);
  assert.equal(worth(reserve, [], { redeem: { chase: 'hyatt' } }), 1.4);

  // Freedom and Savor earn cash back unless held with a card that turns it into points
  const southwest = { redeem: { chase: 'southwest' } };
  assert.equal(worth('Chase Freedom Unlimited', [], southwest), 1);
  assert.equal(worth('Chase Freedom Unlimited', [reserve]), 1);
  assert.equal(worth('Chase Freedom Unlimited', [reserve], southwest), 1.2);
  assert.equal(worth('Chase Freedom Unlimited', [preferred], southwest), 1.2);
  assert.equal(worth('Capital One Savor Rewards', [], best), 1);
  assert.equal(worth('Capital One Savor Rewards', ['Capital One VentureOne Rewards'], best), 1.4);
  assert.equal(worth('Capital One Savor Rewards', ['Capital One Venture Rewards'], { redeem: { capitalone: 'cash' } }), 1);
});

test('bank points default to 1 cent, and best value is the highest option listed', () => {
  const settings = cleanSettings(null);
  for (const { kind, selected, options } of describePrograms(settings, [])) {
    if (kind !== 'bank') continue;
    const cents = (id) => options.find((option) => option.id === id)?.centsPerPoint;
    assert.equal(cents(selected), 1);
    if (options.length < 2) continue;
    const real = options.filter((option) => !['best', 'custom'].includes(option.id));
    assert.equal(cents('best'), Math.max(...real.map((option) => option.centsPerPoint)));
  }
});

test('Wells Fargo points and Choice points have their own values', () => {
  const value = (name, redeem = {}) => valueCard({ id: 'x', name }, [name], cleanSettings({ redeem })).centsPerPoint;
  assert.equal(value('Choice Privileges Select Mastercard'), 0.6);
  assert.equal(value('Wells Fargo Autograph'), 1);
  assert.equal(value('Wells Fargo Autograph Journey', { wellsfargo: 'choice' }), 1.2);
  assert.equal(value('Wells Fargo Active Cash', { wellsfargo: 'choice' }), 1);
  const paired = valueCard({ id: 'x', name: 'Wells Fargo Active Cash' }, ['Wells Fargo Autograph'], cleanSettings({ redeem: { wellsfargo: 'choice' } }));
  assert.equal(paired.centsPerPoint, 1.2);
});

test("a card's own points value wins over its program's", () => {
  const gold = { id: 'gold', name: 'American Express Gold Card' };
  const platinum = { id: 'platinum', name: 'The Platinum Card' };
  const value = (card, cards) =>
    valueCard(card, [gold.name, platinum.name], cleanSettings({ redeem: { amex: 'cash' }, cards })).centsPerPoint;

  assert.equal(value(gold, { gold: { option: 'delta' } }), 1.1);
  assert.equal(value(gold, { gold: { option: 'custom', cents: 1.85 } }), 1.85);
  assert.equal(value(platinum, { gold: { option: 'delta' } }), 0.6);
  assert.equal(value(gold, { gold: { option: 'hyatt' } }), 0.6);
  assert.equal(value(gold, { gold: { option: 'custom', cents: -3 } }), 0.6);
});

test('unusable points settings are ignored', () => {
  assert.deepEqual(
    cleanSettings({
      redeem: { chase: 'nowhere', constructor: 'typical', amex: 'delta' },
      values: { 'chase.custom': -1, 'amex.custom': '2', 'amex.best': 9, 'chase.united': 3, 'delta.typical': 1.5 },
    }),
    { redeem: { amex: 'delta' }, values: { 'delta.typical': 1.5 }, cards: {} }
  );
  assert.deepEqual(cleanSettings(null), { redeem: {}, values: {}, cards: {} });
});

test('a narrower travel rate wins over the general one, even when it is lower', () => {
  const rewards = [{ category: 'Travel', multiplier: 3 }, { category: 'Flights', multiplier: 2 }];
  assert.equal(bestRate(rewards, 'Flights'), 2);
  assert.equal(bestRate(rewards, 'Hotels'), 3);
  assert.equal(bestRate(rewards, 'Travel'), 3);
  assert.equal(bestRate([{ category: 'Hotels', multiplier: 5 }], 'Travel'), 1);
});

test('store rates only count at that store', async () => {
  const amazonCard = card({ category: 'Amazon', multiplier: 5 }, { category: 'All', multiplier: 1 });
  const rate = async (description) =>
    (await calculator.calculateReward(amazonCard, 'Online', 100, { stores: findStores(description) })).effectiveRate;
  assert.equal(await rate('Amazon order'), 5);
  assert.equal(await rate('New shoes online'), 1);
  assert.deepEqual(findStores('Travel around the United States'), []);
  assert.deepEqual(findStores('Uber Eats'), ['Uber Eats']);
  assert.deepEqual(findStores('Comfort Inn in Denver'), ['Choice Hotels']);
  assert.deepEqual(findStores('Verizon phone bill'), ['Phone plans']);
  assert.deepEqual(findStores("Paint from Lowe's"), ['Home improvement']);
  assert.deepEqual(findStores('phone case'), []);
});

test('rotating categories pay only in their quarter and once activated', () => {
  const flex = card(
    { category: 'Gas', multiplier: 5, reward_type: 'rotating', start_date: '2026-04-01', end_date: '2026-06-30' },
    { category: 'Dining', multiplier: 5, reward_type: 'rotating', start_date: '2026-07-01', end_date: '2026-09-30' },
    { category: 'All', multiplier: 1 }
  );
  const settings = { activated: ['x:2026-04-01', 'x:2026-07-01'] };
  const rate = (category, options, date = day) => bestRate(rewardsInEffect(flex, options, date), category);
  assert.equal(rate('Gas'), 1);
  assert.equal(rate('Gas', settings), 5);
  assert.equal(rate('Dining', settings), 1);
  assert.equal(rate('Dining', settings, new Date('2026-07-01T00:00:00Z')), 5);
});

test('a choose-your-own card pays its bonus in one category', () => {
  const choice = (category) => ({ category, multiplier: 3, reward_type: 'choice' });
  const custom = card(choice('Gas'), choice('Travel'));
  const rate = (category, settings) => bestRate(rewardsInEffect(custom, settings, day), category);
  assert.equal(rate('Gas'), 3);
  assert.equal(rate('Gas', { choices: { x: 'Travel' } }), 1);
  assert.equal(rate('Flights', { choices: { x: 'Travel' } }), 3);
  assert.equal(rate('Gas', { choices: { x: 'Yachts' } }), 3);

  // The default doesn't depend on the order the database returns rewards in
  const shuffled = card(choice('Travel'), choice('Gas'));
  assert.deepEqual(rewardsInEffect(shuffled).map((r) => r.category), ['Gas']);
});

test('activation deadlines come from the notes, and odd settings are ignored', () => {
  assert.equal(activateBy({ notes: 'First $1,500. Activate by March 14, 2027' }), '2027-03-14');
  assert.equal(activateBy({ notes: 'Activation opens March 15, 2027' }), null);
  assert.deepEqual(cleanCardSettings({ activated: 'x', choices: { a: 1, b: 'Gas' } }), { activated: [], choices: { b: 'Gas' } });
  assert.deepEqual(cleanCardSettings(null), { activated: [], choices: {} });
});

test('purchases land in the narrowest category', () => {
  const service = new CategoryService();
  const category = (text) => service.enhancedKeywordMatch(text).category;
  assert.equal(category('Flight to Los Angeles'), 'Flights');
  assert.equal(category('Booking a hotel in NYC'), 'Hotels');
  assert.equal(category('Rental car'), 'Travel');
  assert.equal(category('Uber to the airport'), 'Transit');
  assert.equal(category('Uber Eats'), 'Dining');
  assert.equal(category('Netflix subscription'), 'Streaming');
  assert.equal(service.narrow({ category: 'Travel', source: 'openai' }, 'Hilton in Austin').category, 'Hotels');
});
