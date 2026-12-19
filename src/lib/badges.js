import { addDays, inRange, monthRange, todayKey } from './dates.js';
import { goalStatus, noSpendStreak, totals } from './finance.js';
import { debtStatus } from './debts.js';

export const LEVELS = [
  { min: 0, name: 'Beginner', icon: '🌱' },
  { min: 50, name: 'Saver', icon: '🪙' },
  { min: 150, name: 'Smart Saver', icon: '💡' },
  { min: 300, name: 'Money Pro', icon: '🚀' },
  { min: 500, name: 'MoneyWise Master', icon: '👑' },
];

function loggingStreak(entries, today) {
  const days = new Set(entries.map((e) => e.date));
  let n = 0;
  let d = days.has(today) ? today : addDays(today, -1);
  while (days.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

const badge = (id, icon, label, xp, current, target, hint) => ({
  id, icon, label, xp, hint,
  current: Math.min(current, target),
  target,
  earned: current >= target,
});

export function badges({ entries, goal, budget, debts = [] }, today = todayKey()) {
  const gs = goalStatus(goal, entries, today);
  const pct = gs ? Math.floor(gs.progress * 100) : 0;
  const streak = noSpendStreak(entries, today);
  const logStreak = loggingStreak(entries, today);
  const loggedDays = new Set(entries.map((e) => e.date)).size;
  const notes = entries.filter((e) => e.note).length;
  const balance = totals(entries).balance;

  const prevEnd = addDays(monthRange(today).from, -1);
  const prevMonth = { from: monthRange(prevEnd).from, to: prevEnd };
  const prevHad = entries.some((e) => inRange(e.date, prevMonth));
  const keptBudget = !!budget && prevHad && totals(entries.filter((e) => inRange(e.date, prevMonth))).spent <= budget;

  const settledDebts = debts.filter((d) => debtStatus(d, today).settled).length;
  const allClear = debts.length > 0 && settledDebts === debts.length;

  return [
    badge('first', '✏️', 'First entry', 10, entries.length, 1, 'Add any entry'),
    badge('ten', '📒', '10 entries', 20, entries.length, 10, 'Log 10 entries'),
    badge('fifty', '📚', '50 entries', 40, entries.length, 50, 'Log 50 entries'),
    badge('notes', '📝', 'Note taker', 10, notes, 5, 'Add notes to 5 entries'),
    badge('days7', '🗓️', 'Logged on 7 days', 20, loggedDays, 7, 'Log on 7 different days'),
    badge('streak3', '⚡', '3-day logging streak', 20, logStreak, 3, 'Log 3 days in a row'),
    badge('streak7', '🌟', '7-day logging streak', 40, logStreak, 7, 'Log 7 days in a row'),
    badge('goalset', '🎯', 'Goal set', 10, goal ? 1 : 0, 1, 'Set a savings goal'),
    badge('g25', '🥉', '25% of goal', 20, pct, 25, 'Save 25% of your goal'),
    badge('g50', '🥈', 'Halfway there', 30, pct, 50, 'Save 50% of your goal'),
    badge('g100', '🏆', 'Goal reached', 60, pct, 100, 'Reach your goal'),
    badge('ns3', '🔥', '3 no-spend days', 20, streak.best, 3, '3 days in a row with no spending'),
    badge('ns7', '🧊', '7 no-spend days', 40, streak.best, 7, '7 days in a row with no spending'),
    badge('k1', '💰', '₹1,000 saved', 30, Math.max(0, balance), 100000, 'Have a balance of ₹1,000'),
    badge('budgetset', '🧮', 'Budget set', 10, budget ? 1 : 0, 1, 'Set a monthly budget'),
    badge('settle1', '🤝', 'First due settled', 10, settledDebts, 1, 'Settle a lent or borrowed amount'),
    badge('allclear', '🕊️', 'All dues clear', 30, allClear ? 1 : 0, 1, 'Settle every open due'),
    badge('budgetkept', '🛡️', 'Budget keeper', 40, keptBudget ? 1 : 0, 1, 'Stay under budget for a whole month'),
  ];
}

export function levelInfo(list) {
  const xp = list.filter((b) => b.earned).reduce((s, b) => s + b.xp, 0);
  let i = 0;
  while (i < LEVELS.length - 1 && xp >= LEVELS[i + 1].min) i++;
  const level = LEVELS[i];
  const next = LEVELS[i + 1] ?? null;
  const progress = next ? (xp - level.min) / (next.min - level.min) : 1;
  return { xp, level, levelNo: i + 1, next, progress };
}

// The unearned badge closest to being unlocked
export function nextBadge(list) {
  return list
    .filter((b) => !b.earned)
    .sort((a, b) => b.current / b.target - a.current / a.target)[0] ?? null;
}
