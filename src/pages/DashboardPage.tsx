import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { addDays, format, parseISO, subDays } from 'date-fns'
import { motion } from 'framer-motion'
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  AlertCircle,
  ArrowRight,
  Bell,
  BookOpenText,
  Cake,
  CalendarDays,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  Flame,
  Plus,
  Quote,
  Sparkles,
  Target,
} from 'lucide-react'
import { newUuid } from '../db/supabaseRepository'
import { usePlannerData } from '../context/DataContext'
import { useApp } from '../context/AppContext'
import {
  computeBirthdayInfo,
  expandEventsInRange,
  formatDateDisplay,
  formatLongDate,
  formatTimeDisplay,
  get2027Progress,
  getClockString,
  getGreeting,
} from '../utils/dates'
import {
  computeHabitStats,
  getDailyQuote,
  isHabitScheduledOnDate,
  triggerCelebration,
} from '../utils/stats'
import {
  CircularProgress,
  IconByName,
  PageTransition,
  PriorityBadge,
  ProgressBar,
  SkeletonCard,
} from '../components/ui/MotionPrimitives'
import { Modal } from '../components/ui/Modal'
import { cn } from '../utils/cn'

const MONTHS_2027 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function DashboardPage() {
  const { settings, todayISO, toast } = useApp()
  const navigate = useNavigate()
  const [now, setNow] = useState(() => new Date())

  // Quick-add modal state
  const [quickModal, setQuickModal] = useState<'task' | 'event' | 'habit' | 'note' | null>(null)
  const [qtTitle, setQtTitle] = useState('')
  const [qtDate, setQtDate] = useState(todayISO)
  const [qtTime, setQtTime] = useState('09:00')
  const [qtDesc, setQtDesc] = useState('')
  const [qtPriority, setQtPriority] = useState<'low' | 'medium' | 'high'>('medium')
  const [qtColor, setQtColor] = useState('#2563EB')

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const {
    habits,
    habitLogs,
    tasks,
    events,
    birthdays,
    reminders,
    goals,
    categories,
    loading: isLoading,
    setHabitLog,
    deleteHabitLog,
    saveReminder,
    saveTask,
    saveEvent,
    saveHabit,
    saveNote,
  } = usePlannerData()

  const annual = useMemo(() => get2027Progress(todayISO), [todayISO])
  const quote = useMemo(() => getDailyQuote(todayISO), [todayISO])
  const greeting = getGreeting(settings.timezone)
  const clockStr = getClockString(now, settings.timezone, settings.timeFormat)

  const todayStats = useMemo(() => {
    if (!habits || !habitLogs) return { done: 0, total: 0, percent: 0, activeHabits: [] as typeof habits & [] }
    const activeHabits = habits.filter((h) => !h.archived && isHabitScheduledOnDate(h, todayISO))
    const done = activeHabits.filter((h) =>
      habitLogs.some((l) => l.habitId === h.id && l.date === todayISO && l.status === 'completed'),
    ).length
    const total = activeHabits.length
    const percent = total === 0 ? 0 : Math.round((done / total) * 100)
    return { done, total, percent, activeHabits }
  }, [habits, habitLogs, todayISO])

  const bestStreak = useMemo(() => {
    if (!habits || !habitLogs) return 0
    return habits
      .filter((h) => !h.archived)
      .reduce((max, h) => Math.max(max, computeHabitStats(h, habitLogs, todayISO).currentStreak), 0)
  }, [habits, habitLogs, todayISO])

  const taskStats = useMemo(() => {
    if (!tasks) return { done: 0, total: 0, percent: 0, todayTasks: [], overdueCount: 0 }
    const todayTasks = tasks.filter((t) => t.dueDate === todayISO)
    const pool = todayTasks.length > 0 ? todayTasks : tasks
    const done = pool.filter((t) => t.status === 'completed').length
    const total = pool.length
    const overdueCount = tasks.filter((t) => t.status !== 'completed' && t.dueDate && t.dueDate < todayISO).length
    return { done, total, percent: total === 0 ? 0 : Math.round((done / total) * 100), todayTasks, overdueCount }
  }, [tasks, todayISO])

  const goalStats = useMemo(() => {
    if (!goals) return { avgProgress: 0, monthlyGoals: [], completed: 0, total: 0 }
    const monthlyGoals = goals.filter((g) => g.period === 'monthly' || g.period === 'quarterly')
    const pool = monthlyGoals.length > 0 ? monthlyGoals : goals
    const avgProgress = pool.length === 0 ? 0 : Math.round(pool.reduce((s, g) => s + g.progress, 0) / pool.length)
    return {
      avgProgress,
      monthlyGoals: pool.slice(0, 4),
      completed: goals.filter((g) => g.status === 'completed').length,
      total: goals.length,
    }
  }, [goals])

  const weeklyChartData = useMemo(() => {
    if (!habits || !habitLogs || !tasks) return []
    const today = parseISO(todayISO)
    const active = habits.filter((h) => !h.archived)
    return Array.from({ length: 7 }, (_, i) => {
      const d = subDays(today, 6 - i)
      const iso = format(d, 'yyyy-MM-dd')
      const habitDone = habitLogs.filter(
        (l) => l.date === iso && l.status === 'completed' && active.some((h) => h.id === l.habitId),
      ).length
      const habitPct = active.length === 0 ? 0 : Math.round((habitDone / active.length) * 100)
      const taskDone = tasks.filter(
        (t) => t.status === 'completed' && (t.completedAt?.slice(0, 10) === iso || t.dueDate === iso),
      ).length
      return {
        day: format(d, 'EEE'),
        date: iso,
        habits: habitPct,
        habitCount: habitDone,
        tasks: taskDone,
      }
    })
  }, [habits, habitLogs, tasks, todayISO])

  const upcomingEvents = useMemo(() => {
    if (!events) return []
    const endISO = format(addDays(parseISO(todayISO), 14), 'yyyy-MM-dd')
    return expandEventsInRange(events, todayISO, endISO).slice(0, 6)
  }, [events, todayISO])

  const upcomingBirthdays = useMemo(() => {
    if (!birthdays) return []
    return birthdays
      .map((b) => computeBirthdayInfo(b, todayISO))
      .sort((a, b) => a.daysUntil - b.daysUntil)
      .slice(0, 4)
  }, [birthdays, todayISO])

  const activeReminders = useMemo(() => {
    if (!reminders) return []
    return reminders
      .filter((r) => !r.completed)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 5)
  }, [reminders])

  async function toggleHabitToday(habitId: string) {
    try {
      const existing = habitLogs.find((l) => l.habitId === habitId && l.date === todayISO)
      if (existing?.status === 'completed') {
        await deleteHabitLog(habitId, todayISO)
        toast('Habit unmarked for today', 'info')
      } else {
        await setHabitLog({
          id: newUuid(),
          habitId,
          date: todayISO,
          status: 'completed',
          updatedAt: new Date().toISOString(),
        })
        const willBeAllDone = todayStats.done + 1 >= todayStats.total && todayStats.total > 0
        if (willBeAllDone && settings.soundEffects) {
          triggerCelebration('big')
          toast('All daily habits completed! Incredible consistency.')
        } else {
          toast('Habit completed!')
        }
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to update habit', 'error')
    }
  }

  async function toggleReminder(id: string, completed: boolean) {
    const r = reminders.find((x) => x.id === id)
    if (!r) return
    try {
      await saveReminder({
        ...r,
        completed: !completed,
        completedAt: !completed ? new Date().toISOString() : undefined,
      })
      toast(!completed ? 'Reminder completed' : 'Reminder reopened', 'info')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to update reminder', 'error')
    }
  }

  function openQuickAdd(type: 'task' | 'event' | 'habit' | 'note') {
    setQtTitle('')
    setQtDate(todayISO)
    setQtTime('09:00')
    setQtDesc('')
    setQtPriority('medium')
    setQtColor('#2563EB')
    setQuickModal(type)
  }

  async function handleQuickSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!qtTitle.trim() || !quickModal) return
    const nowIso = new Date().toISOString()
    try {
      if (quickModal === 'task') {
        await saveTask({
          id: newUuid(),
          title: qtTitle.trim(),
          description: qtDesc.trim(),
          dueDate: qtDate,
          dueTime: qtTime || undefined,
          priority: qtPriority,
          tags: [],
          subtasks: [],
          status: 'todo',
          recurrence: 'none',
          order: tasks.length + 1,
          createdAt: nowIso,
          updatedAt: nowIso,
        })
        toast('Task added to your planner')
      } else if (quickModal === 'event') {
        const cat = categories[0]
        await saveEvent({
          id: newUuid(),
          title: qtTitle.trim(),
          description: qtDesc.trim(),
          startDate: qtDate,
          endDate: qtDate,
          startTime: qtTime || undefined,
          endTime: undefined,
          allDay: !qtTime,
          categoryId: cat?.id ?? '',
          color: qtColor,
          priority: qtPriority,
          recurrence: 'none',
          createdAt: nowIso,
          updatedAt: nowIso,
        })
        toast('Event scheduled')
      } else if (quickModal === 'habit') {
        await saveHabit({
          id: newUuid(),
          name: qtTitle.trim(),
          description: qtDesc.trim(),
          icon: 'Flame',
          color: qtColor,
          frequency: 'daily',
          targetDaysPerWeek: 7,
          customDays: [0, 1, 2, 3, 4, 5, 6],
          archived: false,
          sortOrder: habits.length,
          createdAt: nowIso,
        })
        toast('New habit created')
      } else if (quickModal === 'note') {
        await saveNote({
          id: newUuid(),
          title: qtTitle.trim(),
          content: `<p>${qtDesc.trim()}</p>`,
          plainText: qtDesc.trim(),
          type: 'note',
          date: qtDate,
          folder: 'Quick Notes',
          tags: [],
          pinned: false,
          createdAt: nowIso,
          updatedAt: nowIso,
        })
        toast('Quick note saved')
      }
      setQuickModal(null)
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save item', 'error')
    }
  }

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    )
  }

  const activeMonthIndex = annual.status === 'active' ? parseISO(todayISO).getMonth() : -1

  return (
    <PageTransition>
      {/* Hero Greeting Banner */}
      <section className="card p-6 sm:p-7 relative overflow-hidden subtle-grain">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-text-secondary">
              <span>{formatLongDate(todayISO)}</span>
              <span className="text-border-strong">•</span>
              <span className="font-mono text-text-primary font-semibold tabular-nums">
                {clockStr} IST
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-extrabold tracking-tight text-text-primary leading-tight">
              {greeting}, {settings.profileName || 'Friend'}.
            </h1>
            <div className="flex items-start gap-2 pt-1 text-sm text-text-secondary max-w-xl">
              <Quote className="w-4 h-4 text-accent shrink-0 mt-0.5 opacity-80" />
              <p className="italic leading-relaxed">
                “{quote.text}”{' '}
                <span className="not-italic font-medium text-text-muted">— {quote.author}</span>
              </p>
            </div>
          </div>

          {/* Quick-Add Actions */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            <button onClick={() => openQuickAdd('task')} className="btn-primary">
              <Plus className="w-4 h-4" />
              Task
            </button>
            <button onClick={() => openQuickAdd('event')} className="btn-secondary">
              <CalendarDays className="w-3.5 h-3.5 text-accent" />
              Event
            </button>
            <button onClick={() => openQuickAdd('habit')} className="btn-secondary">
              <Flame className="w-3.5 h-3.5 text-emerald-500" />
              Habit
            </button>
            <button onClick={() => openQuickAdd('note')} className="btn-secondary">
              <BookOpenText className="w-3.5 h-3.5 text-amber-500" />
              Note
            </button>
          </div>
        </div>

        {/* Animated 2027 Annual Progress Timeline */}
        <div className="mt-6 pt-5 border-t border-border-subtle">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-accent" />
              <span className="text-xs font-semibold text-text-primary tracking-wide uppercase">
                2027 Annual Progress
              </span>
            </div>
            <span className="text-xs font-mono font-semibold text-text-secondary tabular-nums">
              {annual.status === 'upcoming'
                ? `Launch in ${annual.daysUntilStart} ${annual.daysUntilStart === 1 ? 'day' : 'days'} · 365 days ahead`
                : annual.status === 'completed'
                  ? '2027 Complete · 365 / 365 days'
                  : `Day ${annual.daysElapsed} of 365 · ${annual.percent}% elapsed · ${annual.daysRemaining} days left`}
            </span>
          </div>
          <div className="grid grid-cols-12 gap-1.5">
            {MONTHS_2027.map((m, idx) => {
              const isPast = annual.status === 'completed' || (annual.status === 'active' && idx < activeMonthIndex)
              const isCurrent = annual.status === 'active' && idx === activeMonthIndex
              return (
                <div key={m} className="space-y-1">
                  <div className="h-2.5 rounded-full bg-surface-muted overflow-hidden relative">
                    {isPast && (
                      <motion.div
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ delay: idx * 0.03, duration: 0.4 }}
                        style={{ transformOrigin: 'left' }}
                        className="h-full w-full bg-accent"
                      />
                    )}
                    {isCurrent && (
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{
                          width: `${Math.round((parseISO(todayISO).getDate() / 30) * 100)}%`,
                        }}
                        transition={{ duration: 0.6 }}
                        className="h-full bg-accent rounded-full"
                      />
                    )}
                  </div>
                  <div
                    className={cn(
                      'text-[10px] text-center font-medium',
                      isCurrent ? 'text-accent font-bold' : 'text-text-muted',
                    )}
                  >
                    {m}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Primary KPI Rings */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Link to="/habits" className="card card-interactive p-5 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-text-muted uppercase tracking-wide">
              Today’s Habits
            </p>
            <p className="text-2xl font-extrabold font-mono text-text-primary tabular-nums">
              {todayStats.done}/{todayStats.total}
            </p>
            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
              <Flame className="w-3.5 h-3.5" />
              {bestStreak}d top active streak
            </p>
          </div>
          <CircularProgress value={todayStats.percent} size={74} strokeWidth={7} color="#10B981">
            <span className="text-xs font-bold font-mono tabular-nums">{todayStats.percent}%</span>
          </CircularProgress>
        </Link>

        <Link to="/tasks" className="card card-interactive p-5 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-text-muted uppercase tracking-wide">
              Daily Tasks
            </p>
            <p className="text-2xl font-extrabold font-mono text-text-primary tabular-nums">
              {taskStats.done}/{taskStats.total}
            </p>
            <p className="text-xs text-text-secondary font-medium flex items-center gap-1">
              {taskStats.overdueCount > 0 ? (
                <span className="text-rose-600 dark:text-rose-400 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {taskStats.overdueCount} overdue
                </span>
              ) : (
                <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  All caught up
                </span>
              )}
            </p>
          </div>
          <CircularProgress value={taskStats.percent} size={74} strokeWidth={7} color="var(--accent)">
            <span className="text-xs font-bold font-mono tabular-nums">{taskStats.percent}%</span>
          </CircularProgress>
        </Link>

        <Link to="/goals" className="card card-interactive p-5 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-text-muted uppercase tracking-wide">
              Monthly Goals
            </p>
            <p className="text-2xl font-extrabold font-mono text-text-primary tabular-nums">
              {goalStats.avgProgress}%
            </p>
            <p className="text-xs text-text-secondary font-medium">
              {goalStats.completed} of {goalStats.total} goals completed
            </p>
          </div>
          <CircularProgress value={goalStats.avgProgress} size={74} strokeWidth={7} color="#0284C7">
            <Target className="w-4 h-4 text-sky-500" />
          </CircularProgress>
        </Link>

        <Link to="/analytics" className="card card-interactive p-5 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-text-muted uppercase tracking-wide">
              Year Progress
            </p>
            <p className="text-2xl font-extrabold font-mono text-text-primary tabular-nums">
              {annual.status === 'upcoming' ? `${annual.daysUntilStart}d` : `${annual.percent}%`}
            </p>
            <p className="text-xs text-text-secondary font-medium">
              {annual.status === 'upcoming' ? 'Until Jan 1, 2027' : `${annual.daysRemaining} days remaining`}
            </p>
          </div>
          <CircularProgress
            value={annual.status === 'upcoming' ? 5 : annual.percent}
            size={74}
            strokeWidth={7}
            color="#F59E0B"
          >
            <span className="text-[11px] font-bold font-mono">2027</span>
          </CircularProgress>
        </Link>
      </section>

      {/* Main Content Grid */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left column (7 cols) */}
        <div className="xl:col-span-7 space-y-5">
          {/* Weekly Productivity Overview */}
          <div className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-text-primary">Weekly Productivity Overview</h2>
                <p className="text-xs text-text-secondary">
                  Daily habit consistency % across the past 7 days (live data)
                </p>
              </div>
              <Link
                to="/analytics"
                className="text-xs font-semibold text-accent hover:underline flex items-center gap-1"
              >
                Full Review <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={weeklyChartData} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="dashHabitGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="var(--accent)" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="day"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <Tooltip
                    formatter={(val, name) =>
                      name === 'habits' ? [`${val}%`, 'Habit Consistency'] : [String(val), 'Tasks Done']
                    }
                  />
                  <Area
                    type="monotone"
                    dataKey="habits"
                    stroke="var(--accent)"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#dashHabitGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Today's Habit Checklist (interactive right on dashboard!) */}
          <div className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-text-primary">Today’s Habit Checklist</h2>
                <p className="text-xs text-text-secondary">
                  Click any habit to mark it done for today
                </p>
              </div>
              <Link
                to="/habits"
                className="text-xs font-semibold text-accent hover:underline flex items-center gap-1"
              >
                All Habits <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {todayStats.activeHabits.length === 0 ? (
              <p className="text-sm text-text-muted py-6 text-center">
                No habits scheduled today. Create your first habit to begin tracking.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {todayStats.activeHabits.map((h) => {
                  const done = habitLogs.some(
                    (l) => l.habitId === h.id && l.date === todayISO && l.status === 'completed',
                  )
                  const streak = computeHabitStats(h, habitLogs, todayISO).currentStreak
                  return (
                    <motion.button
                      key={h.id}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => void toggleHabitToday(h.id)}
                      className={cn(
                        'flex items-center gap-3 p-3 rounded-xl border text-left transition-all',
                        done
                          ? 'bg-emerald-500/8 border-emerald-500/30'
                          : 'bg-surface-muted/45 border-border-subtle hover:border-border-strong',
                      )}
                    >
                      <div
                        className={cn(
                          'w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors',
                          done ? 'bg-emerald-500 text-white' : 'bg-surface border border-border-strong',
                        )}
                      >
                        {done ? (
                          <Check className="w-4 h-4 stroke-[2.5]" />
                        ) : (
                          <IconByName name={h.icon} className="w-3.5 h-3.5" style={{ color: h.color }} />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div
                          className={cn(
                            'text-[13px] font-semibold truncate',
                            done ? 'text-emerald-700 dark:text-emerald-300' : 'text-text-primary',
                          )}
                        >
                          {h.name}
                        </div>
                        <div className="text-[11px] text-text-muted flex items-center gap-1.5">
                          <span className="font-mono">{streak}d streak</span>
                          {h.targetValue && h.targetUnit && (
                            <>
                              <span>•</span>
                              <span>
                                {h.targetValue} {h.targetUnit}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </motion.button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Goal Progress Snapshot */}
          <div className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-text-primary">Goal Momentum</h2>
                <p className="text-xs text-text-secondary">Your active quarterly &amp; monthly targets</p>
              </div>
              <Link
                to="/goals"
                className="text-xs font-semibold text-accent hover:underline flex items-center gap-1"
              >
                Manage Goals <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="space-y-4">
              {goalStats.monthlyGoals.length === 0 ? (
                <p className="text-sm text-text-muted py-4 text-center">No active goals yet.</p>
              ) : (
                goalStats.monthlyGoals.map((g) => (
                  <div key={g.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: g.color }}
                        />
                        <span className="font-semibold text-text-primary truncate">{g.title}</span>
                        <span className="text-[10.5px] px-1.5 py-0.5 rounded bg-surface-muted text-text-muted capitalize shrink-0">
                          {g.period}
                        </span>
                      </div>
                      <span className="font-mono text-xs font-bold text-text-primary tabular-nums">
                        {g.progress}%
                      </span>
                    </div>
                    <ProgressBar value={g.progress} color={g.color} height={6} />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right column (5 cols) */}
        <div className="xl:col-span-5 space-y-5">
          {/* Today's Schedule & Upcoming Events */}
          <div className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-text-primary">Schedule &amp; Upcoming Events</h2>
                <p className="text-xs text-text-secondary">Next 14 days from your 2027 calendar</p>
              </div>
              <button
                onClick={() => navigate('/calendar')}
                className="text-xs font-semibold text-accent hover:underline flex items-center gap-1"
              >
                Calendar <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-2.5">
              {upcomingEvents.length === 0 ? (
                <p className="text-sm text-text-muted py-5 text-center">No events in the next 14 days.</p>
              ) : (
                upcomingEvents.map((inst) => (
                  <div
                    key={inst.instanceId}
                    onClick={() => navigate('/calendar')}
                    className="flex items-start gap-3 p-3 rounded-xl bg-surface-muted/45 hover:bg-surface-muted border border-border-subtle transition-colors cursor-pointer"
                  >
                    <div
                      className="w-1 self-stretch rounded-full shrink-0"
                      style={{ backgroundColor: inst.event.color }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13.5px] font-semibold text-text-primary truncate">
                          {inst.event.title}
                        </span>
                        <PriorityBadge priority={inst.event.priority} />
                      </div>
                      <div className="text-xs text-text-secondary mt-1 flex flex-wrap items-center gap-2">
                        <span>
                          {inst.occurrenceDate === todayISO
                            ? 'Today'
                            : formatDateDisplay(inst.occurrenceDate, settings.dateFormat)}
                        </span>
                        <span className="text-border-strong">•</span>
                        <span className="flex items-center gap-1 font-mono text-[11px]">
                          <Clock className="w-3 h-3" />
                          {inst.event.allDay
                            ? 'All day'
                            : formatTimeDisplay(inst.event.startTime, settings.timeFormat)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Upcoming Birthdays */}
          <div className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <Cake className="w-4 h-4 text-pink-500" />
                <h2 className="text-base font-bold text-text-primary">Upcoming Birthdays</h2>
              </div>
              <Link
                to="/calendar?tab=birthdays"
                className="text-xs font-semibold text-accent hover:underline"
              >
                Manage
              </Link>
            </div>
            <div className="space-y-2.5">
              {upcomingBirthdays.length === 0 ? (
                <p className="text-sm text-text-muted py-4 text-center">No birthdays saved yet.</p>
              ) : (
                upcomingBirthdays.map((b) => (
                  <div
                    key={b.birthday.id}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-border-subtle bg-surface-muted/35"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {b.birthday.photoUrl ? (
                        <img
                          src={b.birthday.photoUrl}
                          alt={b.birthday.name}
                          className="w-9 h-9 rounded-full object-cover shrink-0 border border-border-subtle"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-pink-500/12 text-pink-600 dark:text-pink-400 font-bold text-xs flex items-center justify-center shrink-0">
                          {b.birthday.name.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-text-primary truncate">
                          {b.birthday.name}
                        </div>
                        <div className="text-[11px] text-text-muted">
                          {b.birthday.relationship} · Turning {b.turningAge}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={cn(
                          'text-xs font-mono font-bold px-2 py-0.5 rounded-full',
                          b.isToday
                            ? 'bg-pink-500 text-white'
                            : b.daysUntil <= 14
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : 'bg-surface-muted text-text-secondary',
                        )}
                      >
                        {b.isToday ? 'Today!' : `${b.daysUntil}d`}
                      </span>
                      <div className="text-[10.5px] text-text-muted mt-0.5">
                        {format(parseISO(b.nextDateISO), 'dd MMM')}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Upcoming & Overdue Reminders */}
          <div className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-500" />
                <h2 className="text-base font-bold text-text-primary">Reminders</h2>
              </div>
              <Link
                to="/calendar?tab=reminders"
                className="text-xs font-semibold text-accent hover:underline"
              >
                View all
              </Link>
            </div>
            <div className="space-y-2">
              {activeReminders.length === 0 ? (
                <p className="text-sm text-text-muted py-4 text-center">No pending reminders.</p>
              ) : (
                activeReminders.map((r) => {
                  const overdue = r.dueDate < todayISO
                  return (
                    <div
                      key={r.id}
                      className="flex items-center gap-3 p-2.5 rounded-xl border border-border-subtle hover:bg-surface-muted/50 transition-colors"
                    >
                      <button
                        onClick={() => void toggleReminder(r.id, r.completed)}
                        className="w-5 h-5 rounded-md border border-border-strong flex items-center justify-center text-transparent hover:border-accent hover:text-accent/50 shrink-0 transition-colors"
                        aria-label={`Complete reminder ${r.title}`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-medium text-text-primary truncate">
                          {r.title}
                        </div>
                        <div
                          className={cn(
                            'text-[11px] font-mono',
                            overdue ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-text-muted',
                          )}
                        >
                          {overdue ? 'Overdue · ' : ''}
                          {formatDateDisplay(r.dueDate, settings.dateFormat)}
                          {r.dueTime ? ` · ${formatTimeDisplay(r.dueTime, settings.timeFormat)}` : ''}
                        </div>
                      </div>
                      <PriorityBadge priority={r.priority} />
                    </div>
                  )
                })
              )}
            </div>
          </div>

          {/* Quick link to Today's Tasks */}
          <div className="card p-5 accent-tint-surface flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-accent text-white flex items-center justify-center shrink-0">
                <CheckSquare className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-text-primary">Ready to focus?</div>
                <div className="text-xs text-text-secondary">
                  Open Kanban board or priority list to clear today’s tasks.
                </div>
              </div>
            </div>
            <Link to="/tasks" className="btn-primary shrink-0 text-xs">
              Open
            </Link>
          </div>
        </div>
      </section>

      {/* Quick-Add Modal */}
      <Modal
        open={quickModal !== null}
        onClose={() => setQuickModal(null)}
        title={
          quickModal === 'task'
            ? 'Quick Add Task'
            : quickModal === 'event'
              ? 'Quick Add Event'
              : quickModal === 'habit'
                ? 'Quick Create Habit'
                : 'Quick Note'
        }
        subtitle="Saved immediately to your local-first My 2027 database."
        footer={
          <>
            <button onClick={() => setQuickModal(null)} className="btn-secondary">
              Cancel
            </button>
            <button onClick={handleQuickSubmit} className="btn-primary">
              Save
            </button>
          </>
        }
      >
        <form onSubmit={handleQuickSubmit} className="space-y-4">
          <div>
            <label className="field-label">Title</label>
            <input
              autoFocus
              className="field-input"
              placeholder={
                quickModal === 'habit'
                  ? 'e.g., Meditate 10 minutes'
                  : quickModal === 'event'
                    ? 'e.g., Dentist appointment'
                    : quickModal === 'note'
                      ? 'Note heading...'
                      : 'What needs to be done?'
              }
              value={qtTitle}
              onChange={(e) => setQtTitle(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="field-label">Description / Details</label>
            <textarea
              className="field-input min-h-[80px] resize-y"
              placeholder="Optional context or notes..."
              value={qtDesc}
              onChange={(e) => setQtDesc(e.target.value)}
            />
          </div>
          {quickModal !== 'habit' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="field-label">Date</label>
                <input
                  type="date"
                  className="field-input"
                  value={qtDate}
                  onChange={(e) => setQtDate(e.target.value)}
                />
              </div>
              {quickModal !== 'note' && (
                <div>
                  <label className="field-label">Time (optional)</label>
                  <input
                    type="time"
                    className="field-input"
                    value={qtTime}
                    onChange={(e) => setQtTime(e.target.value)}
                  />
                </div>
              )}
            </div>
          )}
          {(quickModal === 'task' || quickModal === 'event') && (
            <div>
              <label className="field-label">Priority</label>
              <select
                className="field-input"
                value={qtPriority}
                onChange={(e) => setQtPriority(e.target.value as 'low' | 'medium' | 'high')}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          )}
          {(quickModal === 'habit' || quickModal === 'event') && (
            <div>
              <label className="field-label">Color</label>
              <div className="flex flex-wrap gap-2">
                {['#2563EB', '#10B981', '#0284C7', '#F59E0B', '#EF4444', '#EC4899', '#0D9488'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setQtColor(c)}
                    className={cn(
                      'w-7 h-7 rounded-full border-2 transition-transform',
                      qtColor === c ? 'scale-110 border-text-primary' : 'border-transparent',
                    )}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          )}
        </form>
      </Modal>
    </PageTransition>
  )
}
