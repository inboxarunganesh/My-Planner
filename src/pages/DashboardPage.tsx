import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { addDays, differenceInCalendarDays, format, parseISO, subDays } from 'date-fns'
import { motion } from 'framer-motion'
import {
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
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpenText,
  Cake,
  CalendarDays,
  Check,
  Clock,
  Flame,
  Image as ImageIcon,
  Plus,
  Quote,
  Sparkles,
  Trophy,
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
import { computeAchievements } from '../utils/achievements'
import { SemiGaugeChart } from '../components/ui/Charts'
import { DatePicker } from '../components/ui/DatePicker'
import { TimePicker } from '../components/ui/TimePicker'
import {
  IconByName,
  PageTransition,
  PriorityBadge,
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
  const [qtColor, setQtColor] = useState('#163832')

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
    notes,
    visionItems,
    countdowns,
    weeklyReflections,
    achievements,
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
    const activeHabits = habits.filter((h) => !h.archived && isHabitScheduledOnDate(h, todayISO))
    const done = activeHabits.filter((h) =>
      habitLogs.some((l) => l.habitId === h.id && l.date === todayISO && l.status === 'completed'),
    ).length
    const total = activeHabits.length
    const percent = total === 0 ? 0 : Math.round((done / total) * 100)
    return { done, total, percent, activeHabits }
  }, [habits, habitLogs, todayISO])

  const bestStreak = useMemo(
    () =>
      habits
        .filter((h) => !h.archived)
        .reduce((max, h) => Math.max(max, computeHabitStats(h, habitLogs, todayISO).currentStreak), 0),
    [habits, habitLogs, todayISO],
  )

  const taskStats = useMemo(() => {
    const todayTasks = tasks.filter((t) => t.dueDate === todayISO)
    const pool = todayTasks.length > 0 ? todayTasks : tasks
    const done = pool.filter((t) => t.status === 'completed').length
    const inProg = pool.filter((t) => t.status === 'in_progress').length
    const total = pool.length
    const overdueCount = tasks.filter((t) => t.status !== 'completed' && t.dueDate && t.dueDate < todayISO).length
    return {
      done,
      inProg,
      total,
      percent: total === 0 ? 0 : Math.round((done / total) * 100),
      inProgPct: total === 0 ? 0 : Math.round((inProg / total) * 100),
      overdueCount,
    }
  }, [tasks, todayISO])

  const goalStats = useMemo(() => {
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

  const badgeCount = useMemo(
    () =>
      computeAchievements({
        habits,
        habitLogs,
        tasks,
        goals,
        notes,
        visionItems,
        countdowns,
        weeklyReflections,
        storedUnlocks: achievements,
        todayISO,
      }).filter((b) => b.unlocked).length,
    [habits, habitLogs, tasks, goals, notes, visionItems, countdowns, weeklyReflections, achievements, todayISO],
  )

  // Donezo-inspired rounded capsule bar chart (hatched background for 0% / pending days!)
  const weeklyChartData = useMemo(() => {
    const today = parseISO(todayISO)
    const active = habits.filter((h) => !h.archived)
    return Array.from({ length: 7 }, (_, i) => {
      const d = subDays(today, 6 - i)
      const iso = format(d, 'yyyy-MM-dd')
      const habitDone = habitLogs.filter(
        (l) => l.date === iso && l.status === 'completed' && active.some((h) => h.id === l.habitId),
      ).length
      const habitPct = active.length === 0 ? 0 : Math.round((habitDone / active.length) * 100)
      return {
        day: format(d, 'EEEEE'), // single letter S M T W T F S like Donezo
        fullDay: format(d, 'EEE, dd MMM'),
        displayVal: habitPct > 0 ? habitPct : 22, // subtle hatched bar height for visual balance on empty days
        actualPct: habitPct,
        habitCount: habitDone,
        isToday: iso === todayISO,
      }
    })
  }, [habits, habitLogs, todayISO])

  const upcomingEvents = useMemo(() => {
    const endISO = format(addDays(parseISO(todayISO), 14), 'yyyy-MM-dd')
    return expandEventsInRange(events, todayISO, endISO).slice(0, 5)
  }, [events, todayISO])

  const upcomingBirthdays = useMemo(
    () =>
      birthdays
        .map((b) => computeBirthdayInfo(b, todayISO))
        .sort((a, b) => a.daysUntil - b.daysUntil)
        .slice(0, 3),
    [birthdays, todayISO],
  )

  const activeReminders = useMemo(
    () =>
      reminders
        .filter((r) => !r.completed)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .slice(0, 4),
    [reminders],
  )

  const nextCountdown = useMemo(() => {
    const future = countdowns
      .map((c) => ({
        item: c,
        daysLeft: differenceInCalendarDays(parseISO(c.targetDate), parseISO(todayISO)),
      }))
      .filter((x) => x.daysLeft >= 0)
      .sort((a, b) => (Number(b.item.pinned) - Number(a.item.pinned)) || a.daysLeft - b.daysLeft)
    return future[0] ?? null
  }, [countdowns, todayISO])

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
    setQtColor('#163832')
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
      {/* Clean Modern Page Header (Donezo-inspired) */}
      <section className="flex flex-col xl:flex-row xl:items-end justify-between gap-5">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-text-muted tracking-wide">
            {formatLongDate(todayISO)}
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-text-primary leading-tight">
            {greeting}, {settings.profileName || 'Friend'}.
          </h1>
          <p className="text-sm text-text-secondary flex items-center gap-2">
            <Quote className="w-3.5 h-3.5 text-accent shrink-0" />
            <span className="italic">
              “{quote.text}” <span className="not-italic text-text-muted">— {quote.author}</span>
            </span>
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          <button onClick={() => openQuickAdd('task')} className="btn-primary">
            <Plus className="w-4 h-4" /> Add Task
          </button>
          <button onClick={() => openQuickAdd('event')} className="btn-secondary">
            <CalendarDays className="w-3.5 h-3.5 text-accent" /> Event
          </button>
          <button onClick={() => openQuickAdd('habit')} className="btn-secondary">
            <Flame className="w-3.5 h-3.5 text-emerald-600" /> Habit
          </button>
          <button onClick={() => openQuickAdd('note')} className="btn-secondary">
            <BookOpenText className="w-3.5 h-3.5 text-[#B58122]" /> Note
          </button>
        </div>
      </section>

      {/* Top KPI Bento Row — 1 Forest Hero + 3 Clean White Cards with ↗ buttons */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Link to="/analytics" className="card-forest-hero p-5 sm:p-6 flex flex-col justify-between min-h-[154px] group">
          <div className="relative z-10 flex items-start justify-between">
            <span className="text-sm font-semibold text-[#DAF1DE]">
              {annual.status === 'upcoming' ? '2027 Launch' : '2027 Year Progress'}
            </span>
            <span className="w-8 h-8 rounded-full bg-white text-[#051F20] flex items-center justify-center transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>
          <div className="relative z-10 mt-4">
            <div className="text-4xl font-extrabold font-display tracking-tight tabular-nums leading-none">
              {annual.status === 'upcoming' ? `${annual.daysUntilStart}d` : `${annual.percent}%`}
            </div>
            <div className="inline-flex items-center gap-1.5 mt-3 px-2.5 py-1 rounded-full bg-white/12 text-[11px] font-medium text-[#DAF1DE]">
              <Sparkles className="w-3 h-3 text-[#D9A441]" />
              {annual.status === 'upcoming'
                ? 'Countdown to Day 1'
                : `Day ${annual.daysElapsed} of 365 · ${annual.daysRemaining}d left`}
            </div>
          </div>
        </Link>

        <Link to="/habits" className="card card-interactive p-5 sm:p-6 flex flex-col justify-between min-h-[154px] group">
          <div className="flex items-start justify-between">
            <span className="text-sm font-semibold text-text-secondary">Today’s Habits</span>
            <span className="icon-arrow-btn">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-4">
            <div className="text-4xl font-extrabold font-display tracking-tight text-text-primary tabular-nums leading-none">
              {todayStats.done}
              <span className="text-xl text-text-muted font-bold">/{todayStats.total}</span>
            </div>
            <div className="inline-flex items-center gap-1.5 mt-3 px-2.5 py-1 rounded-full bg-emerald-500/10 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              <Flame className="w-3 h-3" />
              {bestStreak}d top streak · {todayStats.percent}% today
            </div>
          </div>
        </Link>

        <Link to="/tasks" className="card card-interactive p-5 sm:p-6 flex flex-col justify-between min-h-[154px] group">
          <div className="flex items-start justify-between">
            <span className="text-sm font-semibold text-text-secondary">Daily Tasks</span>
            <span className="icon-arrow-btn">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-4">
            <div className="text-4xl font-extrabold font-display tracking-tight text-text-primary tabular-nums leading-none">
              {taskStats.done}
              <span className="text-xl text-text-muted font-bold">/{taskStats.total}</span>
            </div>
            <div
              className={cn(
                'inline-flex items-center gap-1.5 mt-3 px-2.5 py-1 rounded-full text-[11px] font-semibold',
                taskStats.overdueCount > 0
                  ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                  : 'bg-accent-soft text-accent',
              )}
            >
              {taskStats.overdueCount > 0 ? (
                <>
                  <AlertCircle className="w-3 h-3" />
                  {taskStats.overdueCount} overdue
                </>
              ) : (
                <>
                  <Check className="w-3 h-3" />
                  All caught up
                </>
              )}
            </div>
          </div>
        </Link>

        <Link to="/goals" className="card card-interactive p-5 sm:p-6 flex flex-col justify-between min-h-[154px] group">
          <div className="flex items-start justify-between">
            <span className="text-sm font-semibold text-text-secondary">Goal Momentum</span>
            <span className="icon-arrow-btn">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-4">
            <div className="text-4xl font-extrabold font-display tracking-tight text-text-primary tabular-nums leading-none">
              {goalStats.avgProgress}%
            </div>
            <div className="inline-flex items-center gap-1.5 mt-3 px-2.5 py-1 rounded-full bg-[#D9A441]/15 text-[11px] font-semibold text-[#9A6F18] dark:text-[#F0CA7A]">
              <Trophy className="w-3 h-3" />
              {goalStats.completed}/{goalStats.total} done · {badgeCount} badges
            </div>
          </div>
        </Link>
      </section>

      {/* Middle Bento Row: Hatched Capsule Analytics + Organic Dark Live Clock + Reminders */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Weekly Habit Analytics (Donezo rounded capsule + hatched bars) */}
        <div className="xl:col-span-5 card p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-text-primary">Habit Analytics</h2>
              <p className="text-xs text-text-muted">Past 7 days consistency %</p>
            </div>
            <Link to="/habits" className="text-xs font-semibold text-accent hover:underline flex items-center gap-1">
              Details <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyChartData} margin={{ top: 10, right: 6, left: -24, bottom: 0 }}>
                <defs>
                  <pattern
                    id="dashBarHatch"
                    patternUnits="userSpaceOnUse"
                    width="8"
                    height="8"
                    patternTransform="rotate(42)"
                  >
                    <line
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="8"
                      stroke="var(--hatch-stroke)"
                      strokeWidth="3"
                    />
                  </pattern>
                </defs>
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'var(--text-muted)', fontSize: 12, fontWeight: 600 }}
                />
                <YAxis
                  domain={[0, 100]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  cursor={{ fill: 'var(--accent-soft)', radius: 12 }}
                  formatter={(_val, _name, props) => {
                    const p = props?.payload as { actualPct: number; habitCount: number }
                    return [`${p.actualPct}% (${p.habitCount} done)`, 'Consistency']
                  }}
                  labelFormatter={(_label, items) => {
                    const p = items?.[0]?.payload as { fullDay?: string } | undefined
                    return p?.fullDay ?? ''
                  }}
                />
                <Bar dataKey="displayVal" radius={[999, 999, 999, 999]} barSize={32}>
                  {weeklyChartData.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={
                        entry.actualPct === 0
                          ? 'url(#dashBarHatch)'
                          : entry.isToday
                            ? '#0B2B26'
                            : entry.actualPct >= 75
                              ? '#235347'
                              : '#8EB69B'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Semi-Circular Arc Progress Gauge (Donezo / AeuxGlobal) */}
        <div className="xl:col-span-4 card p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-base font-bold text-text-primary">Task Progress</h2>
              <p className="text-xs text-text-muted">Live completion breakdown</p>
            </div>
            <Link to="/tasks" className="icon-arrow-btn" aria-label="Open Tasks">
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="flex-1 flex items-center justify-center py-2">
            <SemiGaugeChart
              completedPct={taskStats.percent}
              inProgressPct={taskStats.inProgPct}
              centerValue={`${taskStats.percent}%`}
              centerLabel="Tasks Completed"
              size={220}
            />
          </div>
        </div>

        {/* Organic Dark Live Clock & Featured Countdown */}
        <div className="xl:col-span-3 card-clock-organic p-6 flex flex-col justify-between min-h-[250px]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-[0.12em] text-[#8EB69B]">
              Live Focus Clock
            </span>
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          </div>

          <div className="my-4">
            <div className="font-mono text-3xl sm:text-[34px] font-bold tracking-tight text-white tabular-nums leading-none">
              {clockStr}
            </div>
            <div className="text-xs text-[#8EB69B] mt-2 font-medium">
              Asia/Kolkata (IST)
            </div>
          </div>

          {nextCountdown ? (
            <Link
              to="/countdowns"
              className="p-3.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/12 transition-colors flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#D9A441]">
                  Next Countdown
                </div>
                <div className="text-xs font-bold text-white truncate">
                  {nextCountdown.item.title}
                </div>
              </div>
              <span className="font-mono text-sm font-extrabold text-[#DAF1DE] shrink-0">
                {nextCountdown.daysLeft === 0 ? 'Today!' : `${nextCountdown.daysLeft}d`}
              </span>
            </Link>
          ) : (
            <Link
              to="/countdowns"
              className="p-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/12 text-xs font-semibold text-[#DAF1DE] flex items-center justify-between transition-colors"
            >
              <span>Add a Milestone Countdown</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </section>

      {/* Annual 2027 Progress Timeline Strip */}
      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#D9A441]" />
            <span className="text-xs font-bold text-text-primary tracking-wider uppercase">
              2027 Annual Timeline
            </span>
          </div>
          <span className="text-xs font-mono font-semibold text-text-secondary tabular-nums">
            {annual.status === 'upcoming'
              ? `Starts in ${annual.daysUntilStart}d · 365 fresh days`
              : `Day ${annual.daysElapsed} / 365 · ${annual.percent}% elapsed`}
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
                      transition={{ delay: idx * 0.025, duration: 0.4 }}
                      style={{ transformOrigin: 'left' }}
                      className="h-full w-full bg-[#163832] dark:bg-[#8EB69B]"
                    />
                  )}
                  {isCurrent && (
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.round((parseISO(todayISO).getDate() / 30) * 100)}%` }}
                      transition={{ duration: 0.6 }}
                      className="h-full bg-[#235347] dark:bg-[#6EE7B7] rounded-full"
                    />
                  )}
                </div>
                <div className={cn('text-[10px] text-center font-medium', isCurrent ? 'text-accent font-bold' : 'text-text-muted')}>
                  {m}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Bottom Interactive Grid */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Interactive Today's Habits + Vision/Reflection shortcut */}
        <div className="xl:col-span-7 space-y-5">
          <div className="card p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-text-primary">Today’s Habit Checklist</h2>
                <p className="text-xs text-text-muted">Tap any card to check off for today</p>
              </div>
              <Link to="/habits" className="text-xs font-semibold text-accent hover:underline flex items-center gap-1">
                All Habits <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {todayStats.activeHabits.length === 0 ? (
              <div className="py-8 text-center space-y-3">
                <p className="text-sm text-text-muted">No habits yet. Build your first daily system for 2027.</p>
                <button onClick={() => openQuickAdd('habit')} className="btn-secondary text-xs">
                  <Plus className="w-3.5 h-3.5" /> Create Habit
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
                        'flex items-center gap-2.5 px-3 py-2 rounded-xl border text-left transition-all',
                        done
                          ? 'bg-[#DAF1DE]/45 dark:bg-[#235347]/35 border-[#235347]/35'
                          : 'bg-surface-muted/45 border-border-subtle hover:border-border-strong',
                      )}
                    >
                      <div
                        className={cn(
                          'w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors',
                          done
                            ? 'bg-[#163832] dark:bg-[#8EB69B] text-white dark:text-[#051F20]'
                            : 'bg-surface border border-border-strong',
                        )}
                      >
                        {done ? (
                          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        ) : (
                          <IconByName name={h.icon} className="w-3.5 h-3.5" style={{ color: h.color }} />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className={cn('text-[13px] font-semibold truncate leading-tight', done ? 'text-[#0B2B26] dark:text-[#DAF1DE]' : 'text-text-primary')}>
                          {h.name}
                        </div>
                        <div className="text-[10.5px] text-text-muted font-mono leading-tight mt-0.5">
                          {streak}d streak{h.targetValue && h.targetUnit ? ` · ${h.targetValue} ${h.targetUnit}` : ''}
                        </div>
                      </div>
                    </motion.button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Quick Jump Cards for New Phase 3 Modules */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Link to="/vision-board" className="card card-interactive p-5 space-y-2">
              <div className="w-9 h-9 rounded-xl bg-accent-soft text-accent flex items-center justify-center">
                <ImageIcon className="w-4.5 h-4.5" />
              </div>
              <div className="font-bold text-sm text-text-primary">Vision Board</div>
              <div className="text-xs text-text-muted">{visionItems.length} aspirations pinned</div>
            </Link>
            <Link to="/countdowns" className="card card-interactive p-5 space-y-2">
              <div className="w-9 h-9 rounded-xl bg-[#D9A441]/15 text-[#B58122] dark:text-[#F0CA7A] flex items-center justify-center">
                <Clock className="w-4.5 h-4.5" />
              </div>
              <div className="font-bold text-sm text-text-primary">Countdowns</div>
              <div className="text-xs text-text-muted">{countdowns.length} milestones tracked</div>
            </Link>
            <Link to="/achievements" className="card card-interactive p-5 space-y-2">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                <Trophy className="w-4.5 h-4.5" />
              </div>
              <div className="font-bold text-sm text-text-primary">Achievements</div>
              <div className="text-xs text-text-muted">{badgeCount} badges unlocked</div>
            </Link>
          </div>
        </div>

        {/* Right: Schedule + Birthdays + Reminders */}
        <div className="xl:col-span-5 space-y-5">
          <div className="card p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="text-base font-bold text-text-primary">Upcoming Schedule</h2>
              <button onClick={() => navigate('/calendar')} className="text-xs font-semibold text-accent hover:underline flex items-center gap-1">
                Calendar <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-2.5">
              {upcomingEvents.length === 0 ? (
                <p className="text-sm text-text-muted py-4 text-center">No events in the next 14 days.</p>
              ) : (
                upcomingEvents.map((inst) => (
                  <div
                    key={inst.instanceId}
                    onClick={() => navigate('/calendar')}
                    className="flex items-start gap-3 p-3 rounded-2xl bg-surface-muted/45 hover:bg-surface-muted border border-border-subtle transition-colors cursor-pointer"
                  >
                    <div className="w-1.5 self-stretch rounded-full shrink-0" style={{ backgroundColor: inst.event.color }} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-text-primary truncate">{inst.event.title}</span>
                        <PriorityBadge priority={inst.event.priority} />
                      </div>
                      <div className="text-xs text-text-secondary mt-1 flex items-center gap-2 font-mono text-[11px]">
                        <span>
                          {inst.occurrenceDate === todayISO ? 'Today' : formatDateDisplay(inst.occurrenceDate, settings.dateFormat)}
                        </span>
                        <span>•</span>
                        <span>{inst.event.allDay ? 'All day' : formatTimeDisplay(inst.event.startTime, settings.timeFormat)}</span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#D9A441]" />
                <h2 className="text-base font-bold text-text-primary">Reminders</h2>
              </div>
              <Link to="/calendar?tab=reminders" className="text-xs font-semibold text-accent hover:underline">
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
                      className="flex items-center gap-3 p-3 rounded-2xl border border-border-subtle hover:bg-surface-muted/45 transition-colors"
                    >
                      <button
                        onClick={() => void toggleReminder(r.id, r.completed)}
                        className="w-5 h-5 rounded-md border border-border-strong flex items-center justify-center text-transparent hover:border-accent hover:text-accent/50 shrink-0 transition-colors"
                        aria-label={`Complete reminder ${r.title}`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-semibold text-text-primary truncate">{r.title}</div>
                        <div className={cn('text-[11px] font-mono', overdue ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-text-muted')}>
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

          {upcomingBirthdays.length > 0 && (
            <div className="card p-6">
              <div className="flex items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-2">
                  <Cake className="w-4 h-4 text-pink-500" />
                  <h2 className="text-base font-bold text-text-primary">Upcoming Birthdays</h2>
                </div>
                <Link to="/calendar?tab=birthdays" className="text-xs font-semibold text-accent hover:underline">
                  Manage
                </Link>
              </div>
              <div className="space-y-2">
                {upcomingBirthdays.map((b) => (
                  <div key={b.birthday.id} className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-surface-muted/40 border border-border-subtle">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-text-primary truncate">{b.birthday.name}</div>
                      <div className="text-[11px] text-text-muted">Turning {b.turningAge} · {format(parseISO(b.nextDateISO), 'dd MMM')}</div>
                    </div>
                    <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-full bg-accent-soft text-accent">
                      {b.isToday ? 'Today!' : `${b.daysUntil}d`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Quick-Add Modal using modern custom DatePicker & TimePicker */}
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
        subtitle="Saved instantly to your Supabase cloud account."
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
                <DatePicker value={qtDate} onChange={setQtDate} />
              </div>
              {quickModal !== 'note' && (
                <div>
                  <label className="field-label">Time (optional)</label>
                  <TimePicker value={qtTime} onChange={setQtTime} />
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
                {['#163832', '#235347', '#0F766E', '#D9A441', '#5F8E72', '#C25638', '#9D3E5E'].map((c) => (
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
