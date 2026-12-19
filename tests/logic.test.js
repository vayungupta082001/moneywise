// npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { daysBetween, parseKey, lastNDaysRange, addDays } from '../src/lib/dates.js';
import { parseRupees } from '../src/lib/money.js';
import { validateEntry, validateGoal } from '../src/lib/validate.js';
import { totals, spendByCategory, goalStatus, buildAlerts, noSpendStreak, sortNewestFirst, filterEntries } from '../src/lib/finance.js';

const T = '2026-12-19';
const e = (date, type, category, rupees, note = '', createdAt = 0) => ({ id: `${date}${category}${rupees}${createdAt}`, date, type, category, amount: rupees * 100, note, createdAt });

test('impossible and future dates are rejected', () => {
  assert.equal(parseKey('2026-02-30'), null);
  assert.equal(parseKey('2025-13-01'), null);
  assert.ok(parseKey('2024-02-29'));
  const base = { type: 'out', category: 'food', amount: '10' };
  assert.ok(validateEntry({ ...base, date: '2026-12-20' }, T).errors.date);
  assert.ok(validateEntry({ ...base, date: '2026-02-30' }, T).errors.date);
  assert.ok(validateEntry({ ...base, date: '' }, T).errors.date);
  assert.equal(validateEntry({ ...base, date: T }, T).ok, true);
});

test('amount validation', () => {
  const base = { date: T, type: 'out', category: 'food' };
  for (const bad of ['', '-5', '0', '0.00', 'abc', '1e3', '10.555', '   '])
    assert.ok(validateEntry({ ...base, amount: bad }, T).errors.amount, `should reject "${bad}"`);
  assert.equal(parseRupees('99.5'), 9950);
  assert.equal(parseRupees('1,500'), 150000);
  assert.equal(validateEntry({ ...base, amount: '45.50' }, T).value.amount, 4550);
});

test('category must match money in/out', () => {
  assert.ok(validateEntry({ date: T, type: 'in', category: 'food', amount: '5' }, T).errors.category);
  assert.ok(validateEntry({ date: T, type: 'out', category: '', amount: '5' }, T).errors.category);
});

test('goal must be in the future', () => {
  assert.ok(validateGoal({ name: 'X', target: '100', date: T }, T).errors.date);
  assert.equal(validateGoal({ name: 'X', target: '100', date: '2027-01-08' }, T).ok, true);
});

test('totals and balance use integer paise (no float drift)', () => {
  const list = [e(T, 'in', 'pocket', 0.1), e(T, 'in', 'pocket', 0.2)].map((x) => ({ ...x, amount: Math.round(x.amount) }));
  assert.equal(totals(list).received, 30);
});

test('example from the brief: Save ₹55 a day for 20 days', () => {
  const entries = [e('2026-12-01', 'in', 'pocket', 1000), e('2026-12-02', 'out', 'food', 100)]; // balance 900
  const goal = { name: 'Headphones', target: 2000 * 100, date: addDays(T, 20) };
  const gs = goalStatus(goal, entries, T);
  assert.equal(gs.daysLeft, 20);
  assert.equal(gs.remaining, 1100 * 100);
  assert.equal(gs.perDay, 55 * 100);
  const alert = buildAlerts({ entries, goal, budget: null }, T).find((a) => a.id === 'goal');
  assert.match(alert.text, /Save ₹55 a day to reach your goal in 20 days\./);
});

test('example from the brief: Snacks are 45% of your spending', () => {
  const entries = [e(T, 'out', 'food', 45), e(T, 'out', 'travel', 30), e(T, 'out', 'books', 25)];
  const { rows } = spendByCategory(entries);
  assert.equal(Math.round(rows[0].share * 100), 45);
  const alert = buildAlerts({ entries, goal: null, budget: null }, T).find((a) => a.id === 'share');
  assert.equal(alert.text, 'Snacks are 45% of your spending.');
});

test('"this week" = today and the 6 days before', () => {
  assert.deepEqual(lastNDaysRange(7, T), { from: '2026-12-13', to: T });
});

test('days between is calendar-correct across months/years', () => {
  assert.equal(daysBetween('2026-12-19', '2027-01-31'), 43);
  assert.equal(daysBetween('2028-02-28', '2028-03-01'), 2); // leap year
});

test('newest first, same-day by creation time', () => {
  const list = sortNewestFirst([e('2026-12-01', 'out', 'food', 1, '', 1), e(T, 'out', 'food', 2, '', 1), e(T, 'out', 'food', 3, '', 2)]);
  assert.deepEqual(list.map((x) => x.amount / 100), [3, 2, 1]);
});

test('filter by category, date range and search', () => {
  const list = [e('2026-12-01', 'out', 'food', 10, 'Samosa'), e('2026-12-15', 'out', 'travel', 20, 'Bus'), e(T, 'in', 'pocket', 500)];
  assert.equal(filterEntries(list, { category: 'travel' }).length, 1);
  assert.equal(filterEntries(list, { from: '2026-12-10', to: T }).length, 2);
  assert.equal(filterEntries(list, { search: 'samo' }).length, 1);
});

test('no-spend streak and inactivity alert', () => {
  const entries = [e('2026-12-10', 'in', 'pocket', 100), e('2026-12-14', 'out', 'food', 10)];
  assert.equal(noSpendStreak(entries, T).current, 5);
  assert.ok(buildAlerts({ entries, goal: null, budget: null }, T).some((a) => a.id === 'idle'));
});
