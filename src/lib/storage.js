import { parseKey } from './dates.js';
import { categoryBelongsTo } from './categories.js';
import { MAX_AMOUNT_PAISE } from './money.js';

export const STORAGE_KEY = 'moneywise:v1';
export const DEFAULT_REMINDER = { enabled: true, time: '20:00', push: false };
const EMPTY = {
  version: 1, entries: [], goal: null, budget: null, onboarded: false,
  debts: [], inbox: [], lastDigest: '', lastPush: '', seenBadges: null, reminder: DEFAULT_REMINDER, tourSeen: false,
};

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
  const debts = Array.isArray(data?.debts)
    ? data.debts
        .filter((d) => d && typeof d.id === 'string' && typeof d.person === 'string' && d.person.trim() &&
          (d.direction === 'lent' || d.direction === 'borrowed') && Number.isInteger(d.amount) && d.amount > 0 &&
          d.amount <= MAX_AMOUNT_PAISE && parseKey(d.date))
        .map((d) => ({
          id: d.id, person: d.person.trim().slice(0, 30), direction: d.direction, amount: d.amount, date: d.date,
          due: parseKey(d.due) ? d.due : '', note: typeof d.note === 'string' ? d.note.slice(0, 60) : '',
          settled: !!d.settled, createdAt: Number(d.createdAt) || 0,
          payments: Array.isArray(d.payments)
            ? d.payments.filter((p) => p && Number.isInteger(p.amount) && p.amount > 0 && parseKey(p.date))
                .map((p) => ({ id: String(p.id || ''), amount: p.amount, date: p.date }))
            : [],
        }))
    : [];
  const inbox = Array.isArray(data?.inbox)
    ? data.inbox
        .filter((n) => n && typeof n.id === 'string' && typeof n.title === 'string' && parseKey(n.date))
        .slice(0, 40)
        .map((n) => ({
          id: n.id, kind: String(n.kind || 'info'), icon: String(n.icon || '🔔').slice(0, 4),
          title: n.title.slice(0, 80), text: String(n.text || '').slice(0, 400),
          date: n.date, at: Number(n.at) || 0, read: !!n.read,
        }))
    : [];
  const r = data?.reminder;
  const reminder = r && typeof r === 'object'
    ? { enabled: r.enabled !== false, time: /^\d{2}:\d{2}$/.test(r.time) ? r.time : DEFAULT_REMINDER.time, push: !!r.push }
    : { ...DEFAULT_REMINDER };
  const dateOrEmpty = (v) => (parseKey(v) ? v : '');
  return {
    version: 1, entries, goal, budget, onboarded: !!data?.onboarded,
    debts,
    inbox,
    lastDigest: dateOrEmpty(data?.lastDigest),
    lastPush: dateOrEmpty(data?.lastPush),
    seenBadges: Array.isArray(data?.seenBadges) ? data.seenBadges.filter((x) => typeof x === 'string') : null,
    reminder,
    tourSeen: !!data?.tourSeen,
  };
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
  return { ...EMPTY, onboarded: true, tourSeen: true };
}
