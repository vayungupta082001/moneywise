import { useCallback, useEffect, useRef, useState } from 'react';
import Dashboard from './components/Dashboard.jsx';
import History from './components/History.jsx';
import GoalPanel from './components/GoalPanel.jsx';
import EntryForm from './components/EntryForm.jsx';
import Modal from './components/Modal.jsx';
import { load, save, sanitize, newId, emptyData, STORAGE_KEY } from './lib/storage.js';
import { sampleData } from './lib/sample.js';
import { getCategory } from './lib/categories.js';
import { formatINR } from './lib/money.js';
import './components/App.css';

const TABS = [
  ['home', 'Home', '🏠'],
  ['history', 'History', '📒'],
  ['goal', 'Goal', '🎯'],
];

function useDayTick() {
  const [, setTick] = useState(0);
  useEffect(() => {
    const bump = () => setTick((t) => t + 1);
    const id = setInterval(bump, 60_000);
    document.addEventListener('visibilitychange', bump);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', bump);
    };
  }, []);
}

export default function App() {
  const [{ data, warning }, setState] = useState(() => load());
  const [tab, setTab] = useState('home');
  const [modal, setModal] = useState(null); // null | { mode: 'add' } | { mode: 'edit', entry }
  const [toast, setToast] = useState(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const toastTimer = useRef(null);
  useDayTick();

  const setData = useCallback((updater) => {
    setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater }));
  }, []);

  useEffect(() => {
    if (!save(data)) queueMicrotask(() => setSaveFailed(true));
  }, [data]);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try { setData(sanitize(JSON.parse(e.newValue))); } catch { /* ignore */ }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [setData]);

  const notify = useCallback((text, action) => {
    clearTimeout(toastTimer.current);
    setToast({ text, action, id: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), action ? 6000 : 3000);
  }, []);

  const addEntry = (value, { addAnother } = {}) => {
    const now = Date.now();
    setData((d) => ({ ...d, onboarded: true, entries: [...d.entries, { ...value, id: newId(), createdAt: now, updatedAt: 0 }] }));
    notify(`Saved: ${getCategory(value.category).label} ${value.type === 'in' ? '+' : '−'}${formatINR(value.amount)}`);
    if (!addAnother) setModal(null);
  };

  const updateEntry = (id, value) => {
    setData((d) => ({ ...d, entries: d.entries.map((e) => (e.id === id ? { ...e, ...value, updatedAt: Date.now() } : e)) }));
    setModal(null);
    notify('Changes saved');
  };

  const deleteEntry = (entry) => {
    setData((d) => ({ ...d, entries: d.entries.filter((e) => e.id !== entry.id) }));
    setModal(null);
    notify(`Deleted ${getCategory(entry.category).label} ${formatINR(entry.amount)}`, {
      label: 'Undo',
      run: () => setData((d) => (d.entries.some((e) => e.id === entry.id) ? d : { ...d, entries: [...d.entries, entry] })),
    });
  };

  const loadSample = () => {
    if (data.entries.length && !window.confirm('Replace your current entries with sample data? Back up first if you want to keep them.')) return;
    setData(sampleData());
    setTab('home');
    notify('Sample data loaded (fictional student, Kabir)');
  };

  const resetAll = () => {
    if (!window.confirm('Delete ALL entries, your goal and budget from this browser? This cannot be undone.')) return;
    setData(emptyData());
    notify('All data deleted');
  };

  const importData = (raw) => {
    const clean = sanitize(raw);
    if (!clean.entries.length && !clean.goal) return notify('No valid entries found in that file.');
    if (!window.confirm(`Restore ${clean.entries.length} entries from this backup? This replaces current data.`)) return;
    setData({ ...clean, onboarded: true });
    notify(`Restored ${clean.entries.length} entries`);
  };

  const showWelcome = !data.onboarded && data.entries.length === 0;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo" aria-hidden="true">₹</span>
          <div>
            <h1>MoneyWise</h1>
            <p>Pocket money &amp; savings tracker</p>
          </div>
        </div>
        <nav className="tabs-top" aria-label="Sections">
          {TABS.map(([id, label]) => (
            <button key={id} className={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
          <button className="btn primary add-top" onClick={() => setModal({ mode: 'add' })}>+ Add entry</button>
        </nav>
      </header>

      {(warning || saveFailed) && (
        <div className="banner" role="status">
          {saveFailed ? 'Your browser is blocking storage (private mode or full), so entries may not be saved after refresh.' : warning}
        </div>
      )}

      <main className="main">
        {showWelcome ? (
          <section className="welcome card">
            <p className="big-emoji">🪙</p>
            <h2>Where does your pocket money go?</h2>
            <p className="muted">
              Log money in and out, see where it goes, and get a clear daily target for the thing you're saving for. Private by design: no login,
              and your data never leaves this browser.
            </p>
            <div className="welcome-actions">
              <button className="btn primary" onClick={() => { setData((d) => ({ ...d, onboarded: true })); setModal({ mode: 'add' }); }}>
                Add my first entry
              </button>
              <button className="btn ghost" onClick={loadSample}>Try with sample data</button>
            </div>
          </section>
        ) : tab === 'home' ? (
          <Dashboard data={data} onOpenGoal={() => setTab('goal')} onAdd={() => setModal({ mode: 'add' })} />
        ) : tab === 'history' ? (
          <History entries={data.entries} onAdd={() => setModal({ mode: 'add' })} onEdit={(entry) => setModal({ mode: 'edit', entry })} onDelete={deleteEntry} />
        ) : (
          <GoalPanel
            data={data}
            notify={notify}
            onSaveGoal={(g) => { setData((d) => ({ ...d, onboarded: true, goal: { ...g, createdAt: d.goal?.createdAt ?? Date.now() } })); notify('Goal saved'); }}
            onRemoveGoal={() => { setData((d) => ({ ...d, goal: null })); notify('Goal removed'); }}
            onSaveBudget={(b) => { setData((d) => ({ ...d, budget: b })); notify(b ? 'Budget saved' : 'Budget turned off'); }}
            onImport={importData}
            onSample={loadSample}
            onReset={resetAll}
          />
        )}
      </main>

      <nav className="bottom-nav" aria-label="Sections">
        {TABS.slice(0, 1).concat([['add']], TABS.slice(1)).map(([id, label, icon]) =>
          id === 'add' ? (
            <button key="add" className="fab" aria-label="Add entry" onClick={() => setModal({ mode: 'add' })}>+</button>
          ) : (
            <button key={id} className={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
              <span aria-hidden="true">{icon}</span>
              {label}
            </button>
          ),
        )}
      </nav>

      {modal && (
        <Modal title={modal.mode === 'add' ? 'Add entry' : 'Edit entry'} onClose={() => setModal(null)}>
          {modal.mode === 'add' ? (
            <EntryForm onSubmit={addEntry} onCancel={() => setModal(null)} />
          ) : (
            <EntryForm
              initial={modal.entry}
              onSubmit={(v) => updateEntry(modal.entry.id, v)}
              onDelete={() => deleteEntry(modal.entry)}
              onCancel={() => setModal(null)}
            />
          )}
        </Modal>
      )}

      {toast && (
        <div className="toast" role="status" key={toast.id}>
          <span>{toast.text}</span>
          {toast.action && (
            <button onClick={() => { toast.action.run(); setToast(null); }}>{toast.action.label}</button>
          )}
        </div>
      )}
    </div>
  );
}
