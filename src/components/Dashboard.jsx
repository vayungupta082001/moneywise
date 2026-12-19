import { totals, goalStatus, buildAlerts, budgetStatus, noSpendStreak } from '../lib/finance.js';
import { formatINR } from '../lib/money.js';
import { formatDate } from '../lib/dates.js';
import { CategoryChart, WeekChart } from './Charts.jsx';
import { LevelCard } from './Badges.jsx';
import './Dashboard.css';

export function Alerts({ alerts }) {
  return (
    <section className="card" aria-labelledby="alerts-h">
      <div className="card-head">
        <h2 id="alerts-h">Smart alerts</h2>
        <span className="muted small">Updates live</span>
      </div>
      <ul className="alerts" aria-live="polite">
        {alerts.map((a) => (
          <li key={a.id} className={`alert ${a.tone}`}>
            <span className="alert-icon" aria-hidden="true">{a.icon}</span>
            <div>
              <p>{a.text}</p>
              {a.sub && <p className="alert-sub">{a.sub}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function GoalCard({ goal, entries, onOpen }) {
  const gs = goalStatus(goal, entries);
  if (!gs)
    return (
      <section className="card goal-card empty">
        <div>
          <h2>No savings goal yet</h2>
          <p className="muted">Pick something you want and a date, and MoneyWise works out the daily amount.</p>
        </div>
        <button className="btn primary" onClick={onOpen}>Set a goal</button>
      </section>
    );
  const pct = Math.round(gs.progress * 100);
  return (
    <section className="card goal-card">
      <div className="card-head">
        <h2>🎯 {goal.name}</h2>
        <button className="link" onClick={onOpen}>Edit</button>
      </div>
      <div className="goal-nums">
        <strong>{formatINR(gs.saved, { whole: true })}</strong>
        <span className="muted"> of {formatINR(goal.target, { whole: true })}</span>
        <span className="goal-pct">{pct}%</span>
      </div>
      <div
        className={`progress ${gs.reached ? 'done' : ''}`}
        role="progressbar"
        aria-label={`Progress towards ${goal.name}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div className="progress-fill" style={{ width: `${pct}%` }} />
        {[25, 50, 75].map((m) => (
          <span key={m} className={`tick ${pct >= m ? 'hit' : ''}`} style={{ left: `${m}%` }} />
        ))}
      </div>
      <div className="goal-meta">
        <span>
          {gs.reached ? 'Goal reached 🎉' : gs.daysLeft > 0 ? `${gs.daysLeft} day${gs.daysLeft === 1 ? '' : 's'} left` : gs.daysLeft === 0 ? 'Due today' : 'Date passed'}
        </span>
        <span className="muted">by {formatDate(goal.date)}</span>
        {!gs.reached && gs.daysLeft > 0 && <span className="pill">{formatINR(gs.perDay, { whole: true })}/day</span>}
      </div>
    </section>
  );
}

export default function Dashboard({ data, onOpenGoal, onOpenBadges, onAdd }) {
  const { entries, goal, budget } = data;
  const t = totals(entries);
  const alerts = buildAlerts(data);
  const bs = budgetStatus(budget, entries);
  const streak = noSpendStreak(entries);

  return (
    <div className="dash">
      <section className="hero" aria-label="Totals">
        <div className="hero-main">
          <span className="hero-label">Current balance</span>
          <strong className={`hero-balance ${t.balance < 0 ? 'neg' : ''}`}>{formatINR(t.balance)}</strong>
        </div>
        <div className="hero-split">
          <div>
            <span className="hero-label">↓ Total received</span>
            <strong className="in-text">{formatINR(t.received)}</strong>
          </div>
          <div>
            <span className="hero-label">↑ Total spent</span>
            <strong className="out-text">{formatINR(t.spent)}</strong>
          </div>
        </div>
        <div className="hero-chips">
          {bs && (
            <span className={`hchip ${bs.left < 0 ? 'bad' : bs.ratio >= 0.8 ? 'warn' : ''}`}>
              Budget: {formatINR(Math.max(bs.left, 0), { whole: true })} left this month
            </span>
          )}
          {streak.current > 0 && <span className="hchip">🔥 {streak.current}-day no-spend streak</span>}
        </div>
        <button className="btn hero-add" onClick={onAdd}>+ Add entry</button>
      </section>

      <div className="dash-grid">
        <div className="col">
          <GoalCard goal={goal} entries={entries} onOpen={onOpenGoal} />
          <Alerts alerts={alerts} />
          <LevelCard data={data} onOpen={onOpenBadges} />
        </div>
        <div className="col">
          <CategoryChart entries={entries} />
          <WeekChart entries={entries} />
        </div>
      </div>
    </div>
  );
}
