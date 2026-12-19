import { badges, levelInfo, nextBadge, LEVELS } from '../lib/badges.js';
import './Badges.css';

function LevelBar({ info }) {
  return (
    <div className="level-bar" role="progressbar" aria-label="Progress to next level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(info.progress * 100)}>
      <div style={{ width: `${info.progress * 100}%` }} />
    </div>
  );
}

export function LevelCard({ data, onOpen }) {
  const list = badges(data);
  const info = levelInfo(list);
  const next = nextBadge(list);
  const earned = list.filter((b) => b.earned).length;

  return (
    <button className="card level-card" onClick={onOpen} aria-label="Open badges">
      <span className="level-icon" aria-hidden="true">{info.level.icon}</span>
      <span className="level-text">
        <span className="level-name">
          Level {info.levelNo} · {info.level.name}
          <span className="muted small"> {earned}/{list.length} badges</span>
        </span>
        <LevelBar info={info} />
        <span className="muted small">
          {info.next ? `${info.xp} / ${info.next.min} XP to ${info.next.name}` : `${info.xp} XP · top level reached`}
          {next && ` · Next: ${next.icon} ${next.label}`}
        </span>
      </span>
    </button>
  );
}

export function BadgeGrid({ data }) {
  const list = badges(data);
  const info = levelInfo(list);
  const earned = list.filter((b) => b.earned);
  const locked = list.filter((b) => !b.earned).sort((a, b) => b.current / b.target - a.current / a.target);

  return (
    <section className="card" id="badges">
      <div className="card-head">
        <h2>Badges</h2>
        <span className="muted small">{earned.length}/{list.length} earned · {info.xp} XP</span>
      </div>

      <div className="level-full">
        <span className="level-icon" aria-hidden="true">{info.level.icon}</span>
        <div>
          <strong>Level {info.levelNo}: {info.level.name}</strong>
          <LevelBar info={info} />
          <span className="muted small">
            {info.next ? `${info.next.min - info.xp} XP to ${info.next.icon} ${info.next.name}` : 'You reached the top level!'}
          </span>
        </div>
      </div>
      <ol className="level-steps" aria-label="All levels">
        {LEVELS.map((l, n) => (
          <li key={l.name} className={n < info.levelNo ? 'done' : ''} title={`${l.name}: ${l.min} XP`}>
            <span aria-hidden="true">{l.icon}</span>
            <span className="small">{l.min}</span>
          </li>
        ))}
      </ol>

      <ul className="badges">
        {[...earned, ...locked].map((b) => (
          <li key={b.id} className={b.earned ? 'earned' : ''}>
            <span className="b-icon" aria-hidden="true">{b.icon}</span>
            <span className="b-label">{b.label}</span>
            {b.earned ? (
              <span className="b-hint">+{b.xp} XP ✓</span>
            ) : (
              <>
                <span className="b-hint">{b.hint}</span>
                {b.target > 1 && (
                  <span className="b-prog" aria-label={`${Math.round((b.current / b.target) * 100)}% done`}>
                    <span style={{ width: `${(b.current / b.target) * 100}%` }} />
                  </span>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
