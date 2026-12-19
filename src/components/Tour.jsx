import { useState } from 'react';
import './Tour.css';

const STEPS = [
  {
    icon: '👋',
    title: 'Welcome to MoneyWise',
    text: 'Track your pocket money in 3 steps: log what comes in and goes out, set a savings goal, and follow the daily target. No login needed. Everything is saved in this browser.',
  },
  {
    icon: '➕',
    title: 'Add an entry',
    text: 'Tap the + button (bottom of the screen on phones, "+ Add entry" on laptops). Choose Money in or Money out, type the amount, pick a category and save. Use "Save & add another" to log several at once.',
    tab: null,
  },
  {
    icon: '🏠',
    title: 'Home: your dashboard',
    text: 'See your balance, total received and total spent, a chart of where your money goes, and smart alerts like "Save ₹55 a day to reach your goal".',
    tab: 'home',
  },
  {
    icon: '📒',
    title: 'History: find and fix entries',
    text: 'All entries, newest first. Search, or filter by type, category and dates. Tap an entry to edit it, or use the bin icon to delete (you can undo).',
    tab: 'history',
  },
  {
    icon: '🤝',
    title: 'Dues: lent and borrowed money',
    text: 'Lent ₹100 to a friend, or owe the canteen? Add it in Dues with an optional due date. Record part payments, mark it settled, and get reminders when something is due or overdue.',
    tab: 'dues',
  },
  {
    icon: '🎯',
    title: 'Goal: plan your savings',
    text: 'Set what you\'re saving for, how much, and by when. MoneyWise works out how much to save each day. You can also set a monthly budget and read tips from the money coach.',
    tab: 'goal',
  },
  {
    icon: '🔔',
    title: 'Notifications',
    text: 'The bell at the top shows a daily check-in with today\'s savings target, plus badge unlocks. Turn on browser notifications there to get a reminder at a time you choose.',
  },
  {
    icon: '🏅',
    title: 'Badges and levels',
    text: 'Earn badges for logging, saving and no-spend days. Each badge gives XP that levels you up from Beginner to MoneyWise Master. See them all in the Goal tab.',
    tab: 'goal',
  },
  {
    icon: '💾',
    title: 'Keep your data safe',
    text: 'Your data lives only in this browser. Use "Backup" in the Goal tab now and then, so clearing your browser never wipes your history. Tap ? any time to see this guide again.',
  },
];

export default function Tour({ onClose, onGoTo }) {
  const [i, setI] = useState(0);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;

  return (
    <div className="tour">
      <div className="tour-icon" aria-hidden="true">{step.icon}</div>
      <h3>{step.title}</h3>
      <p>{step.text}</p>

      <div className="tour-dots" role="tablist" aria-label="Guide steps">
        {STEPS.map((s, n) => (
          <button
            key={s.title}
            role="tab"
            aria-selected={n === i}
            aria-label={`Step ${n + 1}: ${s.title}`}
            className={n === i ? 'on' : ''}
            onClick={() => setI(n)}
          />
        ))}
      </div>

      <div className="tour-actions">
        {i > 0 ? (
          <button className="btn ghost" onClick={() => setI(i - 1)}>Back</button>
        ) : (
          <button className="btn ghost" onClick={onClose}>Skip</button>
        )}
        {step.tab && (
          <button className="link" onClick={() => onGoTo(step.tab)}>Show me</button>
        )}
        <button className="btn primary" onClick={() => (last ? onClose() : setI(i + 1))}>
          {last ? 'Got it' : 'Next'}
        </button>
      </div>
      <p className="tour-count muted small">{i + 1} of {STEPS.length}</p>
    </div>
  );
}
