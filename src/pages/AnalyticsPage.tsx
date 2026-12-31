import { useEffect, useMemo, useState } from 'react'
import { addDays, endOfWeek, format, parseISO, startOfWeek } from 'date-fns'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  AlertCircle,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  Printer,
  Save,
  Sparkles,
  Star,
  Target,
  TrendingUp,
} from 'lucide-react'
import { usePlannerData } from '../context/DataContext'
import { useApp } from '../context/AppContext'
import { newUuid } from '../db/supabaseRepository'
import {
  computeHabitStats,
  computeOverallProductivityScore,
  formatCurrency,
  triggerCelebration,
} from '../utils/stats'
import { formatDateDisplay } from '../utils/dates'
import { SemiGaugeChart } from '../components/ui/Charts'
import { CircularProgress, PageTransition, ProgressBar } from '../components/ui/MotionPrimitives'
import { cn } from '../utils/cn'

type ReviewTab = 'weekly' | 'monthly' | 'yearly'

export function AnalyticsPage() {
  const { settings, todayISO, toast } = useApp()
  const [tab, setTab] = useState<ReviewTab>('weekly')
  const [selectedMonth, setSelectedMonth] = useState(todayISO.slice(0, 7))
  const [weekOffset, setWeekOffset] = useState(0)

  const {
    habits,
    habitLogs: logs,
    tasks,
    goals,
    transactions,
    weeklyReflections,
    saveWeeklyReflection,
    phase3Ready,
  } = usePlannerData()

  const activeHabits = useMemo(() => habits.filter((h) => !h.archived), [habits])

  // Compute selected week window honoring user's weekStartsOn
  const weekRange = useMemo(() => {
    const anchor = addDays(parseISO(todayISO), weekOffset * 7)
    const ws = startOfWeek(anchor, { weekStartsOn: settings.weekStartsOn })
    const we = endOfWeek(anchor, { weekStartsOn: settings.weekStartsOn })
    return {
      startISO: format(ws, 'yyyy-MM-dd'),
      endISO: format(we, 'yyyy-MM-dd'),
      startDate: ws,
    }
  }, [todayISO, weekOffset, settings.weekStartsOn])

  // Editable Sunday Weekly Reflection form state
  const existingReflection = useMemo(
    () => weeklyReflections.find((r) => r.weekStart === weekRange.startISO) ?? null,
    [weeklyReflections, weekRange.startISO],
  )
  const [wins, setWins] = useState('')
  const [missedNote, setMissedNote] = useState('')
  const [lessons, setLessons] = useState('')
  const [nextPlan, setNextPlan] = useState('')
  const [rating, setRating] = useState<number>(4)
  const [completed, setCompleted] = useState(false)
  const [savingRef, setSavingRef] = useState(false)

  useEffect(() => {
    setWins(existingReflection?.wins ?? '')
    setMissedNote(existingReflection?.missedHabitsNote ?? '')
    setLessons(existingReflection?.lessons ?? '')
    setNextPlan(existingReflection?.nextWeekPlan ?? '')
    setRating(existingReflection?.rating ?? 4)
    setCompleted(existingReflection?.completed ?? false)
  }, [existingReflection?.id, weekRange.startISO])

  // Weekly Review computed from real DB records
  const weekly = useMemo(() => {
    const { startISO, endISO, startDate } = weekRange
    const completedTasksList = tasks.filter(
      (t) =>
        t.status === 'completed' &&
        ((t.completedAt && t.completedAt.slice(0, 10) >= startISO && t.completedAt.slice(0, 10) <= endISO) ||
          (t.dueDate && t.dueDate >= startISO && t.dueDate <= endISO)),
    )
    const habitsDone = logs.filter(
      (l) => l.date >= startISO && l.date <= endISO && l.status === 'completed',
    ).length
    const missedHabitsList = activeHabits
      .map((h) => ({
        habit: h,
        missed: logs.filter((l) => l.habitId === h.id && l.date >= startISO && l.date <= endISO && l.status === 'missed').length,
      }))
      .filter((x) => x.missed > 0)
      .sort((a, b) => b.missed - a.missed)

    const goalsActive = goals.filter((g) => g.progress > 0).length
    const score = computeOverallProductivityScore({
      tasks,
      habits,
      habitLogs: logs,
      goals,
      startDateISO: startISO,
      endDateISO: endISO,
    })

    const dailySeries = Array.from({ length: 7 }, (_, i) => {
      const iso = format(addDays(startDate, i), 'yyyy-MM-dd')
      const hDone = logs.filter((l) => l.date === iso && l.status === 'completed').length
      const tDone = tasks.filter(
        (t) => t.status === 'completed' && (t.completedAt?.slice(0, 10) === iso || t.dueDate === iso),
      ).length
      return {
        day: format(parseISO(iso), 'EEE'),
        habits: hDone,
        tasks: tDone,
        isToday: iso === todayISO,
      }
    })

    return {
      tasksDone: completedTasksList.length,
      completedTasksList,
      habitsDone,
      missedHabitsList,
      goalsActive,
      score,
      dailySeries,
    }
  }, [tasks, habits, activeHabits, logs, goals, weekRange, todayISO])

  async function handleSaveReflection(markDone?: boolean) {
    setSavingRef(true)
    const nextCompleted = markDone !== undefined ? markDone : completed
    try {
      await saveWeeklyReflection({
        id: existingReflection?.id ?? newUuid(),
        weekStart: weekRange.startISO,
        weekEnd: weekRange.endISO,
        wins: wins.trim(),
        missedHabitsNote: missedNote.trim(),
        lessons: lessons.trim(),
        nextWeekPlan: nextPlan.trim(),
        rating,
        completed: nextCompleted,
        createdAt: existingReflection?.createdAt ?? new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      setCompleted(nextCompleted)
      if (nextCompleted && settings.soundEffects) {
        triggerCelebration('big')
        toast('Sunday Weekly Reflection completed! Great reset.')
      } else {
        toast('Weekly reflection saved')
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save weekly reflection', 'error')
    } finally {
      setSavingRef(false)
    }
  }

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
      bestHabits: rankedHabits.slice(0, 5),
    }
  }, [logs, tasks, goals, transactions, activeHabits, selectedMonth, todayISO])

  // 2027 Year in Review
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
      return {
        month: format(new Date(2027, m, 1), 'MMM'),
        consistency: pct,
        checkIns: done,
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
          <h1 className="text-2xl font-extrabold tracking-tight text-text-primary">
            Analytics &amp; Weekly Reflection
          </h1>
          <p className="text-sm text-text-secondary">
            Live productivity analytics paired with your Sunday weekly review ritual.
          </p>
        </div>
        <div className="flex items-center gap-2 no-print">
          <div className="inline-flex p-1 rounded-xl bg-surface-muted border border-border-subtle">
            {(
              [
                { id: 'weekly', label: 'Weekly Reflection' },
                { id: 'monthly', label: 'Monthly' },
                { id: 'yearly', label: '2027 Review' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all',
                  tab === t.id
                    ? 'bg-[#163832] dark:bg-[#8EB69B] text-white dark:text-[#051F20] shadow-xs'
                    : 'text-text-secondary hover:text-text-primary',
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

      {/* ---------------- WEEKLY REVIEW & SUNDAY REFLECTION ---------------- */}
      {tab === 'weekly' && (
        <div className="space-y-5">
          {/* Week Switcher */}
          <div className="card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setWeekOffset((w) => w - 1)}
                className="p-2 rounded-xl border border-border-subtle hover:bg-surface-muted"
                aria-label="Previous week"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="px-2">
                <div className="text-sm font-bold text-text-primary font-mono">
                  {formatDateDisplay(weekRange.startISO, settings.dateFormat)} –{' '}
                  {formatDateDisplay(weekRange.endISO, settings.dateFormat)}
                </div>
                <div className="text-[11px] text-text-muted">
                  {weekOffset === 0 ? 'Current week' : weekOffset === -1 ? 'Last week' : `${Math.abs(weekOffset)} week(s) ${weekOffset < 0 ? 'ago' : 'ahead'}`}
                </div>
              </div>
              <button
                onClick={() => setWeekOffset((w) => w + 1)}
                className="p-2 rounded-xl border border-border-subtle hover:bg-surface-muted"
                aria-label="Next week"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              {completed && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Sunday Review Done
                </span>
              )}
              {weekOffset !== 0 && (
                <button onClick={() => setWeekOffset(0)} className="btn-secondary text-xs">
                  This Week
                </button>
              )}
            </div>
          </div>

          {/* KPI Bento Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card-forest-hero p-5 flex items-center justify-between gap-3">
              <div className="relative z-10">
                <div className="text-[11px] font-bold uppercase text-[#DAF1DE]/80">Productivity Score</div>
                <div className="text-3xl font-extrabold font-mono text-white mt-1 tabular-nums">
                  {weekly.score}
                </div>
                <div className="text-xs text-[#8EB69B]">out of 100</div>
              </div>
              <CircularProgress
                value={weekly.score}
                size={68}
                strokeWidth={6}
                color="#D9A441"
                trackColor="rgba(218,241,222,0.16)"
              >
                <Sparkles className="w-4 h-4 text-[#DAF1DE]" />
              </CircularProgress>
            </div>
            <div className="card p-5">
              <div className="text-[11px] font-bold uppercase text-text-muted">Habits Completed</div>
              <div className="text-3xl font-extrabold font-mono text-[#163832] dark:text-[#8EB69B] mt-1 tabular-nums">
                {weekly.habitsDone}
              </div>
              <div className="text-xs text-text-secondary">
                {weekly.missedHabitsList.length} habit(s) had misses
              </div>
            </div>
            <div className="card p-5">
              <div className="text-[11px] font-bold uppercase text-text-muted">Tasks Completed</div>
              <div className="text-3xl font-extrabold font-mono text-text-primary mt-1 tabular-nums">
                {weekly.tasksDone}
              </div>
              <div className="text-xs text-text-secondary">finished this week</div>
            </div>
            <div className="card p-5">
              <div className="text-[11px] font-bold uppercase text-text-muted">Goals Progressed</div>
              <div className="text-3xl font-extrabold font-mono text-[#B58122] dark:text-[#E5B85B] mt-1 tabular-nums">
                {weekly.goalsActive}
              </div>
              <div className="text-xs text-text-secondary">active goals moving</div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Execution Chart */}
            <div className="xl:col-span-7 card p-6">
              <h3 className="text-base font-bold text-text-primary mb-1">Daily Execution Breakdown</h3>
              <p className="text-xs text-text-muted mb-4">Habits and tasks completed each day</p>
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weekly.dailySeries} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <XAxis dataKey="day" tick={{ fill: 'var(--text-muted)', fontSize: 12, fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip cursor={{ fill: 'var(--accent-soft)', radius: 8 }} />
                    <Bar dataKey="habits" name="Habits Done" fill="#163832" radius={[8, 8, 8, 8]} barSize={18}>
                      {weekly.dailySeries.map((e, i) => (
                        <Cell key={i} fill={e.isToday ? '#0B2B26' : '#235347'} />
                      ))}
                    </Bar>
                    <Bar dataKey="tasks" name="Tasks Done" fill="#8EB69B" radius={[8, 8, 8, 8]} barSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Gauge + Missed Habits Snapshot */}
            <div className="xl:col-span-5 card p-6 flex flex-col justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-text-primary">Week Readiness</h3>
                <p className="text-xs text-text-muted">Composite execution score</p>
              </div>
              <SemiGaugeChart
                completedPct={weekly.score}
                centerValue={`${weekly.score}%`}
                centerLabel="Productivity Score"
                size={200}
              />
              {weekly.missedHabitsList.length > 0 && (
                <div className="pt-3 border-t border-border-subtle space-y-1.5">
                  <div className="text-[11px] font-bold uppercase text-text-muted">Missed Habits</div>
                  <div className="flex flex-wrap gap-1.5">
                    {weekly.missedHabitsList.slice(0, 4).map((x) => (
                      <span
                        key={x.habit.id}
                        className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400"
                      >
                        {x.habit.name} ({x.missed})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Sunday Weekly Reflection Form */}
          <section className="card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-text-primary flex items-center gap-2">
                  <Sparkles className="w-4.5 h-4.5 text-[#D9A441]" />
                  Sunday Weekly Reflection
                </h3>
                <p className="text-xs text-text-secondary">
                  Review your wins, spot friction in missed habits, and set clear intentions for next week.
                </p>
              </div>

              {/* 1-5 Star Rating */}
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="p-1 transition-transform hover:scale-110"
                    aria-label={`Rate week ${star} out of 5`}
                  >
                    <Star
                      className={cn(
                        'w-5 h-5',
                        star <= rating
                          ? 'fill-[#D9A441] text-[#D9A441]'
                          : 'text-border-strong',
                      )}
                    />
                  </button>
                ))}
              </div>
            </div>

            {!phase3Ready && (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Run{' '}
                  <code className="font-mono px-1 rounded bg-surface">
                    supabase/migrations/20261231000003_phase3_features_and_goal_rls_fix.sql
                  </code>{' '}
                  in Supabase SQL Editor to persist weekly reflections in the cloud.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="field-label">Achievements &amp; Big Wins</label>
                <textarea
                  className="field-input min-h-[88px]"
                  placeholder="What went really well this week?"
                  value={wins}
                  onChange={(e) => setWins(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label">Missed Habits &amp; What Got in the Way</label>
                <textarea
                  className="field-input min-h-[88px]"
                  placeholder="Where did friction appear? How can you simplify?"
                  value={missedNote}
                  onChange={(e) => setMissedNote(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label">Key Lessons Learned</label>
                <textarea
                  className="field-input min-h-[80px]"
                  placeholder="What insights will you carry forward?"
                  value={lessons}
                  onChange={(e) => setLessons(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label">Top Plans &amp; Priorities for Next Week</label>
                <textarea
                  className="field-input min-h-[80px]"
                  placeholder="Name the 3 outcomes that will make next week a win..."
                  value={nextPlan}
                  onChange={(e) => setNextPlan(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-border-subtle">
              <button
                disabled={savingRef}
                onClick={() => void handleSaveReflection(completed)}
                className="btn-secondary"
              >
                <Save className="w-4 h-4" /> Save Draft
              </button>
              <button
                disabled={savingRef}
                onClick={() => void handleSaveReflection(true)}
                className="btn-primary"
              >
                <CheckCircle2 className="w-4 h-4" /> Complete Sunday Reset
              </button>
            </div>
          </section>
        </div>
      )}

      {/* ---------------- MONTHLY REVIEW ---------------- */}
      {tab === 'monthly' && (
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <label className="text-xs font-bold uppercase text-text-secondary">Review Month:</label>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="field-input w-auto py-1.5 text-xs font-mono"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card-forest-hero p-5">
              <div className="relative z-10">
                <div className="text-[11px] font-bold uppercase text-[#DAF1DE]/80">Habit Consistency</div>
                <div className="text-3xl font-extrabold font-mono text-white mt-1 tabular-nums">
                  {monthly.consistency}%
                </div>
                <div className="text-xs text-[#8EB69B]">
                  {monthly.done} done · {monthly.missed} missed
                </div>
              </div>
            </div>
            <div className="card p-5">
              <div className="text-[11px] font-bold uppercase text-text-muted">Tasks Finished</div>
              <div className="text-3xl font-extrabold font-mono text-text-primary mt-1 tabular-nums">
                {monthly.tasksDone}
              </div>
            </div>
            <div className="card p-5">
              <div className="text-[11px] font-bold uppercase text-text-muted">Expenses</div>
              <div className="text-2xl font-extrabold font-mono text-rose-500 mt-1 tabular-nums">
                {formatCurrency(monthly.expenses, settings.currency)}
              </div>
            </div>
            <div className="card p-5">
              <div className="text-[11px] font-bold uppercase text-text-muted">Savings</div>
              <div className="text-2xl font-extrabold font-mono text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                {formatCurrency(monthly.savings, settings.currency)}
              </div>
            </div>
          </div>

          <div className="card p-6 space-y-4">
            <h3 className="text-base font-bold text-text-primary">Top Performing Habits</h3>
            <div className="space-y-3">
              {monthly.bestHabits.length === 0 ? (
                <p className="text-sm text-text-muted py-4 text-center">No habits tracked yet.</p>
              ) : (
                monthly.bestHabits.map(({ habit, stats }) => (
                  <div key={habit.id} className="space-y-1.5">
                    <div className="flex justify-between text-sm">
                      <span className="font-semibold text-text-primary">{habit.name}</span>
                      <span className="font-mono text-xs font-bold">{stats.monthlyPercent}%</span>
                    </div>
                    <ProgressBar value={stats.monthlyPercent} color={habit.color} height={7} />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ---------------- 2027 YEAR IN REVIEW ---------------- */}
      {tab === 'yearly' && (
        <div className="space-y-5">
          <div className="card-forest-hero p-7 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="relative z-10 space-y-2 max-w-xl">
              <div className="text-xs font-bold uppercase tracking-[0.14em] text-[#D9A441]">
                2027 Year in Review
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                Your Personal Growth Wrapped
              </h2>
              <p className="text-sm text-[#DAF1DE]/80">
                A live snapshot of every habit logged, streak earned, goal achieved, and task conquered.
              </p>
            </div>
            <CircularProgress
              value={yearly.overallConsistency}
              size={112}
              strokeWidth={9}
              color="#DAF1DE"
              trackColor="rgba(218,241,222,0.16)"
            >
              <span className="text-xl font-extrabold font-mono text-white">
                {yearly.overallConsistency}%
              </span>
              <span className="text-[10px] font-semibold text-[#8EB69B] uppercase">Consistency</span>
            </CircularProgress>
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
              <Flame className="w-5 h-5 text-[#D9A441] mb-2" />
              <div className="text-[11px] font-bold uppercase text-text-muted">Longest Streak</div>
              <div className="text-2xl font-extrabold font-mono text-text-primary mt-0.5">
                {yearly.longestStreak}d
              </div>
            </div>
            <div className="card p-5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 mb-2" />
              <div className="text-[11px] font-bold uppercase text-text-muted">Tasks Completed</div>
              <div className="text-2xl font-extrabold font-mono text-text-primary mt-0.5">
                {yearly.totalTasksCompleted}
              </div>
            </div>
            <div className="card p-5">
              <Target className="w-5 h-5 text-[#235347] dark:text-[#8EB69B] mb-2" />
              <div className="text-[11px] font-bold uppercase text-text-muted">Goals Achieved</div>
              <div className="text-2xl font-extrabold font-mono text-text-primary mt-0.5">
                {yearly.goalsAchieved}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="card p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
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
              <div className="w-12 h-12 rounded-2xl bg-[#D9A441]/15 text-[#B58122] dark:text-[#F0CA7A] flex items-center justify-center shrink-0">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs font-semibold text-text-muted">Most Active Month</div>
                <div className="text-lg font-bold text-text-primary">
                  {yearly.mostProductiveMonth && yearly.mostProductiveMonth.checkIns > 0
                    ? yearly.mostProductiveMonth.month
                    : 'Build momentum in 2027!'}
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
            <p className="text-xs text-text-muted mb-4">Smooth consistency trend across all 12 months</p>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={yearly.monthlyTrend}>
                  <defs>
                    <linearGradient id="yrForestGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#235347" stopOpacity={0.34} />
                      <stop offset="95%" stopColor="#8EB69B" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="month" tick={{ fill: 'var(--text-muted)', fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Area type="monotone" dataKey="consistency" name="Consistency %" stroke="#163832" strokeWidth={2.8} fill="url(#yrForestGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </PageTransition>
  )
}
