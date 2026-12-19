# MoneyWise

A pocket money and savings tracker for students, built for IAIB 2026 (BUILD - Financial Literacy).

**Live app:** https://vayungupta082001.github.io/moneywise/
**Demo video:** https://drive.google.com/file/d/1Ax6qL9DbsWG6-__209gpIK7_I3TbU_tQ/view?usp=sharing

MoneyWise lets you log money you receive and spend, shows where it goes, and tells you how much to save each day to reach a goal by a set date. There's no login and nothing is sent to a server. All data is saved in your browser.

![Dashboard](docs/screenshots/d1_home.png)

<p>
  <img src="docs/screenshots/m2_home.png" width="240" alt="Dashboard on phone">
  <img src="docs/screenshots/m3_history.png" width="240" alt="History on phone">
  <img src="docs/screenshots/m1_errors.png" width="240" alt="Form validation">
</p>

## Features

**Add entries:** date, money in or out, category, amount and an optional note. The form rejects empty fields, zero or negative amounts, more than 2 decimal places, dates that don't exist (like 30 Feb), future dates, and categories that don't match the entry type.

**History:** all entries, newest first, grouped by day. Saved in localStorage so they stay after a refresh.

**Edit and delete:** tap an entry to edit it, or delete it (with undo). Totals, charts, goal progress and alerts update straight away.

**Search and filters:** search by note, category or amount, and filter by type, category and date range. Quick buttons for this week and this month.

**Goal and dashboard:** set a goal with a name, target amount and date. The dashboard shows total received, total spent, balance, spending by category (donut chart), the last 7 days (bar chart) and a progress bar for the goal.

**Smart alerts**, which change with the data:
- Daily amount needed to reach the goal, e.g. "Save ₹55 a day to reach your goal in 20 days."
- Biggest spending category, e.g. "Snacks are 45% of your spending."
- Whether you're on track at your recent pace
- No entries for 3 or more days
- This week's spending compared with last week
- Negative balance and budget warnings

### Extras

- **Dues (lent and borrowed money):** log money you lend to or borrow from friends, shops or the canteen. You can add a due date, record part payments, mark it settled, and see who owes whom by person. Overdue and upcoming dues show up in alerts and in the daily check-in. There's an optional switch to add the money to your in/out entries too.
- **Notifications:** a bell with an inbox. Every day you get a check-in with today's savings target, missed logging days, budget left and dues coming up. Badge unlocks and level-ups show here too. You can also turn on a browser notification at a time you choose (it shows while the app is open in a tab).
- **Badges and levels:** 18 badges for logging, saving, no-spend days, budgets and settling dues. Each badge gives XP, and XP takes you through 5 levels from Beginner to MoneyWise Master. You get a pop-up when you unlock a badge, and the Home screen shows your level and the next badge to aim for.
- **How to use guide:** a step-by-step walkthrough that opens the first time you use the app, and any time from the ? button.
- Monthly budget with a per-day limit for the rest of the month
- No-spend streak
- Money coach: tips based on your own entries, such as how much cutting your top category would save towards your goal. It's rule-based and runs in the browser, so no API keys are needed.
- Backup and restore (JSON), CSV export, and sample data for testing

## Screenshots

### How to use guide
Opens automatically the first time, and any time from the **?** button. Each step has a "Show me" button that takes you to that screen.

<p>
  <img src="docs/screenshots/m_guide.png" width="260" alt="Guide: welcome step">
  <img src="docs/screenshots/m_guide_dues.png" width="260" alt="Guide: Dues step">
</p>

### Dues (lent and borrowed money)
Owed to you vs. you owe, a per-person summary, overdue warnings, part payments and settling.

![Dues tab](docs/screenshots/d_dues.png)

<p>
  <img src="docs/screenshots/m_dues.png" width="260" alt="Dues on phone">
  <img src="docs/screenshots/m_dues_add.png" width="260" alt="Adding money lent to a friend">
</p>
<p>
  <img src="docs/screenshots/m_dues_payment.png" width="420" alt="Recording a part payment">
</p>

### Notifications and badges
The daily check-in, badge unlocks and level-ups land in the inbox. Badges show progress towards the next one.

<p>
  <img src="docs/screenshots/m_notifications.png" width="260" alt="Notifications inbox">
  <img src="docs/screenshots/d_badges.png" width="300" alt="Badges and levels">
</p>

### How the numbers work

- Savings = money received − money spent
- Daily target = (goal − savings) ÷ days left, rounded up to the next rupee
- Category share = category spending ÷ total spending
- "This week" = today and the 6 days before it

## Problems with other apps that this tries to fix

Before building, I looked at existing pocket money and expense apps and why people stop using them.

1. **Logging takes too long.** The amount field opens focused, the last category is remembered, and "Save & add another" lets you log several entries quickly.
2. **They need a bank or UPI account.** Most school students don't have one. MoneyWise works with cash and needs no account.
3. **Privacy.** Many apps upload your data, especially the ones with AI features. Here everything stays on the device.
4. **Offline apps lose data** when the browser is cleared. There's a one-tap backup and restore.
5. **Goals show a percentage but no plan.** MoneyWise gives a daily target and tells you if you'll fall short.
6. **Date bugs.** `toISOString()` converts to UTC, so in India anything logged before 5:30 AM shows up under the previous day. MoneyWise uses local dates.
7. **Rounding errors.** Amounts are stored in paise as whole numbers, so ₹0.10 + ₹0.20 is exactly ₹0.30.

## Tech

- React 19 + Vite
- Recharts for charts
- localStorage for saving data
- Plain CSS, one file per component

```
src/
  lib/          dates, money, validation, finance, debts, badges, notifications, storage, sample data
  components/   Dashboard, Charts, History, EntryForm, GoalPanel, Debts, Badges,
                NotificationPanel, Tour, Modal (each with its own CSS file)
tests/          19 unit tests for the calculations, validation, badges, reminders and dues
```

## Running it

```bash
npm install
npm run dev
npm test
npm run build
```

Deployed with GitHub Pages using the workflow in `.github/workflows/deploy.yml`.

## Tools and libraries used

- AI: Claude (Anthropic), used for research, writing code and tests
- React, React DOM
- Recharts
- Vite, @vitejs/plugin-react
- oxlint
- Node.js test runner, Playwright (testing)
- Google Fonts: Bricolage Grotesque, DM Sans
- GitHub Pages (hosting)
- Davinci Resolve - to edit video
- OBS Studio to record video
- Google Drive to upload video
- VS Code to develop app

No API keys or passwords are used. All sample data is made up.

## Future plans

- Recurring pocket money entries
- More than one goal at a time
- Installable app (PWA) with reminders
- Hindi and Bengali
- Optional cloud backup with Firebase
