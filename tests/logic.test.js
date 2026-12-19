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

import { badges, levelInfo, nextBadge } from '../src/lib/badges.js';
import { dailyCheckIn, isReminderDue } from '../src/lib/notifications.js';

test('badges and levels', () => {
  const entries = [e('2026-12-17', 'in', 'pocket', 1500, 'Pocket money'), e('2026-12-18', 'out', 'food', 50), e(T, 'out', 'food', 20)];
  const list = badges({ entries, goal: null, budget: null }, T);
  const earned = list.filter((b) => b.earned).map((b) => b.id);
  assert.ok(earned.includes('first'));
  assert.ok(earned.includes('streak3'));
  assert.ok(earned.includes('k1'));
  assert.ok(!earned.includes('goalset'));
  const info = levelInfo(list);
  assert.equal(info.xp, 10 + 20 + 30);
  assert.equal(info.level.name, 'Saver');
  assert.ok(nextBadge(list));
});

test('daily check-in mentions the goal target and a missed day', () => {
  const entries = [e('2026-12-01', 'in', 'pocket', 1000), e('2026-12-02', 'out', 'food', 100)];
  const goal = { name: 'Headphones', target: 200000, date: addDays(T, 20) };
  const note = dailyCheckIn({ entries, goal, budget: null }, T);
  assert.match(note.text, /Save ₹55 today for Headphones \(20 days left\)/);
  assert.match(note.text, /Nothing logged yesterday/);
});

test('browser reminder fires once, after the chosen time', () => {
  const r = { enabled: true, push: true, time: '20:00' };
  assert.equal(isReminderDue(r, '', new Date(2026, 11, 19, 19, 59)), false);
  assert.equal(isReminderDue(r, '', new Date(2026, 11, 19, 20, 1)), true);
  assert.equal(isReminderDue(r, '2026-12-19', new Date(2026, 11, 19, 21, 0)), false);
  assert.equal(isReminderDue({ ...r, push: false }, '', new Date(2026, 11, 19, 21, 0)), false);
});

import { debtStatus, debtSummary, byPerson, validateDebt, validatePayment, dueReminders } from '../src/lib/debts.js';

const debt = (person, direction, rupees, extra = {}) => ({
  id: person + rupees, person, direction, amount: rupees * 100, date: '2026-12-01', due: '', note: '', settled: false, payments: [], createdAt: 0, ...extra,
});

test('debt status with part payments and due dates', () => {
  const d = debt('Rohan', 'lent', 200, { due: '2026-12-17', payments: [{ id: 'p', amount: 5000, date: '2026-12-10' }] });
  const s = debtStatus(d, T);
  assert.equal(s.paid, 5000);
  assert.equal(s.remaining, 15000);
  assert.equal(s.overdue, true);
  assert.equal(s.daysToDue, -2);
  assert.equal(debtStatus({ ...d, payments: [{ id: 'q', amount: 20000, date: T }] }, T).settled, true);
});

test('summary and per-person net', () => {
  const list = [debt('Rohan', 'lent', 200), debt('rohan', 'borrowed', 50), debt('Shop', 'borrowed', 40), debt('Ananya', 'lent', 100, { settled: true })];
  const s = debtSummary(list, T);
  assert.equal(s.owedToMe, 20000);
  assert.equal(s.iOwe, 9000);
  assert.equal(s.open, 3);
  const people = byPerson(list, T);
  assert.equal(people[0].person, 'Rohan');
  assert.equal(people[0].net, 15000);
});

test('debt validation', () => {
  const ok = { person: 'Rohan', direction: 'lent', amount: '200', date: T, due: '' };
  assert.equal(validateDebt(ok, T).ok, true);
  assert.ok(validateDebt({ ...ok, person: '  ' }, T).errors.person);
  assert.ok(validateDebt({ ...ok, due: '2026-12-10' }, T).errors.due);
  assert.ok(validateDebt({ ...ok, date: '2026-12-25' }, T).errors.date);
  assert.ok(validateDebt({ ...ok, amount: '100', minAmount: 15000 }, T).errors.amount);
  assert.equal(validatePayment('300', 20000).ok, false);
  assert.equal(validatePayment('150.5', 20000).value, 15050);
});

test('due reminders read naturally', () => {
  const r = dueReminders([debt('Rohan', 'lent', 200, { due: '2026-12-17' }), debt('Shop', 'borrowed', 40, { due: '2026-12-20' })], T);
  assert.equal(r[0].text, 'Rohan owes you ₹200, which was due 2 days ago.');
  assert.equal(r[1].text, 'You owe Shop ₹40, which is due tomorrow.');
});
