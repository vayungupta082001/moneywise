import { useRef, useState } from 'react';
import { validateGoal, validateBudget, GOAL_NAME_MAX } from '../lib/validate.js';
import { addDays, todayKey } from '../lib/dates.js';
import { paiseToInput, formatINR } from '../lib/money.js';
import { badges, coachTips, budgetStatus } from '../lib/finance.js';
import { GoalCard } from './Dashboard.jsx';
import './GoalPanel.css';

function GoalForm({ goal, onSave, onRemove }) {
  const [form, setForm] = useState(
    goal ? { name: goal.name, target: paiseToInput(goal.target), date: goal.date } : { name: '', target: '', date: '' },
  );
  const [errors, setErrors] = useState({});
  const today = todayKey();
  const submit = (e) => {
    e.preventDefault();
    const res = validateGoal(form);
    setErrors(res.errors);
    if (res.ok) onSave(res.value);
  };
  const set = (k, v) => setForm({ ...form, [k]: v });
  return (
    <form className="card goal-form" onSubmit={submit} noValidate>
      <h2>{goal ? 'Edit your goal' : 'Set a savings goal'}</h2>
      <label className="field">
        <span className="label">What are you saving for?</span>
        <input maxLength={GOAL_NAME_MAX + 10} placeholder="e.g. Headphones" value={form.name} onChange={(e) => set('name', e.target.value)} aria-invalid={!!errors.name} />
        {errors.name && <p className="field-error" role="alert">{errors.name}</p>}
      </label>
      <div className="two">
        <label className="field">
          <span className="label">Target (₹)</span>
          <input inputMode="decimal" placeholder="2000" value={form.target} onChange={(e) => set('target', e.target.value.replace(/[^\d.,-]/g, ''))} aria-invalid={!!errors.target} />
          {errors.target && <p className="field-error" role="alert">{errors.target}</p>}
        </label>
        <label className="field">
          <span className="label">By date</span>
          <input type="date" min={addDays(today, 1)} value={form.date} onChange={(e) => set('date', e.target.value)} aria-invalid={!!errors.date} />
          {errors.date && <p className="field-error" role="alert">{errors.date}</p>}
        </label>
      </div>
      <p className="muted small">Your current balance (money received − money spent) counts as savings towards this goal.</p>
      <div className="form-actions">
        {goal && <button type="button" className="btn ghost danger" onClick={onRemove}>Remove goal</button>}
        <span className="spacer" />
        <button className="btn primary" type="submit">{goal ? 'Update goal' : 'Save goal'}</button>
      </div>
    </form>
  );
}

function BudgetForm({ budget, entries, onSave }) {
  const [text, setText] = useState(budget ? paiseToInput(budget) : '');
  const [error, setError] = useState('');
  const bs = budgetStatus(budget, entries);
  const submit = (e) => {
    e.preventDefault();
    const res = validateBudget(text);
    if (!res.ok) return setError(res.error);
    setError('');
    onSave(res.value);
  };
  return (
    <form className="card" onSubmit={submit} noValidate>
      <div className="card-head">
        <h2>Monthly spending budget</h2>
        <span className="badge-bonus">Bonus</span>
      </div>
      <div className="search-row">
        <input inputMode="decimal" aria-label="Monthly budget in rupees" placeholder="e.g. 1200 (blank = off)" value={text} onChange={(e) => setText(e.target.value.replace(/[^\d.,-]/g, ''))} />
        <button className="btn primary" type="submit">Save</button>
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
      {bs && (
        <>
          <div className={`progress slim ${bs.left < 0 ? 'over' : bs.ratio >= 0.8 ? 'warnp' : ''}`} role="progressbar" aria-label="Budget used" aria-valuenow={Math.round(Math.min(bs.ratio, 1) * 100)} aria-valuemin={0} aria-valuemax={100}>
            <div className="progress-fill" style={{ width: `${Math.min(bs.ratio, 1) * 100}%` }} />
          </div>
          <p className="small muted">
            {formatINR(bs.spent, { whole: true })} of {formatINR(bs.budget, { whole: true })} spent this month ·{' '}
            {bs.left >= 0 ? `${formatINR(bs.perDay, { whole: true })}/day for ${bs.daysLeft} days` : `${formatINR(-bs.left, { whole: true })} over`}
          </p>
        </>
      )}
    </form>
  );
}

function DataTools({ data, onImport, onSample, onReset, notify }) {
  const fileRef = useRef(null);
  const download = (name, text, type) => {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const exportJSON = () => download(`moneywise-backup-${todayKey()}.json`, JSON.stringify(data, null, 2), 'application/json');
  const exportCSV = () => {
    const esc = (s) => `"${String(s).replace(/"/g, '""')}"`;
    const rows = [['Date', 'Type', 'Category', 'Amount (INR)', 'Note']].concat(
      data.entries.map((e) => [e.date, e.type === 'in' ? 'Money in' : 'Money out', e.category, (e.amount / 100).toFixed(2), e.note]),
    );
    download(`moneywise-${todayKey()}.csv`, rows.map((r) => r.map(esc).join(',')).join('\n'), 'text/csv');
  };
  const importFile = async (ev) => {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file) return;
    try {
      onImport(JSON.parse(await file.text()));
    } catch {
      notify('That file is not a MoneyWise backup.');
    }
  };
  return (
    <section className="card">
      <h2>Your data</h2>
      <p className="muted small">Everything stays in this browser. No account, no server. Back it up so clearing your browser never wipes your history.</p>
      <div className="tool-grid">
        <button className="btn ghost" onClick={exportJSON} disabled={!data.entries.length && !data.goal}>⬇️ Backup (JSON)</button>
        <button className="btn ghost" onClick={() => fileRef.current?.click()}>⬆️ Restore backup</button>
        <button className="btn ghost" onClick={exportCSV} disabled={!data.entries.length}>📄 Export CSV</button>
        <button className="btn ghost" onClick={onSample}>🧪 Load sample data</button>
        <button className="btn ghost danger" onClick={onReset}>🗑️ Delete everything</button>
      </div>
      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={importFile} />
    </section>
  );
}

export default function GoalPanel({ data, onSaveGoal, onRemoveGoal, onSaveBudget, onImport, onSample, onReset, notify }) {
  const [editing, setEditing] = useState(!data.goal);
  const b = badges(data);
  const tips = coachTips(data);
  const earned = b.filter((x) => x.earned).length;

  return (
    <div className="plan">
      <div className="col">
        {editing || !data.goal ? (
          <GoalForm
            key={data.goal?.createdAt ?? 'new'}
            goal={data.goal}
            onSave={(g) => { onSaveGoal(g); setEditing(false); }}
            onRemove={() => { onRemoveGoal(); setEditing(true); }}
          />
        ) : (
          <GoalCard goal={data.goal} entries={data.entries} onOpen={() => setEditing(true)} />
        )}

        <section className="card coach">
          <div className="card-head">
            <h2>🧠 Money coach</h2>
            <span className="badge-bonus">Bonus</span>
          </div>
          <p className="muted small">Practical next steps from your own entries. Runs on your device, nothing is sent anywhere.</p>
          <ol className="tips">
            {tips.map((t, i) => <li key={i}>{t}</li>)}
          </ol>
        </section>

        <BudgetForm key={data.budget ?? 'none'} budget={data.budget} entries={data.entries} onSave={onSaveBudget} />
      </div>

      <div className="col">
        <section className="card">
          <div className="card-head">
            <h2>Badges</h2>
            <span className="muted small">{earned}/{b.length} earned</span>
          </div>
          <ul className="badges">
            {b.map((x) => (
              <li key={x.id} className={x.earned ? 'earned' : ''} title={x.earned ? 'Earned' : x.hint}>
                <span className="b-icon" aria-hidden="true">{x.icon}</span>
                <span className="b-label">{x.label}</span>
                <span className="b-hint">{x.earned ? 'Earned ✓' : x.hint}</span>
              </li>
            ))}
          </ul>
        </section>
        <DataTools data={data} onImport={onImport} onSample={onSample} onReset={onReset} notify={notify} />
      </div>
    </div>
  );
}
