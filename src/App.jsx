import { useCallback, useEffect, useRef, useState } from 'react';
import Dashboard from './components/Dashboard.jsx';
import History from './components/History.jsx';
import GoalPanel from './components/GoalPanel.jsx';
import EntryForm from './components/EntryForm.jsx';
import Modal from './components/Modal.jsx';
import NotificationPanel from './components/NotificationPanel.jsx';
import Tour from './components/Tour.jsx';
import Debts, { DebtForm } from './components/Debts.jsx';
import { load, save, sanitize, newId, emptyData, STORAGE_KEY } from './lib/storage.js';
import { sampleData } from './lib/sample.js';
import { getCategory } from './lib/categories.js';
import { formatINR } from './lib/money.js';
import { todayKey } from './lib/dates.js';
import { badges, levelInfo } from './lib/badges.js';
import { addNotes, dailyCheckIn, isReminderDue, makeNote, showBrowserNotification } from './lib/notifications.js';
import './components/App.css';

const TOUR_KEY = 'moneywise:tourSeen';

function tourSeenBefore() {
  try { return localStorage.getItem(TOUR_KEY) === '1'; } catch { return false; }
}

const TABS = [
  ['home', 'Home', '🏠'],
  ['history', 'History', '📒'],
  ['dues', 'Dues', '🤝'],
  ['goal', 'Goal', '🎯'],
];

function useDayTick() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const bump = () => setTick((t) => t + 1);
    const id = setInterval(bump, 60_000);
    document.addEventListener('visibilitychange', bump);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', bump);
    };
  }, []);
  return tick;
}

export default function App() {
  const [{ data, warning }, setState] = useState(() => load());
  const [tab, setTab] = useState('home');
  const [modal, setModal] = useState(null); // add | edit | debt-add | debt-edit | notifications | help
  const [toast, setToast] = useState(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [oldTab, setOldTab] = useState(false);
  const dataRef = useRef(data);
  const toastTimer = useRef(null);
  const tourShown = useRef(false);
  const tick = useDayTick();
  const today = todayKey();

  const setData = useCallback((updater) => {
    setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater }));
  }, []);

  useEffect(() => {
    dataRef.current = data;
    if (!save(data)) queueMicrotask(() => setSaveFailed(true));
  }, [data]);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try {
        const raw = JSON.parse(e.newValue);
        // Written by an older version of the app in another tab: don't let it wipe newer data
        if (!('debts' in raw)) {
          setOldTab(true);
          return;
        }
        const incoming = sanitize(raw);
        setData((d) => ({ ...incoming, tourSeen: d.tourSeen || incoming.tourSeen }));
      } catch { /* ignore */ }
    };
    // Coming back to this tab: make sure storage has this tab's (newer) data
    const onVisible = () => document.visibilityState === 'visible' && save(dataRef.current);
    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [setData]);

  const notify = useCallback((text, action) => {
    clearTimeout(toastTimer.current);
    setToast({ text, action, id: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), action ? 6000 : 3000);
  }, []);

  // Daily check-in, once per day
  useEffect(() => {
    if (!data.onboarded || !data.reminder.enabled || data.lastDigest === today) return;
    setData((d) => (d.lastDigest === today ? d : { ...d, lastDigest: today, inbox: addNotes(d.inbox, [dailyCheckIn(d, today)]) }));
  }, [today, data.onboarded, data.reminder.enabled, data.lastDigest, setData]);

  // Browser notification at the chosen time (only while the app is open)
  useEffect(() => {
    if (!data.onboarded || !isReminderDue(data.reminder, data.lastPush)) return;
    const note = dailyCheckIn(data, today);
    showBrowserNotification('MoneyWise: daily check-in', note.text);
    setData((d) => ({ ...d, lastPush: today }));
  }, [tick, today, data, setData]);

  // Celebrate newly earned badges
  useEffect(() => {
    const list = badges(data);
    const earned = list.filter((b) => b.earned).map((b) => b.id);
    if (data.seenBadges === null) {
      setData((d) => ({ ...d, seenBadges: earned }));
      return;
    }
    const fresh = list.filter((b) => b.earned && !data.seenBadges.includes(b.id));
    if (!fresh.length) return;
    const before = levelInfo(list.map((b) => ({ ...b, earned: data.seenBadges.includes(b.id) })));
    const after = levelInfo(list);
    const xp = fresh.reduce((sum, b) => sum + b.xp, 0);
    const notes = fresh.length > 3
      ? [makeNote('badge', '🏅', `${fresh.length} badges unlocked`, `${fresh.map((b) => `${b.icon} ${b.label}`).join(', ')}. +${xp} XP in total.`)]
      : fresh.map((b) => makeNote('badge', b.icon, `Badge unlocked: ${b.label}`, `+${b.xp} XP for: ${b.hint.toLowerCase()}.`));
    if (after.levelNo > before.levelNo)
      notes.unshift(makeNote('badge', after.level.icon, `Level up! You're now a ${after.level.name}`, `You have ${after.xp} XP. Keep going!`));
    setData((d) => ({ ...d, seenBadges: [...new Set([...(d.seenBadges ?? []), ...earned])], inbox: addNotes(d.inbox, notes) }));
    notify(
      after.levelNo > before.levelNo
        ? `${after.level.icon} Level up: ${after.level.name}! (+${xp} XP)`
        : fresh.length === 1
          ? `${fresh[0].icon} Badge unlocked: ${fresh[0].label} (+${xp} XP)`
          : `🏅 ${fresh.length} badges unlocked! (+${xp} XP)`,
    );
  }, [data, setData, notify]);

  // Show the guide automatically once for new users (never more than once per visit)
  useEffect(() => {
    if (tourShown.current || !data.onboarded || data.tourSeen || modal || tourSeenBefore()) return;
    tourShown.current = true;
    queueMicrotask(() => setModal({ mode: 'help' }));
  }, [data.onboarded, data.tourSeen, modal]);

  const closeModal = () => {
    if (modal?.mode === 'help') {
      try { localStorage.setItem(TOUR_KEY, '1'); } catch { /* ignore */ }
      if (!data.tourSeen) setData((d) => ({ ...d, tourSeen: true }));
    }
    if (modal?.mode === 'notifications') setData((d) => ({ ...d, inbox: d.inbox.map((n) => ({ ...n, read: true })) }));
    setModal(null);
  };

  const openBadges = () => {
    setTab('goal');
    setTimeout(() => document.getElementById('badges')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  const logEntry = (type, category, amount, note) => ({
    id: newId(), date: today, type, category, amount, note: note.slice(0, 60), createdAt: Date.now(), updatedAt: 0,
  });

  const addDebt = (value, { log }) => {
    const debt = { ...value, id: newId(), settled: false, payments: [], createdAt: Date.now() };
    const entry = log && (value.direction === 'lent'
      ? logEntry('out', 'other-out', value.amount, `Lent to ${value.person}`)
      : logEntry('in', 'other-in', value.amount, `Borrowed from ${value.person}`));
    setData((d) => ({ ...d, onboarded: true, debts: [...d.debts, debt], entries: entry ? [...d.entries, { ...entry, date: value.date }] : d.entries }));
    setModal(null);
    notify(value.direction === 'lent' ? `Saved: ${value.person} owes you ${formatINR(value.amount)}` : `Saved: you owe ${value.person} ${formatINR(value.amount)}`);
  };

  const updateDebt = (id, value) => {
    setData((d) => ({ ...d, debts: d.debts.map((x) => (x.id === id ? { ...x, ...value } : x)) }));
    setModal(null);
    notify('Changes saved');
  };

  const deleteDebt = (debt) => {
    setData((d) => ({ ...d, debts: d.debts.filter((x) => x.id !== debt.id) }));
    setModal(null);
    notify(`Deleted due with ${debt.person}`, {
      label: 'Undo',
      run: () => setData((d) => (d.debts.some((x) => x.id === debt.id) ? d : { ...d, debts: [...d.debts, debt] })),
    });
  };

  const payDebt = (debt, amount, { log }) => {
    const entry = log && (debt.direction === 'lent'
      ? logEntry('in', 'other-in', amount, `${debt.person} paid back`)
      : logEntry('out', 'other-out', amount, `Paid back ${debt.person}`));
    setData((d) => ({
      ...d,
      debts: d.debts.map((x) => (x.id === debt.id ? { ...x, payments: [...x.payments, { id: newId(), amount, date: today }] } : x)),
      entries: entry ? [...d.entries, entry] : d.entries,
    }));
    notify(`Recorded ${formatINR(amount)} ${debt.direction === 'lent' ? `from ${debt.person}` : `to ${debt.person}`}`);
  };

  const settleDebt = (debt) => {
    setData((d) => ({ ...d, debts: d.debts.map((x) => (x.id === debt.id ? { ...x, settled: true } : x)) }));
    notify(`Settled with ${debt.person}`, {
      label: 'Undo',
      run: () => setData((d) => ({ ...d, debts: d.debts.map((x) => (x.id === debt.id ? { ...x, settled: false } : x)) })),
    });
  };

  const people = [...new Set(data.debts.map((x) => x.person))];

  const unread = data.inbox.filter((n) => !n.read).length;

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
    setData((d) => ({ ...d, ...sampleData(), lastDigest: '', seenBadges: d.seenBadges ?? [] }));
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
    setData((d) => ({ ...clean, onboarded: true, tourSeen: true, reminder: d.reminder, seenBadges: d.seenBadges }));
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
        <div className="top-actions">
          <button className="top-icon" onClick={() => setModal({ mode: 'help' })} aria-label="How to use MoneyWise" title="How to use">?</button>
          <button
            className="top-icon"
            onClick={() => setModal({ mode: 'notifications' })}
            aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
            title="Notifications"
          >
            🔔
            {unread > 0 && <span className="dot-count">{unread > 9 ? '9+' : unread}</span>}
          </button>
        </div>
      </header>

      {oldTab && (
        <div className="banner" role="status">
          MoneyWise is open in another tab with an older version. Close that tab so it doesn't overwrite your data.{' '}
          <button className="link" onClick={() => { save(dataRef.current); setOldTab(false); }}>Done</button>
        </div>
      )}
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
            <button className="link" onClick={() => setModal({ mode: 'help' })}>How does it work?</button>
          </section>
        ) : tab === 'home' ? (
          <Dashboard data={data} onOpenGoal={() => setTab('goal')} onOpenBadges={openBadges} onAdd={() => setModal({ mode: 'add' })} />
        ) : tab === 'dues' ? (
          <Debts
            debts={data.debts}
            onAdd={() => setModal({ mode: 'debt-add' })}
            onEdit={(debt) => setModal({ mode: 'debt-edit', debt })}
            onPay={payDebt}
            onSettle={settleDebt}
          />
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
        {TABS.slice(0, 2).concat([['add']], TABS.slice(2)).map(([id, label, icon]) =>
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
        <Modal
          title={{ add: 'Add entry', edit: 'Edit entry', 'debt-add': 'Lent or borrowed', 'debt-edit': 'Edit due', notifications: 'Notifications', help: 'How to use MoneyWise' }[modal.mode]}
          onClose={closeModal}
        >
          {modal.mode === 'add' && <EntryForm onSubmit={addEntry} onCancel={closeModal} />}
          {modal.mode === 'edit' && (
            <EntryForm
              initial={modal.entry}
              onSubmit={(v) => updateEntry(modal.entry.id, v)}
              onDelete={() => deleteEntry(modal.entry)}
              onCancel={closeModal}
            />
          )}
          {modal.mode === 'debt-add' && <DebtForm people={people} onSubmit={addDebt} onCancel={closeModal} />}
          {modal.mode === 'debt-edit' && (
            <DebtForm
              initial={modal.debt}
              people={people}
              onSubmit={(v) => updateDebt(modal.debt.id, v)}
              onDelete={() => deleteDebt(modal.debt)}
              onCancel={closeModal}
            />
          )}
          {modal.mode === 'notifications' && (
            <NotificationPanel
              inbox={data.inbox}
              reminder={data.reminder}
              onReminderChange={(reminder) => setData((d) => ({ ...d, reminder }))}
              onMarkAllRead={() => setData((d) => ({ ...d, inbox: d.inbox.map((n) => ({ ...n, read: true })) }))}
              onClear={() => setData((d) => ({ ...d, inbox: [] }))}
              onTestPush={() => showBrowserNotification('MoneyWise reminders are on', `You'll get a daily check-in at ${data.reminder.time}.`)}
            />
          )}
          {modal.mode === 'help' && (
            <Tour
              onClose={closeModal}
              onGoTo={(t) => { closeModal(); if (!showWelcome) setTab(t); }}
            />
          )}
        </Modal>
      )}

      {toast && (
        <div className={`toast ${modal ? 'top' : ''}`} role="status" key={toast.id}>
          <span>{toast.text}</span>
          {toast.action && (
            <button onClick={() => { toast.action.run(); setToast(null); }}>{toast.action.label}</button>
          )}
        </div>
      )}
    </div>
  );
}
