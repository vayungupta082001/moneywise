
// Amounts are stored in paise (integers) to avoid floating point errors.
export const MAX_AMOUNT_PAISE = 10_00_000 * 100; // ₹10,00,000 sanity cap

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 });
const inrWhole = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

export function formatINR(paise, { whole = false } = {}) {
  const rupees = paise / 100;
  return (whole ? inrWhole : inr).format(rupees);
}

export function parseRupees(text) {
  const s = String(text ?? '').trim().replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ''] = s.split('.');
  return Number(whole) * 100 + Number(frac.padEnd(2, '0'));
}

export function paiseToInput(paise) {
  const r = paise / 100;
  return Number.isInteger(r) ? String(r) : r.toFixed(2);
}
