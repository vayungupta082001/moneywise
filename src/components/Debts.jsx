import { useState } from 'react';
import { byPerson, debtStatus, debtSummary, sortDebts, validateDebt, validatePayment, PERSON_MAX } from '../lib/debts.js';
import { addDays, formatDate, todayKey } from '../lib/dates.js';
import { MIN_DATE } from '../lib/validate.js';
import { formatINR, paiseToInput } from '../lib/money.js';
import './Debts.css';

export function DebtForm({ initial, people, onSubmit, onDelete, onCancel }) {
  const editing = !!initial;
  const today = todayKey();
  const paid = initial ? debtStatus(initial).paid : 0;
  const [form, setForm] = useState(() =>
    initial
      ? { ...initial, amount: paiseToInput(initial.amount), log: false }
      : { direction: 'lent', person: '', amount: '', date: today, due: '', note: '', log: false },
  );
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState(false);

  const set = (k, v) => {
    const next = { ...form, [k]: v };
    setForm(next);
    if (touched) setErrors(validateDebt({ ...next, minAmount: paid }).errors);
  };

  const submit = (e) => {
    e.preventDefault();
    setTouched(true);
    const res = validateDebt({ ...form, minAmount: paid });
    setErrors(res.errors);
    if (res.ok) onSubmit(res.value, { log: form.log });
  };

  const err = (k) => errors[k] && <p className="field-error" role="alert">{errors[k]}</p>;
  const base = form.date && form.date <= today ? form.date : today;

  return (
    <form className="entry-form" onSubmit={submit} noValidate>
      <div className="seg" role="radiogroup" aria-label="Who owes whom">
        <button type="button" role="radio" aria-checked={form.direction === 'lent'} className={`seg-btn in ${form.direction === 'lent' ? 'on' : ''}`} onClick={() => set('direction', 'lent')}>
          I lent · they owe me
        </button>
        <button type="button" role="radio" aria-checked={form.direction === 'borrowed'} className={`seg-btn out ${form.direction === 'borrowed' ? 'on' : ''}`} onClick={() => set('direction', 'borrowed')}>
          I borrowed · I owe
        </button>
      </div>

      <label className="field">
        <span className="label">{form.direction === 'lent' ? 'Who owes you?' : 'Who do you owe?'}</span>
        <input
          list="people-list"
          maxLength={PERSON_MAX + 10}
          placeholder="e.g. Rohan, canteen, stationery shop"
          value={form.person}
          onChange={(e) => set('person', e.target.value)}
          aria-invalid={!!errors.person}
          autoFocus
        />
        <datalist id="people-list">
          {people.map((p) => <option key={p} value={p} />)}
        </datalist>
        {err('person')}
      </label>

      <label className="field">
        <span className="label">Amount</span>
        <div className={`amount-input ${form.direction === 'lent' ? 'in' : 'out'} ${errors.amount ? 'bad' : ''}`}>
          <span className="rupee" aria-hidden="true">₹</span>
          <input inputMode="decimal" placeholder="0" value={form.amount} onChange={(e) => set('amount', e.target.value.replace(/[^\d.,-]/g, ''))} aria-invalid={!!errors.amount} />
        </div>
        {err('amount')}
      </label>

      <div className="two">
        <label className="field">
          <span className="label">Date</span>
          <input type="date" min={MIN_DATE} max={today} value={form.date} onChange={(e) => set('date', e.target.value)} aria-invalid={!!errors.date} />
          {err('date')}
        </label>
        <label className="field">
          <span className="label">Due by <span className="muted">(optional)</span></span>
          <input type="date" min={form.date || undefined} value={form.due} onChange={(e) => set('due', e.target.value)} aria-invalid={!!errors.due} />
          {err('due')}
        </label>
      </div>
      <div className="quick-due">
        {[['In 3 days', 3], ['1 week', 7], ['2 weeks', 14]].map(([l, n]) => (
          <button type="button" key={l} className={`mini ${form.due === addDays(base, n) ? 'on' : ''}`} onClick={() => set('due', addDays(base, n))}>{l}</button>
        ))}
        {form.due && <button type="button" className="mini" onClick={() => set('due', '')}>No due date</button>}
      </div>

      <label className="field">
        <span className="label">Note <span className="muted">(optional)</span></span>
        <input maxLength={80} placeholder="e.g. Movie ticket" value={form.note} onChange={(e) => set('note', e.target.value)} aria-invalid={!!errors.note} />
        {err('note')}
      </label>

      {!editing && (
        <label className="check-row">
          <input type="checkbox" checked={form.log} onChange={(e) => set('log', e.target.checked)} />
          <span>
            Also add to my money {form.direction === 'lent' ? 'out' : 'in'}
            <span className="muted small"> (updates your balance)</span>
          </span>
        </label>
      )}

      <div className="form-actions">
        {editing && <button type="button" className="btn ghost danger" onClick={onDelete}>Delete</button>}
        <span className="spacer" />
        {editing && <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>}
        <button type="submit" className="btn primary">{editing ? 'Save changes' : 'Save'}</button>
      </div>
    </form>
  );
}

function PaymentForm({ debt, remaining, onPay, onCancel }) {
  const [text, setText] = useState(paiseToInput(remaining));
  const [log, setLog] = useState(false);
  const [error, setError] = useState('');
  const submit = (e) => {
    e.preventDefault();
    const res = validatePayment(text, remaining);
    if (!res.ok) return setError(res.error);
    onPay(res.value, { log });
  };
  return (
    <form className="pay-form" onSubmit={submit} noValidate>
      <div className="search-row">
        <input inputMode="decimal" aria-label="Amount paid back" value={text} onChange={(e) => setText(e.target.value.replace(/[^\d.,-]/g, ''))} autoFocus />
        <button className="btn primary" type="submit">Save</button>
        <button className="btn ghost" type="button" onClick={onCancel}>Cancel</button>
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
      <label className="check-row small">
        <input type="checkbox" checked={log} onChange={(e) => setLog(e.target.checked)} />
        <span>Also add to my money {debt.direction === 'lent' ? 'in' : 'out'}</span>
      </label>
    </form>
  );
}

function DebtCard({ debt, onPay, onSettle, onEdit }) {
  const [paying, setPaying] = useState(false);
  const s = debtStatus(debt);
  const lent = debt.direction === 'lent';

  return (
    <li className={`debt ${s.settled ? 'settled' : ''} ${s.overdue ? 'overdue' : ''}`}>
      <div className="debt-top">
        <span className={`avatar ${lent ? 'in' : 'out'}`} aria-hidden="true">{debt.person[0].toUpperCase()}</span>
        <div className="debt-who">
          <strong>{debt.person}</strong>
          <span className="muted small">
            {lent ? 'owes you' : 'you owe'} · {formatDate(debt.date, { short: true })}
            {debt.note && ` · ${debt.note}`}
          </span>
        </div>
        <div className="debt-amt">
          <strong className={lent ? 'in-text' : 'out-text'}>{formatINR(s.settled ? debt.amount : s.remaining)}</strong>
          {!s.settled && s.paid > 0 && <span className="muted small">of {formatINR(debt.amount)}</span>}
        </div>
      </div>

      {!s.settled && s.paid > 0 && (
        <div className="debt-prog" aria-label={`${Math.round(s.progress * 100)}% paid back`}>
          <span style={{ width: `${s.progress * 100}%` }} />
        </div>
      )}

      <div className="debt-meta">
        {s.settled ? (
          <span className="chip-s done">✓ Settled</span>
        ) : s.overdue ? (
          <span className="chip-s bad">Overdue by {-s.daysToDue} day{s.daysToDue === -1 ? '' : 's'}</span>
        ) : s.dueToday ? (
          <span className="chip-s warn">Due today</span>
        ) : debt.due ? (
          <span className="chip-s">Due {formatDate(debt.due, { short: true })}</span>
        ) : (
          <span className="chip-s">No due date</span>
        )}
        {s.paid > 0 && !s.settled && <span className="muted small">{formatINR(s.paid)} paid back</span>}
        <span className="spacer" />
        <button className="link" onClick={() => onEdit(debt)}>Edit</button>
      </div>

      {!s.settled && !paying && (
        <div className="debt-actions">
          <button className="btn ghost" onClick={() => setPaying(true)}>{lent ? 'Got paid back' : 'I paid back'}</button>
          <button className="btn ghost" onClick={() => onSettle(debt)}>Mark settled</button>
        </div>
      )}
      {paying && (
        <PaymentForm
          debt={debt}
          remaining={s.remaining}
          onCancel={() => setPaying(false)}
          onPay={(amount, opts) => { onPay(debt, amount, opts); setPaying(false); }}
        />
      )}
    </li>
  );
}

export default function Debts({ debts, onAdd, onEdit, onPay, onSettle }) {
  const [view, setView] = useState('open');
  const sum = debtSummary(debts);
  const people = byPerson(debts);
  const list = sortDebts(debts).filter((d) => {
    const settled = debtStatus(d).settled;
    return view === 'all' || (view === 'open' ? !settled : settled);
  });

  return (
    <div className="debts">
      <section className="card debt-summary">
        <div className="sum-grid">
          <div>
            <span className="label">Owed to you</span>
            <strong className="in-text">{formatINR(sum.owedToMe)}</strong>
          </div>
          <div>
            <span className="label">You owe</span>
            <strong className="out-text">{formatINR(sum.iOwe)}</strong>
          </div>
        </div>
        <p className="muted small">
          {sum.open === 0
            ? 'No open dues. Log money you lend to or borrow from friends and shops here.'
            : `${sum.open} open · net ${sum.net >= 0 ? `+${formatINR(sum.net)} to you` : `${formatINR(-sum.net)} you owe`}${sum.overdue ? ` · ${sum.overdue} overdue` : ''}`}
        </p>
        <button className="btn primary" onClick={onAdd}>+ Add lent / borrowed</button>
      </section>

      {people.length > 0 && (
        <section className="card">
          <div className="card-head"><h2>By person</h2></div>
          <ul className="people">
            {people.map((p) => (
              <li key={p.person}>
                <span className={`avatar ${p.net > 0 ? 'in' : 'out'}`} aria-hidden="true">{p.person[0].toUpperCase()}</span>
                <span className="people-name">{p.person}</span>
                <span className={p.net > 0 ? 'in-text' : 'out-text'}>
                  {p.net > 0 ? `owes you ${formatINR(p.net)}` : `you owe ${formatINR(-p.net)}`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="tabs-sm debt-tabs" role="tablist" aria-label="Show dues">
        {[['open', 'Open'], ['settled', 'Settled'], ['all', 'All']].map(([v, l]) => (
          <button key={v} role="tab" aria-selected={view === v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{l}</button>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="empty card">
          <p className="big-emoji">🤝</p>
          <p>{debts.length === 0 ? 'Lent ₹100 to a friend? Owe the canteen? Keep track here.' : `No ${view} dues.`}</p>
          {debts.length === 0 && <button className="btn primary" onClick={onAdd}>Add your first one</button>}
        </div>
      ) : (
        <ul className="debt-list">
          {list.map((d) => (
            <DebtCard key={d.id} debt={d} onPay={onPay} onSettle={onSettle} onEdit={onEdit} />
          ))}
        </ul>
      )}
    </div>
  );
}
