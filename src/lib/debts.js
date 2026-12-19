import { daysBetween, parseKey, todayKey, formatDate } from './dates.js';
import { parseRupees, MAX_AMOUNT_PAISE, formatINR } from './money.js';
import { MIN_DATE } from './validate.js';

export const PERSON_MAX = 30;

// direction: 'lent' = they owe me, 'borrowed' = I owe them
export function debtStatus(d, today = todayKey()) {
  const paid = d.payments.reduce((s, p) => s + p.amount, 0);
  const remaining = Math.max(0, d.amount - paid);
  const settled = d.settled || remaining === 0;
  const daysToDue = d.due ? daysBetween(today, d.due) : null;
  return {
    paid,
    remaining: settled ? 0 : remaining,
    settled,
    overdue: !settled && daysToDue !== null && daysToDue < 0,
    dueToday: !settled && daysToDue === 0,
    daysToDue,
    progress: d.amount ? Math.min(1, paid / d.amount) : 0,
  };
}

export function debtSummary(debts, today = todayKey()) {
  let owedToMe = 0;
  let iOwe = 0;
  let overdue = 0;
  for (const d of debts) {
    const s = debtStatus(d, today);
    if (s.settled) continue;
    if (d.direction === 'lent') owedToMe += s.remaining;
    else iOwe += s.remaining;
    if (s.overdue) overdue++;
  }
  return { owedToMe, iOwe, net: owedToMe - iOwe, overdue, open: debts.filter((d) => !debtStatus(d, today).settled).length };
}

// Net position per person, largest first
export function byPerson(debts, today = todayKey()) {
  const map = new Map();
  for (const d of debts) {
    const s = debtStatus(d, today);
    if (s.settled) continue;
    const key = d.person.toLowerCase();
    const row = map.get(key) ?? { person: d.person, net: 0, count: 0 };
    row.net += d.direction === 'lent' ? s.remaining : -s.remaining;
    row.count++;
    map.set(key, row);
  }
  return [...map.values()].filter((r) => r.net !== 0).sort((a, b) => Math.abs(b.net) - Math.abs(a.net));
}

export function sortDebts(debts, today = todayKey()) {
  const rank = (d) => {
    const s = debtStatus(d, today);
    if (s.settled) return 3;
    if (s.overdue || s.dueToday) return 0;
    if (d.due) return 1;
    return 2;
  };
  return [...debts].sort((a, b) => rank(a) - rank(b) || (a.due && b.due ? (a.due < b.due ? -1 : 1) : 0) || b.createdAt - a.createdAt);
}

export function validateDebt(form, today = todayKey()) {
  const errors = {};
  const person = String(form.person ?? '').trim().replace(/\s+/g, ' ');
  if (!person) errors.person = 'Who is it with?';
  else if (person.length > PERSON_MAX) errors.person = `Keep the name under ${PERSON_MAX} characters.`;

  if (form.direction !== 'lent' && form.direction !== 'borrowed') errors.direction = 'Choose who owes whom.';

  const raw = String(form.amount ?? '').trim();
  const paise = parseRupees(raw);
  if (!raw) errors.amount = 'Enter an amount.';
  else if (raw.startsWith('-')) errors.amount = 'Amount cannot be negative.';
  else if (paise === null) errors.amount = 'Use numbers only, up to 2 decimals.';
  else if (paise <= 0) errors.amount = 'Amount must be more than ₹0.';
  else if (paise > MAX_AMOUNT_PAISE) errors.amount = 'That is more than ₹10,00,000.';
  else if (form.minAmount && paise < form.minAmount) errors.amount = `Already ${formatINR(form.minAmount)} paid back, so it can't be less than that.`;

  if (!form.date) errors.date = 'Pick a date.';
  else if (!parseKey(form.date)) errors.date = 'That date does not exist.';
  else if (form.date > today) errors.date = 'Date cannot be in the future.';
  else if (form.date < MIN_DATE) errors.date = 'Date is too far in the past.';

  if (form.due) {
    if (!parseKey(form.due)) errors.due = 'That date does not exist.';
    else if (form.date && parseKey(form.date) && form.due < form.date) errors.due = 'Due date cannot be before the date of the loan.';
    else if (form.due > '2100-12-31') errors.due = 'Pick a date before 2100.';
  }

  const note = String(form.note ?? '').trim().replace(/\s+/g, ' ');
  if (note.length > 60) errors.note = 'Keep the note under 60 characters.';

  const ok = Object.keys(errors).length === 0;
  return { ok, errors, value: ok ? { person, direction: form.direction, amount: paise, date: form.date, due: form.due || '', note } : null };
}

export function validatePayment(text, remaining) {
  const raw = String(text ?? '').trim();
  const paise = parseRupees(raw);
  if (!raw) return { ok: false, error: 'Enter an amount.' };
  if (paise === null || paise <= 0) return { ok: false, error: 'Enter a positive amount, up to 2 decimals.' };
  if (paise > remaining) return { ok: false, error: `Only ${formatINR(remaining)} is left.` };
  return { ok: true, value: paise };
}

// Short reminders used by alerts and the daily check-in
export function dueReminders(debts, today = todayKey()) {
  const out = [];
  for (const d of sortDebts(debts, today)) {
    const s = debtStatus(d, today);
    if (!(s.overdue || s.dueToday || (s.daysToDue !== null && s.daysToDue > 0 && s.daysToDue <= 2 && !s.settled))) continue;
    const amt = formatINR(s.remaining);
    const when = s.overdue
      ? `was due ${-s.daysToDue} day${s.daysToDue === -1 ? '' : 's'} ago`
      : s.dueToday ? 'is due today' : `is due ${s.daysToDue === 1 ? 'tomorrow' : `on ${formatDate(d.due, { short: true })}`}`;
    out.push({
      debt: d,
      overdue: s.overdue,
      text: d.direction === 'lent' ? `${d.person} owes you ${amt}, which ${when}.` : `You owe ${d.person} ${amt}, which ${when}.`,
    });
  }
  return out;
}
