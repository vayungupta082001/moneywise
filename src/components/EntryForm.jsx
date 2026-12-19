import { useEffect, useRef, useState } from 'react';
import { CATEGORIES } from '../lib/categories.js';
import { addDays, todayKey } from '../lib/dates.js';
import { paiseToInput } from '../lib/money.js';
import { validateEntry, NOTE_MAX, MIN_DATE } from '../lib/validate.js';
import './EntryForm.css';

const LAST_CAT_KEY = 'moneywise:lastCategory';

function lastCategory(type) {
  try {
    return JSON.parse(localStorage.getItem(LAST_CAT_KEY) || '{}')[type] || CATEGORIES[type][0].id;
  } catch {
    return CATEGORIES[type][0].id;
  }
}
function rememberCategory(type, id) {
  try {
    const m = JSON.parse(localStorage.getItem(LAST_CAT_KEY) || '{}');
    localStorage.setItem(LAST_CAT_KEY, JSON.stringify({ ...m, [type]: id }));
  } catch { /* ignore */ }
}

function blankForm(type = 'out') {
  return { type, date: todayKey(), category: lastCategory(type), amount: '', note: '' };
}

export default function EntryForm({ initial, onSubmit, onDelete, onCancel }) {
  const editing = !!initial;
  const [form, setForm] = useState(() =>
    initial ? { ...initial, amount: paiseToInput(initial.amount) } : blankForm('out'),
  );
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState(false);
  const amountRef = useRef(null);
  const today = todayKey();

  useEffect(() => {
    amountRef.current?.focus();
  }, []);

  const set = (k, v) => {
    const next = { ...form, [k]: v };
    if (k === 'type' && !CATEGORIES[v].some((c) => c.id === next.category)) next.category = lastCategory(v);
    setForm(next);
    if (touched) setErrors(validateEntry(next).errors);
  };

  const submit = (addAnother) => (ev) => {
    ev?.preventDefault();
    setTouched(true);
    const res = validateEntry(form);
    setErrors(res.errors);
    if (!res.ok) {
      const firstBad = ['amount', 'category', 'date', 'note'].find((k) => res.errors[k]);
      document.getElementById(`f-${firstBad}`)?.focus();
      return;
    }
    rememberCategory(res.value.type, res.value.category);
    onSubmit(res.value, { addAnother });
    if (addAnother) {
      setForm({ ...blankForm(form.type), date: form.date });
      setTouched(false);
      setErrors({});
      amountRef.current?.focus();
    }
  };

  const err = (k) =>
    errors[k] ? (
      <p className="field-error" id={`e-${k}`} role="alert">
        {errors[k]}
      </p>
    ) : null;

  return (
    <form className="entry-form" onSubmit={submit(false)} noValidate>
      <div className="seg" role="radiogroup" aria-label="Money in or out">
        {[
          ['out', 'Money out', '−'],
          ['in', 'Money in', '+'],
        ].map(([v, label, sign]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={form.type === v}
            className={`seg-btn ${v} ${form.type === v ? 'on' : ''}`}
            onClick={() => set('type', v)}
          >
            <span aria-hidden="true">{sign}</span> {label}
          </button>
        ))}
      </div>

      <label className="field amount-field" htmlFor="f-amount">
        <span className="label">Amount</span>
        <div className={`amount-input ${form.type} ${errors.amount ? 'bad' : ''}`}>
          <span className="rupee" aria-hidden="true">₹</span>
          <input
            id="f-amount"
            ref={amountRef}
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
            value={form.amount}
            onChange={(e) => set('amount', e.target.value.replace(/[^\d.,-]/g, ''))}
            aria-invalid={!!errors.amount}
            aria-describedby={errors.amount ? 'e-amount' : undefined}
          />
        </div>
        {err('amount')}
      </label>

      <fieldset className="field">
        <legend className="label">Category</legend>
        <div className="chips" id="f-category" tabIndex={-1}>
          {CATEGORIES[form.type].map((c) => (
            <button
              type="button"
              key={c.id}
              className={`chip ${form.category === c.id ? 'on' : ''}`}
              style={{ '--c': c.color }}
              aria-pressed={form.category === c.id}
              onClick={() => set('category', c.id)}
            >
              <span aria-hidden="true">{c.icon}</span> {c.label}
            </button>
          ))}
        </div>
        {err('category')}
      </fieldset>

      <div className="field">
        <label className="label" htmlFor="f-date">Date</label>
        <div className="date-row">
          <input
            id="f-date"
            type="date"
            min={MIN_DATE}
            max={today}
            value={form.date}
            onChange={(e) => set('date', e.target.value)}
            aria-invalid={!!errors.date}
            aria-describedby={errors.date ? 'e-date' : undefined}
          />
          <button type="button" className={`mini ${form.date === today ? 'on' : ''}`} onClick={() => set('date', today)}>Today</button>
          <button type="button" className={`mini ${form.date === addDays(today, -1) ? 'on' : ''}`} onClick={() => set('date', addDays(today, -1))}>Yesterday</button>
        </div>
        {err('date')}
      </div>

      <div className="field">
        <label className="label" htmlFor="f-note">
          Note <span className="muted">(optional)</span>
        </label>
        <input
          id="f-note"
          maxLength={NOTE_MAX + 20}
          placeholder={form.type === 'out' ? 'e.g. Samosa with friends' : 'e.g. Pocket money from Papa'}
          value={form.note}
          onChange={(e) => set('note', e.target.value)}
          aria-invalid={!!errors.note}
        />
        <div className="counter">{form.note.trim().length}/{NOTE_MAX}</div>
        {err('note')}
      </div>

      <div className="form-actions">
        {editing ? (
          <>
            <button type="button" className="btn danger ghost" onClick={onDelete}>Delete</button>
            <span className="spacer" />
            <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
            <button type="submit" className="btn primary">Save changes</button>
          </>
        ) : (
          <>
            <button type="button" className="btn ghost" onClick={submit(true)}>Save &amp; add another</button>
            <button type="submit" className="btn primary">Save entry</button>
          </>
        )}
      </div>
    </form>
  );
}
