import { useState } from 'react';
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from 'recharts';
import { spendByCategory, last7DaysSeries } from '../lib/finance.js';
import { inRange, lastNDaysRange, monthRange } from '../lib/dates.js';
import { formatINR } from '../lib/money.js';
import './Charts.css';

const PERIODS = [
  ['all', 'All time'],
  ['month', 'This month'],
  ['week', 'This week'],
];

export function CategoryChart({ entries }) {
  const [period, setPeriod] = useState('all');
  const scoped =
    period === 'all' ? entries : entries.filter((e) => inRange(e.date, period === 'week' ? lastNDaysRange(7) : monthRange()));
  const { rows, total } = spendByCategory(scoped);

  return (
    <section className="card">
      <div className="card-head">
        <h2>Spending by category</h2>
        <div className="tabs-sm" role="tablist" aria-label="Chart period">
          {PERIODS.map(([v, l]) => (
            <button key={v} role="tab" aria-selected={period === v} className={period === v ? 'on' : ''} onClick={() => setPeriod(v)}>
              {l}
            </button>
          ))}
        </div>
      </div>
      {total === 0 ? (
        <p className="empty-sm">No spending {period === 'all' ? 'recorded yet' : period === 'week' ? 'in the last 7 days' : 'this month'}.</p>
      ) : (
        <div className="donut-wrap">
          <div className="donut" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={rows} dataKey="amount" nameKey="label" innerRadius="62%" outerRadius="100%" paddingAngle={rows.length > 1 ? 2 : 0} stroke="none" isAnimationActive={false}>
                  {rows.map((r) => (
                    <Cell key={r.id} fill={r.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => formatINR(v)} />
              </PieChart>
            </ResponsiveContainer>
            <div className="donut-center">
              <span className="muted">Spent</span>
              <strong>{formatINR(total, { whole: true })}</strong>
            </div>
          </div>
          <ul className="legend" aria-label="Spending by category">
            {rows.map((r) => (
              <li key={r.id}>
                <span className="dot" style={{ background: r.color }} />
                <span className="legend-label">{r.icon} {r.label}</span>
                <span className="legend-pct">{Math.round(r.share * 100)}%</span>
                <span className="legend-amt">{formatINR(r.amount, { whole: true })}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export function WeekChart({ entries }) {
  const data = last7DaysSeries(entries);
  const any = data.some((d) => d.in || d.out);
  return (
    <section className="card">
      <div className="card-head">
        <h2>Last 7 days</h2>
        <div className="key">
          <span><i className="dot in" /> In</span>
          <span><i className="dot out" /> Out</span>
        </div>
      </div>
      {!any ? (
        <p className="empty-sm">Nothing logged in the last 7 days.</p>
      ) : (
        <div className="bars">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 4, left: -6, bottom: 0 }} barGap={2}>
              <CartesianGrid vertical={false} stroke="var(--line)" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} interval={0} />
              <YAxis tickLine={false} axisLine={false} fontSize={11} width={50} tickFormatter={(v) => (v >= 1000 ? `₹${+(v / 1000).toFixed(1)}k` : `₹${v}`)} />
              <Tooltip formatter={(v, n) => [formatINR(v * 100), n === 'in' ? 'Money in' : 'Money out']} cursor={{ fill: 'rgba(0,0,0,.04)' }} />
              <Bar dataKey="in" fill="var(--in)" radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
              <Bar dataKey="out" fill="var(--out)" radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
