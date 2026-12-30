# My 2027 — Personal Life Planner & Productivity Dashboard

A local-first personal productivity web application built with **React**, **TypeScript**, **Vite**, **Tailwind CSS**, **Framer Motion**, **Recharts**, **Lucide Icons**, and **IndexedDB (Dexie.js)**.

## Features

1. **Dashboard Overview** — Personalized greeting, live IST clock, daily motivational quote, animated 2027 annual progress timeline, KPI progress rings, weekly productivity chart, interactive daily habits checklist, upcoming schedule, birthdays, reminders, and quick-add modals.
2. **2027 Calendar, Birthdays & Reminders** — 12-month Year, Month (drag-and-drop rescheduling), Week, Day, and Agenda views; recurring events; predefined & custom categories; search & filters; Birthday tracker with age & days remaining; Overdue/Upcoming/Completed reminders; `.ics` calendar export.
3. **Advanced Habit Tracker** — Daily checklist, Completed/Skipped/Missed status & per-entry notes, GitHub-style full-year heatmap, streaks, consistency percentages, Recharts comparisons, milestone confetti, and slide-over historical analytics drawer.
4. **Goals & Personal Development** — Yearly, Quarterly, Monthly, and Weekly goals; Breakdown hierarchy tree; interactive milestones with automatic progress calculation.
5. **Task & To-Do Manager** — Drag-and-drop Kanban board (`To Do`, `In Progress`, `Completed`), Today, Upcoming, All, Priority, Calendar, and Completed views; subtasks, tags, recurrence, overdue indicators, and CSV export.
6. **Notes & Journal** — Rich-text formatting toolbar, 5-prompt Daily Reflection template, mood tracking, folders, tags, pinned notes, and calendar journal history.
7. **Finance & Expense Tracker** — Income & expense CRUD, monthly cashflow comparison chart, spending category donut chart, monthly budget caps with utilization bars, and CSV export.
8. **Analytics & Reviews** — Dynamic Weekly Review, Monthly Review, and 2027 Year in Review (all computed live from recorded data), plus printable reports.
9. **Settings & Data Management** — Light/Dark/System themes, 7 accent color presets, profile photo & name, week start day, date/time formats, `Asia/Kolkata` timezone default, currency (`INR`/`USD`/`EUR`/`GBP`), custom category manager, full JSON backup & restore (merge or replace), `.ics` and `.csv` exports.

## Local Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

## Future Cloud Sync (GitHub → Vercel → Supabase)

All data persistence goes through `src/db/repository.ts`. To upgrade from IndexedDB to Supabase later without rewriting UI components, follow the PostgreSQL schema blueprint in `src/db/supabaseAdapter.template.ts`.
