import { addDays, todayKey } from './dates.js';
import { newId } from './storage.js';

// Fictional sample data, dated relative to today.
export function sampleData(today = todayKey()) {
  const rows = [
    [-34, 'in', 'pocket', 1500, 'Monthly pocket money'],
    [-33, 'out', 'food', 60, 'Samosa + chai'],
    [-31, 'out', 'travel', 40, 'Auto to tuition'],
    [-29, 'out', 'books', 180, 'Physics practice book'],
    [-27, 'out', 'food', 120, 'Canteen lunch'],
    [-25, 'out', 'fun', 199, 'Movie ticket'],
    [-22, 'in', 'gift', 500, 'Birthday money from Nani'],
    [-20, 'out', 'food', 45, 'Chips and juice'],
    [-18, 'out', 'mobile', 149, 'Data recharge'],
    [-15, 'out', 'travel', 60, 'Metro card top-up'],
    [-13, 'out', 'food', 90, 'Momos with friends'],
    [-12, 'out', 'food', 50, 'Cold drink'],
    [-10, 'out', 'shopping', 150, 'Phone cover'],
    [-9, 'out', 'food', 80, 'Pani puri'],
    [-4, 'in', 'pocket', 1500, 'Monthly pocket money'],
    [-4, 'out', 'food', 70, 'Burger'],
    [-3, 'out', 'travel', 30, 'Bus fare'],
    [-2, 'out', 'food', 40, 'Samosa'],
    [-1, 'in', 'earned', 200, 'Helped neighbour with laptop setup'],
    [-1, 'out', 'books', 60, 'Gel pens'],
    [0, 'out', 'food', 35, 'Chai and biscuits'],
  ];
  const base = Date.now();
  const entries = rows.map(([d, type, category, rupees, note], i) => ({
    id: newId(), date: addDays(today, d), type, category, amount: rupees * 100, note,
    createdAt: base - (rows.length - i) * 1000, updatedAt: 0,
  }));
  return {
    version: 1,
    entries,
    goal: { name: 'Headphones', target: 5000 * 100, date: addDays(today, 40), createdAt: base },
    budget: 1500 * 100,
    debts: [
      { id: newId(), person: 'Rohan', direction: 'lent', amount: 200 * 100, date: addDays(today, -12), due: addDays(today, -2), note: 'Movie ticket', settled: false, createdAt: base - 3, payments: [{ id: newId(), amount: 50 * 100, date: addDays(today, -5) }] },
      { id: newId(), person: 'Canteen uncle', direction: 'borrowed', amount: 40 * 100, date: addDays(today, -1), due: addDays(today, 1), note: 'Paid for lunch later', settled: false, createdAt: base - 2, payments: [] },
      { id: newId(), person: 'Ananya', direction: 'borrowed', amount: 120 * 100, date: addDays(today, -20), due: '', note: 'Stationery', settled: true, createdAt: base - 4, payments: [{ id: newId(), amount: 120 * 100, date: addDays(today, -14) }] },
    ],
    onboarded: true,
  };
}
