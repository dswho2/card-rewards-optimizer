const { test } = require('node:test');
const assert = require('node:assert/strict');
require('./support/localDb');
const RewardCalculator = require('../services/rewardCalculator');
const { isActive, bestRate } = require('../services/rewardRules');
const CategoryService = require('../services/categoryService');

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
