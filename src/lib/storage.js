import { parseKey } from './dates.js';
import { categoryBelongsTo } from './categories.js';
import { MAX_AMOUNT_PAISE } from './money.js';

export const STORAGE_KEY = 'moneywise:v1';
const EMPTY = { version: 1, entries: [], goal: null, budget: null, onboarded: false };

export function newId() {
  return (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`);
}

function isValidEntry(e) {
  return (
    e && typeof e.id === 'string' && parseKey(e.date) && (e.type === 'in' || e.type === 'out') &&
    categoryBelongsTo(e.category, e.type) && Number.isInteger(e.amount) && e.amount > 0 && e.amount <= MAX_AMOUNT_PAISE
  );
}

// Drop anything malformed (old versions, bad imports).
export function sanitize(data) {
  const entries = Array.isArray(data?.entries)
    ? data.entries.filter(isValidEntry).map((e) => ({
        id: e.id, date: e.date, type: e.type, category: e.category, amount: e.amount,
        note: typeof e.note === 'string' ? e.note.slice(0, 60) : '',
        createdAt: Number(e.createdAt) || 0, updatedAt: Number(e.updatedAt) || 0,
      }))
    : [];
  const g = data?.goal;
  const goal = g && typeof g.name === 'string' && Number.isInteger(g.target) && g.target > 0 && parseKey(g.date)
    ? { name: g.name.slice(0, 40), target: g.target, date: g.date, createdAt: Number(g.createdAt) || 0 }
    : null;
  const budget = Number.isInteger(data?.budget) && data.budget > 0 ? data.budget : null;
  return { version: 1, entries, goal, budget, onboarded: !!data?.onboarded };
}

export function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { data: { ...EMPTY }, warning: null };
    return { data: sanitize(JSON.parse(raw)), warning: null };
  } catch {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) localStorage.setItem(`${STORAGE_KEY}:corrupt-backup`, raw);
    } catch { /* storage unavailable */ }
    return { data: { ...EMPTY }, warning: 'Saved data could not be read, so MoneyWise started fresh. A copy was kept.' };
  }
}

export function save(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false; // private mode or storage full
  }
}

export function emptyData() {
  return { ...EMPTY, onboarded: true };
}
