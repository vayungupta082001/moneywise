import { addDays, daysBetween, formatDate, todayKey } from './dates.js';
import { formatINR } from './money.js';
import { budgetStatus, goalStatus, noSpendStreak } from './finance.js';
import { dueReminders } from './debts.js';
import { newId } from './storage.js';

export const INBOX_MAX = 40;

export function makeNote(kind, icon, title, text, date = todayKey()) {
  return { id: newId(), kind, icon, title, text, date, at: Date.now(), read: false };
}

export function addNotes(inbox, notes) {
  return [...notes, ...inbox].slice(0, INBOX_MAX);
}

// One check-in per day, built from the user's own data
export function dailyCheckIn({ entries, goal, budget, debts = [] }, today = todayKey()) {
  const lines = [];
  const gs = goalStatus(goal, entries, today);

  if (gs && !gs.reached && gs.daysLeft > 0)
    lines.push(`Save ${formatINR(gs.perDay, { whole: true })} today for ${goal.name} (${gs.daysLeft} days left).`);
  else if (gs?.reached) lines.push(`You've reached your ${goal.name} goal. Keep that money safe!`);
  else if (gs && gs.daysLeft <= 0) lines.push(`Your ${goal.name} goal date has passed. Set a new date to keep going.`);
  else lines.push('Set a savings goal to get a daily target.');

  const yesterday = addDays(today, -1);
  if (entries.length && !entries.some((e) => e.date === yesterday))
    lines.push(`Nothing logged yesterday (${formatDate(yesterday, { short: true })}). Add anything you missed.`);

  const bs = budgetStatus(budget, entries, today);
  if (bs) {
    lines.push(bs.left >= 0
      ? `Budget: ${formatINR(bs.perDay, { whole: true })} a day left for the rest of the month.`
      : `You're ${formatINR(-bs.left, { whole: true })} over this month's budget.`);
  }

  for (const r of dueReminders(debts, today).slice(0, 2)) lines.push(r.text);

  const streak = noSpendStreak(entries, today);
  if (streak.current >= 1) lines.push(`No-spend streak: ${streak.current} day${streak.current === 1 ? '' : 's'}. Can you make it ${streak.current + 1}?`);

  if (!entries.length) lines.push('Start by adding your pocket money.');

  return makeNote('daily', '☀️', `Daily check-in · ${formatDate(today, { short: true })}`, lines.join('\n'), today);
}

export function isReminderDue(reminder, lastPush, now = new Date()) {
  if (!reminder?.enabled || !reminder.push) return false;
  const today = todayKey(now);
  if (lastPush === today) return false;
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return hhmm >= reminder.time;
}

export function showBrowserNotification(title, body) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return false;
    new Notification(title, { body, icon: './favicon.svg', tag: 'moneywise-daily' });
    return true;
  } catch {
    return false;
  }
}

export function timeAgo(note, today = todayKey()) {
  const d = daysBetween(note.date, today);
  if (d <= 0) return new Date(note.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  if (d === 1) return 'Yesterday';
  return formatDate(note.date, { short: true });
}
