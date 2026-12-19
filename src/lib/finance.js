import { addDays, daysBetween, inRange, lastNDaysRange, monthRange, todayKey, formatDate, weekday } from './dates.js';
import { formatINR } from './money.js';
import { getCategory } from './categories.js';

export function sortNewestFirst(entries) {
  return [...entries].sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));
}

export function totals(entries) {
  let received = 0;
  let spent = 0;
  for (const e of entries) {
    if (e.type === 'in') received += e.amount;
    else spent += e.amount;
  }
  return { received, spent, balance: received - spent };
}

export function spendByCategory(entries) {
  const map = new Map();
  let total = 0;
  for (const e of entries) {
    if (e.type !== 'out') continue;
    map.set(e.category, (map.get(e.category) ?? 0) + e.amount);
    total += e.amount;
  }
  const rows = [...map.entries()]
    .map(([id, amount]) => ({ ...getCategory(id), amount, share: total ? amount / total : 0 }))
    .sort((a, b) => b.amount - a.amount);
  return { rows, total };
}

export function filterEntries(entries, { search = '', type = 'all', category = 'all', from = '', to = '' }) {
  const q = search.trim().toLowerCase();
  return entries.filter((e) => {
    if (type !== 'all' && e.type !== type) return false;
    if (category !== 'all' && e.category !== category) return false;
    if (!inRange(e.date, { from, to })) return false;
    if (q) {
      const hay = `${e.note} ${getCategory(e.category).label} ${e.amount / 100}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

// Savings = current balance. Daily amount is rounded up to whole rupees.
export function goalStatus(goal, entries, today = todayKey()) {
  if (!goal) return null;
  const { balance } = totals(entries);
  const saved = Math.max(0, balance);
  const remaining = Math.max(0, goal.target - saved);
  const daysLeft = daysBetween(today, goal.date); // 0 = due today, negative = passed
  const progress = goal.target ? Math.min(1, saved / goal.target) : 0;
  const perDay = daysLeft > 0 && remaining > 0 ? Math.ceil(remaining / daysLeft / 100) * 100 : 0;

  let pace = null;
  if (entries.length) {
    const first = entries.reduce((m, e) => (e.date < m ? e.date : m), today);
    const span = Math.min(14, daysBetween(first, today) + 1);
    if (span >= 3) {
      const range = lastNDaysRange(span, today);
      const net = totals(entries.filter((e) => inRange(e.date, range))).balance;
      const perDayNet = net / span;
      const projected = saved + Math.max(0, daysLeft) * perDayNet;
      pace = { perDayNet, projected, onTrack: projected >= goal.target, span };
    }
  }

  return { saved, remaining, daysLeft, progress, perDay, reached: remaining === 0, pace };
}

export function noSpendStreak(entries, today = todayKey()) {
  if (!entries.length) return { current: 0, best: 0 };
  const spendDays = new Set(entries.filter((e) => e.type === 'out').map((e) => e.date));
  const first = entries.reduce((m, e) => (e.date < m ? e.date : m), today);
  const totalDays = daysBetween(first, today) + 1;
  let current = 0;
  for (let i = 0; i < totalDays; i++) {
    if (spendDays.has(addDays(today, -i))) break;
    current++;
  }
  let best = 0;
  let run = 0;
  for (let i = 0; i < totalDays; i++) {
    if (spendDays.has(addDays(first, i))) run = 0;
    else best = Math.max(best, ++run);
  }
  return { current, best };
}

export function budgetStatus(budget, entries, today = todayKey()) {
  if (!budget) return null;
  const range = monthRange(today);
  const spent = totals(entries.filter((e) => inRange(e.date, range))).spent;
  const daysLeft = daysBetween(today, range.to) + 1; // including today
  const left = budget - spent;
  return { budget, spent, left, ratio: spent / budget, daysLeft, perDay: left > 0 ? Math.floor(left / daysLeft) : 0 };
}

const pct = (x) => `${Math.round(x * 100)}%`;

// Alerts are recalculated on every render, so they always match the data.
export function buildAlerts({ entries, goal, budget }, today = todayKey()) {
  const alerts = [];
  if (!entries.length) {
    alerts.push({ id: 'empty', tone: 'info', icon: '👋', text: 'Add your first entry: your pocket money, or something you bought today.' });
    if (!goal) alerts.push({ id: 'nogoal', tone: 'info', icon: '🎯', text: 'Set a savings goal to see how much to save each day.' });
    return alerts;
  }

  const { balance } = totals(entries);
  const gs = goalStatus(goal, entries, today);

  if (gs) {
    if (gs.reached) {
      alerts.push({ id: 'goal', tone: 'good', icon: '🎉', text: `You've reached your ${goal.name} goal of ${formatINR(goal.target)}! Don't spend it by accident.` });
    } else if (gs.daysLeft > 0) {
      const dayWord = gs.daysLeft === 1 ? 'day' : 'days';
      alerts.push({
        id: 'goal',
        tone: 'info',
        icon: '🎯',
        text: `Save ${formatINR(gs.perDay, { whole: true })} a day to reach your goal in ${gs.daysLeft} ${dayWord}.`,
        sub: `${formatINR(gs.remaining)} still needed for ${goal.name} by ${formatDate(goal.date)}.`,
      });
      if (gs.pace) {
        if (gs.pace.onTrack)
          alerts.push({ id: 'pace', tone: 'good', icon: '📈', text: `On track: at your recent pace you'll have about ${formatINR(Math.round(gs.pace.projected / 100) * 100, { whole: true })} by ${formatDate(goal.date, { short: true })}.` });
        else {
          const shortBy = goal.target - Math.max(0, gs.pace.projected);
          alerts.push({
            id: 'pace',
            tone: 'warn',
            icon: '🐢',
            text: gs.pace.perDayNet <= 0
              ? `Your balance has gone down over the last ${gs.pace.span} days. At this pace you won't reach ${goal.name}.`
              : `At your recent pace you'll be about ${formatINR(Math.ceil(shortBy / 100) * 100, { whole: true })} short on ${formatDate(goal.date, { short: true })}.`,
          });
        }
      }
    } else if (gs.daysLeft === 0) {
      alerts.push({ id: 'goal', tone: 'warn', icon: '⏰', text: `Your ${goal.name} goal is due today, ${formatINR(gs.remaining)} to go.` });
    } else {
      alerts.push({ id: 'goal', tone: 'bad', icon: '📅', text: `Your ${goal.name} goal date passed ${-gs.daysLeft} day${gs.daysLeft === -1 ? '' : 's'} ago, ${formatINR(gs.remaining)} short. Pick a new date?` });
    }
  } else {
    alerts.push({ id: 'nogoal', tone: 'info', icon: '🎯', text: 'Set a savings goal to see how much to save each day.' });
  }

  const { rows, total } = spendByCategory(entries);
  if (rows.length) {
    const top = rows[0];
    const word = top.label === 'Food & snacks' ? 'Snacks' : top.label;
    alerts.push({
      id: 'share',
      tone: top.share >= 0.4 && rows.length > 1 ? 'warn' : 'info',
      icon: top.icon,
      text: `${word} ${word.endsWith('s') ? 'are' : 'is'} ${pct(top.share)} of your spending.`,
      sub: `${formatINR(top.amount)} of ${formatINR(total)} spent in total.`,
    });
  }

  if (balance < 0)
    alerts.push({ id: 'neg', tone: 'bad', icon: '⚠️', text: `You've recorded ${formatINR(-balance)} more spending than money received. Missing some pocket money?` });

  const last = entries.reduce((m, e) => (e.date > m ? e.date : m), '0000-00-00');
  const idle = daysBetween(last, today);
  if (idle >= 3)
    alerts.push({ id: 'idle', tone: 'warn', icon: '💤', text: `No entries for ${idle} days (last on ${formatDate(last, { short: true })}). Anything to log?` });

  const thisWeek = totals(entries.filter((e) => inRange(e.date, lastNDaysRange(7, today)))).spent;
  const prevWeek = totals(entries.filter((e) => inRange(e.date, { from: addDays(today, -13), to: addDays(today, -7) }))).spent;
  if (thisWeek && prevWeek) {
    const change = (thisWeek - prevWeek) / prevWeek;
    if (Math.abs(change) >= 0.15)
      alerts.push({
        id: 'week',
        tone: change > 0 ? 'warn' : 'good',
        icon: change > 0 ? '🔺' : '🔻',
        text: `You spent ${formatINR(thisWeek)} this week, ${pct(Math.abs(change))} ${change > 0 ? 'more' : 'less'} than the week before.`,
      });
  }

  const bs = budgetStatus(budget, entries, today);
  if (bs) {
    if (bs.left < 0) alerts.push({ id: 'budget', tone: 'bad', icon: '🧯', text: `Over this month's budget by ${formatINR(-bs.left)}.` });
    else if (bs.ratio >= 0.8) alerts.push({ id: 'budget', tone: 'warn', icon: '🧮', text: `${pct(bs.ratio)} of this month's budget used. Keep it under ${formatINR(bs.perDay, { whole: true })}/day for ${bs.daysLeft} days.` });
  }

  const streak = noSpendStreak(entries, today);
  if (streak.current >= 2) alerts.push({ id: 'streak', tone: 'good', icon: '🔥', text: `${streak.current}-day no-spend streak. Nice!` });

  const order = { bad: 0, warn: 1, info: 2, good: 3 };
  const pinned = alerts.filter((a) => a.id === 'goal' || a.id === 'share');
  const rest = alerts.filter((a) => a.id !== 'goal' && a.id !== 'share').sort((a, b) => order[a.tone] - order[b.tone]);
  return [...pinned, ...rest];
}

export function badges({ entries, goal, budget }, today = todayKey()) {
  const gs = goalStatus(goal, entries, today);
  const streak = noSpendStreak(entries, today);
  const loggedDays = new Set(entries.map((e) => e.date)).size;
  const prevEnd = addDays(monthRange(today).from, -1);
  const prevMonth = { from: monthRange(prevEnd).from, to: prevEnd };
  const prevSpent = totals(entries.filter((e) => inRange(e.date, prevMonth))).spent;
  const prevHad = entries.some((e) => inRange(e.date, prevMonth));
  return [
    { id: 'first', icon: '🌱', label: 'First entry', earned: entries.length >= 1, hint: 'Log anything' },
    { id: 'ten', icon: '📒', label: '10 entries', earned: entries.length >= 10, hint: `${Math.min(entries.length, 10)}/10` },
    { id: 'days7', icon: '🗓️', label: 'Logged on 7 days', earned: loggedDays >= 7, hint: `${Math.min(loggedDays, 7)}/7 days` },
    { id: 'goalset', icon: '🎯', label: 'Goal set', earned: !!goal, hint: 'Set a goal' },
    { id: 'q', icon: '🥉', label: '25% saved', earned: !!gs && gs.progress >= 0.25, hint: 'Reach 25% of goal' },
    { id: 'h', icon: '🥈', label: 'Halfway', earned: !!gs && gs.progress >= 0.5, hint: 'Reach 50% of goal' },
    { id: 'full', icon: '🏆', label: 'Goal reached', earned: !!gs && gs.reached, hint: 'Reach 100%' },
    { id: 'ns3', icon: '🔥', label: '3-day no-spend', earned: streak.best >= 3, hint: `Best: ${streak.best} days` },
    { id: 'budget', icon: '🛡️', label: "Kept last month's budget", earned: !!budget && prevHad && prevSpent <= budget, hint: budget ? 'Stay under budget for a month' : 'Set a monthly budget' },
  ];
}

// Rule-based coach, runs locally on the user's data.
export function coachTips({ entries, goal, budget }, today = todayKey()) {
  const tips = [];
  if (entries.length < 3) {
    tips.push("Log for a few days and I'll find where your money leaks. Tip: add entries right after you pay, it takes 5 seconds.");
    return tips;
  }
  const recent = entries.filter((e) => inRange(e.date, lastNDaysRange(28, today)));
  const { rows } = spendByCategory(recent.length ? recent : entries);
  const gs = goalStatus(goal, entries, today);
  const weeks = 4;

  if (rows[0]) {
    const top = rows[0];
    const cutWeekly = Math.round((top.amount * 0.25) / weeks / 100) * 100;
    if (cutWeekly > 0) {
      let line = `Your biggest spend lately is ${top.label} (${formatINR(top.amount, { whole: true })} in 4 weeks). Cutting it by a quarter saves about ${formatINR(cutWeekly, { whole: true })} a week`;
      if (gs && !gs.reached && gs.daysLeft > 0) {
        const extra = (cutWeekly / 7) * gs.daysLeft;
        line += extra >= gs.remaining ? `. That alone covers your ${goal.name} goal.` : `, which is ${pct(extra / gs.remaining)} of what's left for ${goal.name}.`;
      } else line += '.';
      tips.push(line);
    }
  }

  const byDay = {};
  for (const e of recent) if (e.type === 'out') byDay[weekday(e.date)] = (byDay[weekday(e.date)] ?? 0) + e.amount;
  const days = Object.entries(byDay).sort((a, b) => b[1] - a[1]);
  if (days.length >= 3 && days[0][1] > days[1][1] * 1.3) {
    const longDay = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' }[days[0][0]] ?? days[0][0];
    tips.push(`${longDay}s are your most expensive day. Plan that day's spending in advance, or carry only a fixed amount.`);
  }

  const pocket = recent.filter((e) => e.type === 'in' && e.category === 'pocket');
  if (gs && !gs.reached && gs.daysLeft > 0 && pocket.length) {
    const avgPocket = pocket.reduce((s, e) => s + e.amount, 0) / pocket.length;
    const share = Math.min(1, (gs.perDay * 7) / Math.max(avgPocket, 1));
    tips.push(`Pay yourself first: when pocket money arrives, put ${pct(Math.ceil(share * 20) / 20)} of it aside for ${goal.name} before spending anything.`);
  }

  const small = recent.filter((e) => e.type === 'out' && e.amount <= 5000);
  if (small.length >= 6) {
    const sum = small.reduce((s, e) => s + e.amount, 0);
    tips.push(`${small.length} small buys under ₹50 added up to ${formatINR(sum, { whole: true })} in 4 weeks. Small things add up, so try a "one snack a day" rule.`);
  }

  if (!budget) tips.push('Set a monthly budget to get a warning before you overspend, not after.');
  if (!goal) tips.push("Give your savings a purpose: set a goal with a date, and I'll tell you exactly how much to save each day.");
  return tips.slice(0, 4);
}

export function last7DaysSeries(entries, today = todayKey()) {
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const key = addDays(today, -i);
    const day = entries.filter((e) => e.date === key);
    const t = totals(day);
    out.push({ key, label: i === 0 ? 'Today' : weekday(key), in: t.received / 100, out: t.spent / 100 });
  }
  return out;
}
