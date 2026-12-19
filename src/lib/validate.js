import { parseKey, todayKey } from './dates.js';
import { parseRupees, MAX_AMOUNT_PAISE } from './money.js';
import { categoryBelongsTo } from './categories.js';

export const MIN_DATE = '2000-01-01';
export const NOTE_MAX = 60;
export const GOAL_NAME_MAX = 40;

export function validateEntry(form, today = todayKey()) {
  const errors = {};

  if (!form.date) errors.date = 'Pick a date.';
  else if (!parseKey(form.date)) errors.date = 'That date does not exist.';
  else if (form.date > today) errors.date = 'Date cannot be in the future.';
  else if (form.date < MIN_DATE) errors.date = 'Date is too far in the past.';

  if (form.type !== 'in' && form.type !== 'out') errors.type = 'Choose money in or money out.';

  if (!form.category) errors.category = 'Choose a category.';
  else if (!errors.type && !categoryBelongsTo(form.category, form.type))
    errors.category = 'That category does not match money in/out.';

  const raw = String(form.amount ?? '').trim();
  const paise = parseRupees(raw);
  if (!raw) errors.amount = 'Enter an amount.';
  else if (raw.startsWith('-')) errors.amount = 'Amount cannot be negative.';
  else if (paise === null) errors.amount = 'Use numbers only, up to 2 decimals (e.g. 45 or 45.50).';
  else if (paise <= 0) errors.amount = 'Amount must be more than ₹0.';
  else if (paise > MAX_AMOUNT_PAISE) errors.amount = 'That is more than ₹10,00,000. Check the amount.';

  const note = String(form.note ?? '').trim().replace(/\s+/g, ' ');
  if (note.length > NOTE_MAX) errors.note = `Keep the note under ${NOTE_MAX} characters.`;

  const ok = Object.keys(errors).length === 0;
  return {
    ok,
    errors,
    value: ok ? { date: form.date, type: form.type, category: form.category, amount: paise, note } : null,
  };
}

export function validateGoal(form, today = todayKey()) {
  const errors = {};
  const name = String(form.name ?? '').trim().replace(/\s+/g, ' ');
  if (!name) errors.name = 'Name your goal (e.g. Headphones).';
  else if (name.length > GOAL_NAME_MAX) errors.name = `Keep it under ${GOAL_NAME_MAX} characters.`;

  const raw = String(form.target ?? '').trim();
  const paise = parseRupees(raw);
  if (!raw) errors.target = 'Enter a target amount.';
  else if (raw.startsWith('-')) errors.target = 'Target cannot be negative.';
  else if (paise === null) errors.target = 'Use numbers only, up to 2 decimals.';
  else if (paise <= 0) errors.target = 'Target must be more than ₹0.';
  else if (paise > MAX_AMOUNT_PAISE) errors.target = 'That is more than ₹10,00,000.';

  if (!form.date) errors.date = 'Pick a target date.';
  else if (!parseKey(form.date)) errors.date = 'That date does not exist.';
  else if (form.date <= today) errors.date = 'Target date must be after today.';
  else if (form.date > '2100-12-31') errors.date = 'Pick a date before 2100.';

  const ok = Object.keys(errors).length === 0;
  return { ok, errors, value: ok ? { name, target: paise, date: form.date } : null };
}

export function validateBudget(text) {
  const raw = String(text ?? '').trim();
  if (!raw) return { ok: true, value: null };
  const paise = parseRupees(raw);
  if (paise === null || paise <= 0) return { ok: false, error: 'Enter a positive amount, or leave blank to turn it off.' };
  if (paise > MAX_AMOUNT_PAISE) return { ok: false, error: 'That is more than ₹10,00,000.' };
  return { ok: true, value: paise };
}
