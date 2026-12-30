import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { format, parseISO, subDays } from 'date-fns'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Award,
  CheckCircle2,
  Flame,
  Printer,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react'
import { db } from '../db/database'
import { useApp } from '../context/AppContext'
import {
  computeHabitStats,
  computeOverallProductivityScore,
  formatCurrency,
} from '../utils/stats'
import { CircularProgress, PageTransition, ProgressBar } from '../components/ui/MotionPrimitives'
import { cn } from '../utils/cn'

type ReviewTab = 'weekly' | 'monthly' | 'yearly'

export function AnalyticsPage() {
  const { settings, todayISO } = useApp()
  const [tab, setTab] = useState<ReviewTab>('weekly')
  const [selectedMonth, setSelectedMonth] = useState(todayISO.slice(0, 7))

  const habits = useLiveQuery(() => db.habits.toArray(), []) ?? []
  const logs = useLiveQuery(() => db.habitLogs.toArray(), []) ?? []
  const tasks = useLiveQuery(() => db.tasks.toArray(), []) ?? []
  const goals = useLiveQuery(() => db.goals.toArray(), []) ?? []
  const transactions = useLiveQuery(() => db.transactions.toArray(), []) ?? []

  const activeHabits = useMemo(() => habits.filter((h) => !h.archived), [habits])

  // Weekly Review (last 7 days)
  const weekly = useMemo(() => {
    const today = parseISO(todayISO)
    const startISO = format(subDays(today, 6), 'yyyy-MM-dd')
    const tasksDone = tasks.filter(
      (t) =>
        t.status === 'completed' &&
        ((t.completedAt && t.completedAt.slice(0, 10) >= startISO) ||
          (t.dueDate && t.dueDate >= startISO && t.dueDate <= todayISO)),
    ).length
    const habitsDone = logs.filter(
      (l) => l.date >= startISO && l.date <= todayISO && l.status === 'completed',
    ).length
    const goalsActive = goals.filter((g) => g.progress > 0).length
    const score = computeOverallProductivityScore({
      tasks,
      habits,
      habitLogs: logs,
      goals,
      startDateISO: startISO,
      endDateISO: todayISO,
    })

    const dailySeries = Array.from({ length: 7 }, (_, i) => {
      const iso = format(subDays(today, 6 - i), 'yyyy-MM-dd')
      const hDone = logs.filter((l) => l.date === iso && l.status === 'completed').length
      const tDone = tasks.filter(
        (t) => t.status === 'completed' && (t.completedAt?.slice(0, 10) === iso || t.dueDate === iso),
      ).length
      return {
        day: format(parseISO(iso), 'EEE'),
        habits: hDone,
        tasks: tDone,
      }
    })

    return { tasksDone, habitsDone, goalsActive, score, dailySeries }
  }, [tasks, habits, logs, goals, todayISO])

  // Monthly Review
  const monthly = useMemo(() => {
    const mLogs = logs.filter((l) => l.date.startsWith(selectedMonth))
    const done = mLogs.filter((l) => l.status === 'completed').length
    const missed = mLogs.filter((l) => l.status === 'missed').length
    const denom = mLogs.filter((l) => l.status !== 'skipped').length
    const consistency = denom === 0 ? 0 : Math.round((done / denom) * 100)
    const tasksDone = tasks.filter(
      (t) =>
        t.status === 'completed' &&
        (t.dueDate?.startsWith(selectedMonth) || t.completedAt?.startsWith(selectedMonth)),
    ).length
    const goalsAchieved = goals.filter(
      (g) => g.status === 'completed' && g.targetDate.startsWith(selectedMonth),
    ).length
    const income = transactions
      .filter((t) => t.type === 'income' && t.date.startsWith(selectedMonth))
      .reduce((s, t) => s + t.amount, 0)
    const expenses = transactions
      .filter((t) => t.type === 'expense' && t.date.startsWith(selectedMonth))
      .reduce((s, t) => s + t.amount, 0)

    const rankedHabits = activeHabits
      .map((h) => ({
        habit: h,
        stats: computeHabitStats(h, logs, todayISO, selectedMonth),
      }))
      .sort((a, b) => b.stats.monthlyPercent - a.stats.monthlyPercent)

    return {
      done,
      missed,
      consistency,
      tasksDone,
      goalsAchieved,
      income,
      expenses,
      savings: income - expenses,
      bestHabits: rankedHabits.slice(0, 4),
    }
  }, [logs, tasks, goals, transactions, activeHabits, selectedMonth, todayISO])

  // 2027 Year in Review (includes all recorded logs for accurate live review)
  const yearly = useMemo(() => {
    const trackedDates = new Set(logs.map((l) => l.date))
    const allStats = activeHabits.map((h) => ({
      habit: h,
      stats: computeHabitStats(h, logs, todayISO),
    }))
    const overallConsistency =
      allStats.length === 0
        ? 0
        : Math.round(
            allStats.reduce((s, x) => s + x.stats.consistencyPercent, 0) / allStats.length,
          )
    const longestStreak = allStats.reduce((m, x) => Math.max(m, x.stats.longestStreak), 0)
    const mostConsistent = [...allStats].sort(
      (a, b) => b.stats.consistencyPercent - a.stats.consistencyPercent,
    )[0]
    const totalTasksCompleted = tasks.filter((t) => t.status === 'completed').length
    const goalsAchieved = goals.filter((g) => g.status === 'completed' || g.progress === 100).length

    const monthlyTrend = Array.from({ length: 12 }, (_, m) => {
      const mStr = String(m + 1).padStart(2, '0')
      const mLogs = logs.filter((l) => l.date.slice(5, 7) === mStr)
      const done = mLogs.filter((l) => l.status === 'completed').length
      const denom = mLogs.filter((l) => l.status !== 'skipped').length
      const pct = denom === 0 ? 0 : Math.round((done / denom) * 100)
      const tDone = tasks.filter(
        (t) =>
          t.status === 'completed' &&
          (t.dueDate?.slice(5, 7) === mStr || t.completedAt?.slice(5, 7) === mStr),
      ).length
      return {
        month: format(new Date(2027, m, 1), 'MMM'),
        consistency: pct,
        checkIns: done,
        tasksDone: tDone,
      }
    })

    const mostProductiveMonth = [...monthlyTrend].sort((a, b) => b.checkIns - a.checkIns)[0]

    return {
      totalDaysTracked: trackedDates.size,
      overallConsistency,
      longestStreak,
      mostConsistent,
      totalTasksCompleted,
      goalsAchieved,
      monthlyTrend,
      mostProductiveMonth,
    }
  }, [logs, activeHabits, tasks, goals, todayISO])

  return (
    <PageTransition>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-text-primary">
            Analytics &amp; Reviews
          </h1>
          <p className="text-xs sm:text-sm text-text-secondary">
            Honest, live reflections calculated exclusively from your recorded data.
          </p>
        </div>
        <div className="flex items-center gap-2 no-print">
          <div className="inline-flex p-1 rounded-xl bg-surface-muted border border-border-subtle">
            {(
              [
                { id: 'weekly', label: 'Weekly' },
                { id: 'monthly', label: 'Monthly' },
                { id: 'yearly', label: '2027 Year Review' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all',
                  tab === t.id ? 'bg-surface text-accent shadow-xs' : 'text-text-secondary',
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button onClick={() => window.print()} className="btn-secondary text-xs">
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
        </div>
      </div>

      {/* WEEKLY REVIEW */}
      {tab === 'weekly' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card p-5 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase text-text-muted">Productivity Score</div>
                <div className="text-3xl font-extrabold font-mono text-text-primary mt-1">
                  {weekly.score}
                </div>
                <div className="text-xs text-text-secondary">out of 100</div>
              </div>
              <CircularProgress value={weekly.score} size={66} strokeWidth={6} color="var(--accent)">
                <Sparkles className="w-4 h-4 text-accent" />
              </CircularProgress>
            </div>
            <div className="card p-5">
              <div className="text-[11px] font-bold uppercase text-text-muted">Habits Completed</div>
              <div className="text-3xl font-extrabold font-mono text-emerald-500 mt-1">
                {weekly.habitsDone}
              </div>
              <div className="text-xs text-text-secondary">past 7 days</div>
            </div>
            <div className="card p-5">
              <div className="text-[11px] font-bold uppercase text-text-muted">Tasks Completed</div>
              <div className="text-3xl font-extrabold font-mono text-text-primary mt-1">
                {weekly.tasksDone}
              </div>
              <div className="text-xs text-text-secondary">past 7 days</div>
            </div>
            <div className="card p-5">
              <div className="text-[11px] font-bold uppercase text-text-muted">Goals Progressed</div>
              <div className="text-3xl font-extrabold font-mono text-sky-500 mt-1">
                {weekly.goalsActive}
              </div>
              <div className="text-xs text-text-secondary">active goals moving forward</div>
            </div>
          </div>

          <div className="card p-6">
            <h3 className="text-base font-bold text-text-primary mb-1">Daily Execution Breakdown</h3>
            <p className="text-xs text-text-secondary mb-4">Habits and tasks completed each day</p>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weekly.dailySeries}>
                  <XAxis dataKey="day" tick={{ fill: 'var(--text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="habits" name="Habits Done" fill="#10B981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="tasks" name="Tasks Done" fill="var(--accent)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* MONTHLY REVIEW */}
      {tab === 'monthly' && (
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <label className="text-xs font-semibold text-text-secondary">Review Month:</label>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="field-input w-auto py-1.5 text-xs font-mono"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card p-5">
              <div className="text-[11px] font-bold uppercase text-text-muted">Habit Consistency</div>
              <div className="text-3xl font-extrabold font-mono text-emerald-500 mt-1">
                {monthly.consistency}%
              </div>
              <div className="text-xs text-text-secondary">
                {monthly.done} done · {monthly.missed} missed
              </div>
            </div>
            <div className="card p-5">
              <div className="text-[11px] font-bold uppercase text-text-muted">Tasks Finished</div>
              <div className="text-3xl font-extrabold font-mono text-text-primary mt-1">
                {monthly.tasksDone}
              </div>
            </div>
            <div className="card p-5">
              <div className="text-[11px] font-bold uppercase text-text-muted">Expenses</div>
              <div className="text-2xl font-extrabold font-mono text-rose-500 mt-1">
                {formatCurrency(monthly.expenses, settings.currency)}
              </div>
            </div>
            <div className="card p-5">
              <div className="text-[11px] font-bold uppercase text-text-muted">Savings</div>
              <div className="text-2xl font-extrabold font-mono text-emerald-600 mt-1">
                {formatCurrency(monthly.savings, settings.currency)}
              </div>
            </div>
          </div>

          <div className="card p-6 space-y-4">
            <h3 className="text-base font-bold text-text-primary">Top Performing Habits</h3>
            <div className="space-y-3">
              {monthly.bestHabits.map(({ habit, stats }) => (
                <div key={habit.id} className="space-y-1.5">
                  <div className="flex justify-between text-sm">
                    <span className="font-semibold text-text-primary">{habit.name}</span>
                    <span className="font-mono text-xs font-bold">{stats.monthlyPercent}%</span>
                  </div>
                  <ProgressBar value={stats.monthlyPercent} color={habit.color} height={7} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* YEAR IN REVIEW */}
      {tab === 'yearly' && (
        <div className="space-y-5">
          <div className="card p-7 relative overflow-hidden subtle-grain">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <div className="text-xs font-bold uppercase tracking-widest text-accent">
                  2027 Year in Review
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-text-primary">
                  Your Personal Growth Wrapped
                </h2>
                <p className="text-sm text-text-secondary">
                  A live snapshot of every habit logged, streak earned, goal achieved, and task conquered.
                </p>
              </div>
              <CircularProgress value={yearly.overallConsistency} size={112} strokeWidth={9} color="#10B981">
                <span className="text-xl font-extrabold font-mono">{yearly.overallConsistency}%</span>
                <span className="text-[10px] font-semibold text-text-muted uppercase">Consistency</span>
              </CircularProgress>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card p-5">
              <TrendingUp className="w-5 h-5 text-accent mb-2" />
              <div className="text-[11px] font-bold uppercase text-text-muted">Days Tracked</div>
              <div className="text-2xl font-extrabold font-mono text-text-primary mt-0.5">
                {yearly.totalDaysTracked}
              </div>
            </div>
            <div className="card p-5">
              <Flame className="w-5 h-5 text-amber-500 mb-2" />
              <div className="text-[11px] font-bold uppercase text-text-muted">Longest Streak</div>
              <div className="text-2xl font-extrabold font-mono text-text-primary mt-0.5">
                {yearly.longestStreak}d
              </div>
            </div>
            <div className="card p-5">
              <CheckCircle2 className="w-5 h-5 text-emerald-500 mb-2" />
              <div className="text-[11px] font-bold uppercase text-text-muted">Tasks Completed</div>
              <div className="text-2xl font-extrabold font-mono text-text-primary mt-0.5">
                {yearly.totalTasksCompleted}
              </div>
            </div>
            <div className="card p-5">
              <Target className="w-5 h-5 text-sky-500 mb-2" />
              <div className="text-[11px] font-bold uppercase text-text-muted">Goals Achieved</div>
              <div className="text-2xl font-extrabold font-mono text-text-primary mt-0.5">
                {yearly.goalsAchieved}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="card p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
                <Award className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs font-semibold text-text-muted">Most Consistent Habit</div>
                <div className="text-lg font-bold text-text-primary">
                  {yearly.mostConsistent?.habit.name ?? 'Not enough logs yet'}
                </div>
                {yearly.mostConsistent && (
                  <div className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
                    {yearly.mostConsistent.stats.consistencyPercent}% consistency rate
                  </div>
                )}
              </div>
            </div>
            <div className="card p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs font-semibold text-text-muted">Most Active Month</div>
                <div className="text-lg font-bold text-text-primary">
                  {yearly.mostProductiveMonth && yearly.mostProductiveMonth.checkIns > 0
                    ? yearly.mostProductiveMonth.month
                    : 'Build momentum in Jan!'}
                </div>
                {yearly.mostProductiveMonth && yearly.mostProductiveMonth.checkIns > 0 && (
                  <div className="text-xs font-mono text-accent">
                    {yearly.mostProductiveMonth.checkIns} habit check-ins recorded
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="card p-6">
            <h3 className="text-base font-bold text-text-primary mb-1">
              Monthly Progress Comparison
            </h3>
            <p className="text-xs text-text-secondary mb-4">
              Consistency % across all 12 months
            </p>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={yearly.monthlyTrend}>
                  <defs>
                    <linearGradient id="yrGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="month" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Area type="monotone" dataKey="consistency" name="Consistency %" stroke="#10B981" strokeWidth={2.5} fill="url(#yrGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </PageTransition>
  )
}
