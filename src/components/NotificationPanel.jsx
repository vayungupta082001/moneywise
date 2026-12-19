import { useState } from 'react';
import { timeAgo } from '../lib/notifications.js';
import './NotificationPanel.css';

const pushSupported = typeof window !== 'undefined' && 'Notification' in window;

export default function NotificationPanel({ inbox, reminder, onReminderChange, onMarkAllRead, onClear, onTestPush }) {
  const [permission, setPermission] = useState(pushSupported ? Notification.permission : 'unsupported');
  const unread = inbox.filter((n) => !n.read).length;

  const togglePush = async (on) => {
    if (!on) return onReminderChange({ ...reminder, push: false });
    if (!pushSupported) return;
    let p = Notification.permission;
    if (p === 'default') p = await Notification.requestPermission();
    setPermission(p);
    if (p === 'granted') {
      onReminderChange({ ...reminder, push: true });
      onTestPush();
    }
  };

  return (
    <div className="notif">
      <section className="notif-settings">
        <label className="switch-row">
          <span>
            <strong>Daily check-in</strong>
            <span className="muted small">A savings reminder in this inbox every day</span>
          </span>
          <input
            type="checkbox"
            className="switch"
            checked={reminder.enabled}
            onChange={(e) => onReminderChange({ ...reminder, enabled: e.target.checked, push: e.target.checked && reminder.push })}
          />
        </label>

        {reminder.enabled && (
          <>
            <label className="switch-row">
              <span>
                <strong>Browser notification</strong>
                <span className="muted small">
                  {permission === 'denied'
                    ? 'Blocked in browser settings. Allow notifications for this site to turn it on.'
                    : permission === 'unsupported'
                      ? 'Not supported in this browser.'
                      : 'Pops up at your chosen time while MoneyWise is open'}
                </span>
              </span>
              <input
                type="checkbox"
                className="switch"
                checked={reminder.push && permission === 'granted'}
                disabled={permission === 'denied' || permission === 'unsupported'}
                onChange={(e) => togglePush(e.target.checked)}
              />
            </label>
            <label className="switch-row">
              <span>
                <strong>Reminder time</strong>
              </span>
              <input
                type="time"
                className="time-input"
                value={reminder.time}
                onChange={(e) => e.target.value && onReminderChange({ ...reminder, time: e.target.value })}
              />
            </label>
          </>
        )}
      </section>

      <div className="notif-head">
        <span className="label">Inbox {unread > 0 && `· ${unread} new`}</span>
        {inbox.length > 0 && (
          <div>
            {unread > 0 && <button className="link" onClick={onMarkAllRead}>Mark all read</button>}
            <button className="link" onClick={onClear}>Clear</button>
          </div>
        )}
      </div>

      {inbox.length === 0 ? (
        <p className="empty-sm">No notifications yet. Your first daily check-in arrives once you start using the app.</p>
      ) : (
        <ul className="notif-list">
          {inbox.map((n) => (
            <li key={n.id} className={`notif-item ${n.read ? '' : 'unread'} ${n.kind}`}>
              <span className="notif-icon" aria-hidden="true">{n.icon}</span>
              <div className="notif-body">
                <div className="notif-title">
                  <strong>{n.title}</strong>
                  <span className="muted small">{timeAgo(n)}</span>
                </div>
                {n.text.split('\n').map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
