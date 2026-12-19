import { useMemo, useState } from 'react';
import { ALL_CATEGORIES, CATEGORIES, getCategory } from '../lib/categories.js';
import { filterEntries, sortNewestFirst, totals } from '../lib/finance.js';
import { lastNDaysRange, monthRange, relativeDay, todayKey } from '../lib/dates.js';
import { formatINR } from '../lib/money.js';
import './History.css';

const EMPTY = { search: '', type: 'all', category: 'all', from: '', to: '' };

export default function History({ entries, onEdit, onDelete, onAdd }) {
  const [f, setF] = useState(EMPTY);
  const [open, setOpen] = useState(false);
  const today = todayKey();

  const set = (k, v) => {
    const next = { ...f, [k]: v };
    if (k === 'type' && v !== 'all' && next.category !== 'all' && getCategory(next.category) && !CATEGORIES[v].some((c) => c.id === next.category))
      next.category = 'all';
    setF(next);
  };
  const rangeError = f.from && f.to && f.from > f.to ? '“From” date is after “To” date.' : '';
  const active = Object.keys(EMPTY).filter((k) => f[k] !== EMPTY[k]).length;

  const list = useMemo(
    () => (rangeError ? [] : sortNewestFirst(filterEntries(entries, f))),
    [entries, f, rangeError],
  );
  const t = totals(list);

  const groups = [];
  for (const e of list) {
    const g = groups[groups.length - 1];
    if (g && g.date === e.date) g.items.push(e);
    else groups.push({ date: e.date, items: [e] });
  }

  const week = lastNDaysRange(7, today);
  const month = monthRange(today);
  const quick = [
    ['All', '', ''],
    ['This week', week.from, week.to],
    ['This month', month.from, month.to],
  ];
  const cats = f.type === 'all' ? ALL_CATEGORIES : CATEGORIES[f.type];

  return (
    <div className="history">
      <div className="card filters">
        <div className="search-row">
          <input
            type="search"
            placeholder="Search notes, categories, amounts…"
            aria-label="Search entries"
            value={f.search}
            onChange={(e) => set('search', e.target.value)}
          />
          <button className={`btn ghost filter-toggle ${active ? 'has' : ''}`} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
            Filters{active ? ` (${active})` : ''}
          </button>
        </div>
        <div className="quick">
          {quick.map(([label, from, to]) => (
            <button key={label} className={`mini ${f.from === from && f.to === to ? 'on' : ''}`} onClick={() => setF({ ...f, from, to })}>
              {label}
            </button>
          ))}
        </div>
        <div className={`filter-grid ${open ? 'open' : ''}`}>
          <label>
            <span className="label">Type</span>
            <select value={f.type} onChange={(e) => set('type', e.target.value)}>
              <option value="all">All</option>
              <option value="in">Money in</option>
              <option value="out">Money out</option>
            </select>
          </label>
          <label>
            <span className="label">Category</span>
            <select value={f.category} onChange={(e) => set('category', e.target.value)}>
              <option value="all">All categories</option>
              {cats.map((c) => (
                <option key={c.id} value={c.id}>{c.icon} {c.label}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="label">From</span>
            <input type="date" value={f.from} max={today} onChange={(e) => set('from', e.target.value)} />
          </label>
          <label>
            <span className="label">To</span>
            <input type="date" value={f.to} max={today} onChange={(e) => set('to', e.target.value)} />
          </label>
          {active > 0 && (
            <button className="link clear" onClick={() => setF(EMPTY)}>Clear all filters</button>
          )}
        </div>
        {rangeError && <p className="field-error" role="alert">{rangeError}</p>}
      </div>

      <div className="summary-bar">
        <span>{list.length} {list.length === 1 ? 'entry' : 'entries'}</span>
        <span className="in-text">+{formatINR(t.received, { whole: true })}</span>
        <span className="out-text">−{formatINR(t.spent, { whole: true })}</span>
      </div>

      {entries.length === 0 ? (
        <div className="empty card">
          <p className="big-emoji">📒</p>
          <p>No entries yet.</p>
          <button className="btn primary" onClick={onAdd}>Add your first entry</button>
        </div>
      ) : list.length === 0 ? (
        <div className="empty card">
          <p>No entries match these filters.</p>
          <button className="btn ghost" onClick={() => setF(EMPTY)}>Clear filters</button>
        </div>
      ) : (
        groups.map((g) => (
          <section key={g.date} className="day-group">
            <h3 className="day-head">
              <span>{relativeDay(g.date, today)}</span>
            </h3>
            <ul className="entries card">
              {g.items.map((e) => {
                const c = getCategory(e.category);
                return (
                  <li key={e.id} className="entry">
                    <button className="entry-main" onClick={() => onEdit(e)} aria-label={`Edit ${c.label} ${formatINR(e.amount)}`}>
                      <span className="entry-icon" style={{ '--c': c.color }} aria-hidden="true">{c.icon}</span>
                      <span className="entry-text">
                        <span className="entry-cat">{c.label}</span>
                        {e.note && <span className="entry-note">{e.note}</span>}
                      </span>
                      <span className={`entry-amt ${e.type}`}>
                        {e.type === 'in' ? '+' : '−'}{formatINR(e.amount)}
                      </span>
                    </button>
                    <div className="entry-actions">
                      <button className="icon-btn" onClick={() => onEdit(e)} aria-label="Edit entry" title="Edit">✏️</button>
                      <button className="icon-btn" onClick={() => onDelete(e)} aria-label="Delete entry" title="Delete">🗑️</button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
