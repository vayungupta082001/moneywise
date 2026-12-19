export const CATEGORIES = {
  in: [
    { id: 'pocket', label: 'Pocket money', icon: '💰', color: '#2f9e6b' },
    { id: 'gift', label: 'Gift', icon: '🎁', color: '#46b98a' },
    { id: 'earned', label: 'Earned', icon: '🛠️', color: '#1f7a52' },
    { id: 'other-in', label: 'Other income', icon: '➕', color: '#7fcfa9' },
  ],
  out: [
    { id: 'food', label: 'Food & snacks', icon: '🍟', color: '#f2734b' },
    { id: 'travel', label: 'Travel', icon: '🚌', color: '#3d7be0' },
    { id: 'books', label: 'Books & stationery', icon: '📚', color: '#8a5cd6' },
    { id: 'fun', label: 'Entertainment', icon: '🎮', color: '#e5a823' },
    { id: 'shopping', label: 'Shopping', icon: '🛍️', color: '#d94f8c' },
    { id: 'mobile', label: 'Mobile & data', icon: '📱', color: '#24a5b5' },
    { id: 'other-out', label: 'Other', icon: '🧾', color: '#8b8f98' },
  ],
};

const ALL = [...CATEGORIES.in, ...CATEGORIES.out];
const BY_ID = Object.fromEntries(ALL.map((c) => [c.id, c]));

export function getCategory(id) {
  return BY_ID[id] ?? { id, label: id, icon: '•', color: '#999' };
}

export function categoryBelongsTo(id, type) {
  return (CATEGORIES[type] ?? []).some((c) => c.id === id);
}

export const ALL_CATEGORIES = ALL;
