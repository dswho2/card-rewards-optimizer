const { test } = require('node:test');
const assert = require('node:assert/strict');
require('./support/localDb');
const RewardCalculator = require('../services/rewardCalculator');
const { isActive, bestRate } = require('../services/rewardRules');
const CategoryService = require('../services/categoryService');
const { cleanSettings, valueCard } = require('../services/pointPrograms');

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
  assert.equal(bestRate([{ category: 'All', multiplier: 2 }], 'Dining', day), 2);
});

test('expired rewards are ignored', async () => {
  const result = await calculator.calculateReward(
    card({ category: 'Dining', multiplier: 5, end_date: '2025-12-31' }, { category: 'All', multiplier: 1.5 }),
    'Dining', 100, day
  );
  assert.equal(result.effectiveRate, 1.5);
  assert.equal(result.rewardValue, '1.50');
});

test('spending above a cap earns the base rate', async () => {
  const result = await calculator.calculateReward(
    card({ category: 'Grocery', multiplier: 6, cap: 1000 }, { category: 'All', multiplier: 1 }),
    'Grocery', 2000, day
  );
  assert.equal(result.effectiveRate, 3.5);
  assert.equal(result.rewardValue, '70.00');
});

test('a cap that is used up falls back to the flat rate', () => {
  assert.equal(calculator.effectiveRate({ multiplier: 5, cap: 1500 }, 1500, 50, 1.5), 1.5);
});

test('cap periods come from the notes', () => {
  const start = (notes) => calculator.getCapPeriod({ notes }, day).startDate.getMonth();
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
    'Travel', 100, day, null, 1.5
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
  assert.equal(worth(preferred, []), 1.7);
  assert.equal(worth(preferred, [], { redeem: { chase: 'cash' } }), 1);
  assert.equal(worth(preferred, [], { values: { 'chase.typical': 2 } }), 2);

  // A partner's points keep their own value, times the transfer ratio
  assert.equal(worth(preferred, [], { redeem: { chase: 'united' }, values: { 'united.typical': 3 } }), 3);
  assert.equal(worth(preferred, [], { redeem: { chase: 'hyatt' } }), 1.05);
  assert.equal(worth(reserve, [], { redeem: { chase: 'hyatt' } }), 1.4);

  // Freedom and Savor earn cash back unless held with a card that turns it into points
  assert.equal(worth('Chase Freedom Flex', []), 1);
  assert.equal(worth('Chase Freedom Flex', [preferred]), 1.7);
  assert.equal(worth('Capital One Savor Rewards', ['Capital One Venture Rewards'], { redeem: { capitalone: 'cash' } }), 1);
});

test('unusable points settings are ignored', () => {
  assert.deepEqual(
    cleanSettings({
      redeem: { chase: 'nowhere', constructor: 'typical', amex: 'delta' },
      values: { 'chase.typical': -1, 'amex.typical': '2', 'chase.united': 3, 'delta.typical': 1.5 },
    }),
    { redeem: { amex: 'delta' }, values: { 'delta.typical': 1.5 } }
  );
  assert.deepEqual(cleanSettings(null), { redeem: {}, values: {} });
});
