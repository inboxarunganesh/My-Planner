import { useMemo, useState } from 'react'
import { addDays, format, parseISO, subDays } from 'date-fns'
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
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  Flame,
  MessageSquarePlus,
  Minus,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { newUuid } from '../db/supabaseRepository'
import { usePlannerData } from '../context/DataContext'
import { exportHabitsCSV } from '../db/exportImport'
import { useApp } from '../context/AppContext'
import type { Habit, HabitFrequency, HabitLogStatus } from '../types/models'
import { getAllDatesInYear, formatDateDisplay } from '../utils/dates'
import {
  computeHabitStats,
  isHabitScheduledOnDate,
  triggerCelebration,
} from '../utils/stats'
import {
  CircularProgress,
  EmptyState,
  HABIT_ICON_NAMES,
  IconByName,
  PageTransition,
  ProgressBar,
} from '../components/ui/MotionPrimitives'
import { Modal, SlideOver } from '../components/ui/Modal'
import { cn } from '../utils/cn'

const HABIT_COLORS = [
  '#10B981',
  '#2563EB',
  '#0284C7',
  '#0D9488',
  '#F59E0B',
  '#E11D48',
  '#EC4899',
  '#059669',
  '#475569',
  '#EA580C',
]
const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

export function HabitsPage() {
  const { settings, todayISO, toast, confirm } = useApp()
  const data = usePlannerData()
  const [selectedDate, setSelectedDate] = useState(todayISO)
  const [heatmapYear, setHeatmapYear] = useState<number>(2027)
  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null)
  const [noteModal, setNoteModal] = useState<{ habitId: string; date: string; text: string; value: string } | null>(null)

  const [habitModalOpen, setHabitModalOpen] = useState(false)
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null)
  const [form, setForm] = useState({
    name: '',
    description: '',
    icon: 'Flame',
    color: '#10B981',
    frequency: 'daily' as HabitFrequency,
    targetDaysPerWeek: 7,
    customDays: [0, 1, 2, 3, 4, 5, 6] as number[],
    targetValue: '',
    targetUnit: '',
    category: 'Personal',
  })

  const habits = data.habits
  const logs = data.habitLogs
  const activeHabits = useMemo(() => habits.filter((h) => !h.archived), [habits])

  const logIndex = useMemo(() => {
    const map = new Map<string, (typeof logs)[number]>()
    for (const l of logs) map.set(`${l.habitId}__${l.date}`, l)
    return map
  }, [logs])

  const habitStatsMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeHabitStats>>()
    for (const h of activeHabits) {
      map.set(h.id, computeHabitStats(h, logs, todayISO))
    }
    return map
  }, [activeHabits, logs, todayISO])

  // Aggregate real stats
  const summary = useMemo(() => {
    const scheduledToday = activeHabits.filter((h) => isHabitScheduledOnDate(h, selectedDate))
    const doneToday = scheduledToday.filter(
      (h) => logIndex.get(`${h.id}__${selectedDate}`)?.status === 'completed',
    ).length
    const todayPct =
      scheduledToday.length === 0 ? 0 : Math.round((doneToday / scheduledToday.length) * 100)

    const allStats = [...habitStatsMap.values()]
    const overallConsistency =
      allStats.length === 0
        ? 0
        : Math.round(allStats.reduce((acc, s) => acc + s.consistencyPercent, 0) / allStats.length)
    const bestCurrentStreak = allStats.reduce((m, s) => Math.max(m, s.currentStreak), 0)
    const longestStreak = allStats.reduce((m, s) => Math.max(m, s.longestStreak), 0)
    const totalMissed = allStats.reduce((acc, s) => acc + s.missedCount, 0)
    const totalCompleted = allStats.reduce((acc, s) => acc + s.completedCount, 0)

    return {
      doneToday,
      scheduledCount: scheduledToday.length,
      todayPct,
      overallConsistency,
      bestCurrentStreak,
      longestStreak,
      totalMissed,
      totalCompleted,
    }
  }, [activeHabits, selectedDate, logIndex, habitStatsMap])

  // Full-year heatmap dates grouped into weeks (GitHub style)
  const heatmapData = useMemo(() => {
    const allDates = getAllDatesInYear(heatmapYear)
    const firstDow = parseISO(allDates[0]).getDay()
    const cells: Array<{ date: string | null; count: number; total: number; ratio: number }> = []
    for (let i = 0; i < firstDow; i++) {
      cells.push({ date: null, count: 0, total: 0, ratio: -1 })
    }
    for (const d of allDates) {
      const total = activeHabits.length
      const count = activeHabits.filter((h) => logIndex.get(`${h.id}__${d}`)?.status === 'completed').length
      const ratio = total === 0 ? 0 : count / total
      cells.push({ date: d, count, total, ratio })
    }
    const weeks: Array<typeof cells> = []
    for (let i = 0; i < cells.length; i += 7) {
      weeks.push(cells.slice(i, i + 7))
    }
    return weeks
  }, [heatmapYear, activeHabits, logIndex])

  // Monthly comparison chart data for heatmapYear
  const monthlyChartData = useMemo(() => {
    return Array.from({ length: 12 }, (_, m) => {
      const prefix = `${heatmapYear}-${String(m + 1).padStart(2, '0')}`
      const mLogs = logs.filter((l) => l.date.startsWith(prefix) && activeHabits.some((h) => h.id === l.habitId))
      const done = mLogs.filter((l) => l.status === 'completed').length
      const denom = mLogs.filter((l) => l.status !== 'skipped').length
      const pct = denom === 0 ? 0 : Math.round((done / denom) * 100)
      return {
        month: format(new Date(heatmapYear, m, 1), 'MMM'),
        pct,
        completed: done,
      }
    })
  }, [heatmapYear, logs, activeHabits])

  const habitPerfData = useMemo(
    () =>
      activeHabits
        .map((h) => ({
          name: h.name.length > 18 ? `${h.name.slice(0, 18)}…` : h.name,
          fullName: h.name,
          pct: habitStatsMap.get(h.id)?.consistencyPercent ?? 0,
          color: h.color,
        }))
        .sort((a, b) => b.pct - a.pct),
    [activeHabits, habitStatsMap],
  )

  const selectedHabit = activeHabits.find((h) => h.id === selectedHabitId) ?? null
  const selectedHabitStats = selectedHabit ? habitStatsMap.get(selectedHabit.id) ?? null : null

  async function setStatus(habit: Habit, date: string, status: HabitLogStatus | 'clear') {
    try {
      if (status === 'clear') {
        await data.deleteHabitLog(habit.id, date)
        return
      }
      const existing = logIndex.get(`${habit.id}__${date}`)
      await data.setHabitLog({
        id: existing?.id ?? newUuid(),
        habitId: habit.id,
        date,
        status,
        value: existing?.value ?? (status === 'completed' ? habit.targetValue : undefined),
        note: existing?.note,
        updatedAt: new Date().toISOString(),
      })

      if (status === 'completed' && settings.soundEffects) {
        const updatedStats = computeHabitStats(
          habit,
          [
            ...logs.filter((l) => !(l.habitId === habit.id && l.date === date)),
            { id: 'tmp', habitId: habit.id, date, status: 'completed', updatedAt: '' },
          ],
          todayISO,
        )
        if ([7, 14, 21, 30, 60, 100, 365].includes(updatedStats.currentStreak)) {
          triggerCelebration('big')
          toast(`🎉 ${updatedStats.currentStreak}-day streak on "${habit.name}"!`)
        } else {
          triggerCelebration('subtle')
        }
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to update habit log', 'error')
    }
  }

  function openNewHabit() {
    setEditingHabit(null)
    setForm({
      name: '',
      description: '',
      icon: 'Flame',
      color: '#10B981',
      frequency: 'daily',
      targetDaysPerWeek: 7,
      customDays: [0, 1, 2, 3, 4, 5, 6],
      targetValue: '',
      targetUnit: '',
      category: 'Personal',
    })
    setHabitModalOpen(true)
  }

  function openEditHabit(h: Habit) {
    setEditingHabit(h)
    setForm({
      name: h.name,
      description: h.description,
      icon: h.icon,
      color: h.color,
      frequency: h.frequency,
      targetDaysPerWeek: h.targetDaysPerWeek,
      customDays: h.customDays,
      targetValue: h.targetValue !== undefined ? String(h.targetValue) : '',
      targetUnit: h.targetUnit ?? '',
      category: h.category ?? 'Personal',
    })
    setHabitModalOpen(true)
  }

  async function saveHabit() {
    if (!form.name.trim()) return
    const targetVal = form.targetValue.trim() ? Number(form.targetValue) : undefined
    try {
      await data.saveHabit({
        id: editingHabit?.id ?? newUuid(),
        name: form.name.trim(),
        description: form.description.trim(),
        icon: form.icon,
        color: form.color,
        frequency: form.frequency,
        targetDaysPerWeek:
          form.frequency === 'daily'
            ? 7
            : form.frequency === 'custom'
              ? Math.max(1, form.customDays.length)
              : Number(form.targetDaysPerWeek) || 5,
        customDays: form.frequency === 'daily' ? [0, 1, 2, 3, 4, 5, 6] : form.customDays,
        targetValue: targetVal && !Number.isNaN(targetVal) ? targetVal : undefined,
        targetUnit: form.targetUnit.trim() || undefined,
        category: form.category,
        archived: editingHabit?.archived ?? false,
        sortOrder: editingHabit?.sortOrder ?? habits.length,
        createdAt: editingHabit?.createdAt ?? new Date().toISOString(),
      })
      setHabitModalOpen(false)
      toast(editingHabit ? 'Habit updated' : 'Habit created')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save habit', 'error')
    }
  }

  async function deleteHabit(h: Habit) {
    const ok = await confirm({
      title: 'Delete habit?',
      description: `Deleting "${h.name}" will permanently remove all of its recorded history and streaks.`,
      confirmLabel: 'Delete Habit',
      destructive: true,
    })
    if (!ok) return
    try {
      await data.deleteHabit(h.id)
      setSelectedHabitId(null)
      toast('Habit deleted', 'info')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete habit', 'error')
    }
  }

  const heatColor = (ratio: number) => {
    if (ratio < 0) return 'transparent'
    if (ratio === 0) return 'var(--bg-surface-muted)'
    if (ratio < 0.25) return 'rgba(16, 185, 129, 0.25)'
    if (ratio < 0.5) return 'rgba(16, 185, 129, 0.48)'
    if (ratio < 0.8) return 'rgba(16, 185, 129, 0.72)'
    return '#10B981'
  }

  return (
    <PageTransition>
      {/* Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-text-primary">
            Habit Tracker
          </h1>
          <p className="text-xs sm:text-sm text-text-secondary">
            Build unbreakable daily consistency across 2027. Every metric is calculated live from your logs.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              exportHabitsCSV(habits, logs)
              toast('Exported habits log as CSV')
            }}
            className="btn-secondary text-xs"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button onClick={openNewHabit} className="btn-primary">
            <Plus className="w-4 h-4" /> New Habit
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase text-text-muted">Today Score</p>
            <p className="text-2xl font-extrabold font-mono text-text-primary mt-1 tabular-nums">
              {summary.doneToday}/{summary.scheduledCount}
            </p>
            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
              {summary.todayPct}% complete
            </p>
          </div>
          <CircularProgress value={summary.todayPct} size={62} strokeWidth={6} color="#10B981">
            <span className="text-[11px] font-bold font-mono">{summary.todayPct}%</span>
          </CircularProgress>
        </div>

        <div className="card p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase text-text-muted">Consistency</p>
            <p className="text-2xl font-extrabold font-mono text-text-primary mt-1 tabular-nums">
              {summary.overallConsistency}%
            </p>
            <p className="text-xs text-text-secondary mt-0.5">
              {summary.totalCompleted} check-ins
            </p>
          </div>
          <CircularProgress
            value={summary.overallConsistency}
            size={62}
            strokeWidth={6}
            color="var(--accent)"
          >
            <Sparkles className="w-4 h-4 text-accent" />
          </CircularProgress>
        </div>

        <div className="card p-5">
          <p className="text-[11px] font-bold uppercase text-text-muted">Best Active Streak</p>
          <p className="text-2xl font-extrabold font-mono text-text-primary mt-1 flex items-center gap-1.5 tabular-nums">
            <Flame className="w-6 h-6 text-amber-500" />
            {summary.bestCurrentStreak}d
          </p>
          <p className="text-xs text-text-secondary mt-1">Keep the chain alive!</p>
        </div>

        <div className="card p-5">
          <p className="text-[11px] font-bold uppercase text-text-muted">Longest Streak</p>
          <p className="text-2xl font-extrabold font-mono text-text-primary mt-1 flex items-center gap-1.5 tabular-nums">
            <Award className="w-6 h-6 text-emerald-500" />
            {summary.longestStreak}d
          </p>
          <p className="text-xs text-text-secondary mt-1">{summary.totalMissed} total missed logs</p>
        </div>
      </section>

      {/* GitHub-Style Full-Year Contribution Heatmap */}
      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-text-primary">
              {heatmapYear} Consistency Heatmap
            </h2>
            <p className="text-xs text-text-secondary">
              Darker green represents a higher percentage of habits completed that day
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="inline-flex p-0.5 rounded-lg bg-surface-muted border border-border-subtle">
              {[2026, 2027].map((yr) => (
                <button
                  key={yr}
                  onClick={() => setHeatmapYear(yr)}
                  className={cn(
                    'px-2.5 py-1 rounded-md text-xs font-mono font-semibold',
                    heatmapYear === yr ? 'bg-surface text-accent shadow-xs' : 'text-text-secondary',
                  )}
                >
                  {yr}
                </button>
              ))}
            </div>
            <div className="hidden sm:flex items-center gap-1 text-[10.5px] text-text-muted">
              <span>Less</span>
              {[0, 0.2, 0.45, 0.7, 1].map((r, i) => (
                <span
                  key={i}
                  className="w-3 h-3 rounded-[3px] border border-border-subtle"
                  style={{ backgroundColor: heatColor(r) }}
                />
              ))}
              <span>More</span>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="inline-flex gap-1 min-w-max">
            {heatmapData.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-1">
                {week.map((cell, cIdx) => (
                  <button
                    key={cIdx}
                    disabled={!cell.date}
                    onClick={() => cell.date && setSelectedDate(cell.date)}
                    title={
                      cell.date
                        ? `${formatDateDisplay(cell.date, settings.dateFormat)}: ${cell.count}/${cell.total} habits completed`
                        : undefined
                    }
                    className={cn(
                      'w-3 h-3 rounded-[3px] transition-transform hover:scale-125',
                      cell.date === selectedDate && 'ring-2 ring-accent ring-offset-1 ring-offset-surface',
                      !cell.date && 'pointer-events-none',
                    )}
                    style={{ backgroundColor: heatColor(cell.ratio) }}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Daily Checklist */}
      <section className="card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-text-primary">Daily Habit Checklist</h2>
            <p className="text-xs text-text-secondary">
              Mark habits as Completed, Skipped, or Missed — click a habit title for complete history
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setSelectedDate(format(subDays(parseISO(selectedDate), 1), 'yyyy-MM-dd'))}
              className="p-1.5 rounded-lg border border-border-subtle hover:bg-surface-muted"
              aria-label="Previous day"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="field-input w-auto py-1 text-xs font-mono"
            />
            <button
              onClick={() => setSelectedDate(format(addDays(parseISO(selectedDate), 1), 'yyyy-MM-dd'))}
              className="p-1.5 rounded-lg border border-border-subtle hover:bg-surface-muted"
              aria-label="Next day"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            {selectedDate !== todayISO && (
              <button
                onClick={() => setSelectedDate(todayISO)}
                className="btn-secondary py-1 text-xs"
              >
                Today
              </button>
            )}
          </div>
        </div>

        {activeHabits.length === 0 ? (
          <EmptyState
            icon={<Flame className="w-6 h-6" />}
            title="No habits yet"
            description="Create daily or custom habits to start building unstoppable streaks in 2027."
            action={
              <button onClick={openNewHabit} className="btn-primary">
                <Plus className="w-4 h-4" /> Create First Habit
              </button>
            }
          />
        ) : (
          <div className="space-y-2.5">
            {activeHabits.map((h) => {
              const log = logIndex.get(`${h.id}__${selectedDate}`)
              const stats = habitStatsMap.get(h.id)!
              const isDone = log?.status === 'completed'
              const isSkipped = log?.status === 'skipped'
              const isMissed = log?.status === 'missed'

              return (
                <div
                  key={h.id}
                  className={cn(
                    'p-3.5 sm:p-4 rounded-xl border transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-3',
                    isDone
                      ? 'bg-emerald-500/8 border-emerald-500/30'
                      : isMissed
                        ? 'bg-rose-500/6 border-rose-500/25'
                        : isSkipped
                          ? 'bg-amber-500/6 border-amber-500/25'
                          : 'bg-surface border-border-subtle hover:border-border-strong',
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <motion.button
                      whileTap={{ scale: 0.88 }}
                      onClick={() =>
                        void setStatus(h, selectedDate, isDone ? 'clear' : 'completed')
                      }
                      className={cn(
                        'w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all border',
                        isDone
                          ? 'bg-emerald-500 border-emerald-500 text-white shadow-sm'
                          : 'bg-surface-muted border-border-subtle hover:border-emerald-500',
                      )}
                      aria-label={`Toggle ${h.name}`}
                    >
                      {isDone ? (
                        <Check className="w-5 h-5 stroke-[2.5]" />
                      ) : (
                        <IconByName name={h.icon} className="w-4 h-4" style={{ color: h.color }} />
                      )}
                    </motion.button>
                    <div
                      onClick={() => setSelectedHabitId(h.id)}
                      className="min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm text-text-primary hover:text-accent transition-colors">
                          {h.name}
                        </span>
                        {h.targetValue && h.targetUnit && (
                          <span className="text-[10.5px] font-mono px-1.5 py-0.5 rounded bg-surface-muted text-text-secondary">
                            {h.targetValue} {h.targetUnit}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-text-muted truncate">{h.description}</p>
                    </div>
                  </div>

                  {/* Last 7 days mini dots */}
                  <div className="flex items-center gap-4 flex-wrap justify-between lg:justify-end">
                    <div className="flex items-center gap-1" title="Past 7 days">
                      {stats.last7Days.map((d) => (
                        <button
                          key={d.date}
                          onClick={() => setSelectedDate(d.date)}
                          title={`${d.date}: ${d.status}`}
                          className={cn(
                            'w-5 h-5 rounded-md text-[9px] font-bold flex items-center justify-center border transition-transform hover:scale-110',
                            d.status === 'completed'
                              ? 'bg-emerald-500 border-emerald-500 text-white'
                              : d.status === 'skipped'
                                ? 'bg-amber-500/20 border-amber-500/40 text-amber-600'
                                : d.status === 'missed'
                                  ? 'bg-rose-500/20 border-rose-500/40 text-rose-600'
                                  : 'bg-surface-muted border-border-subtle text-text-muted',
                          )}
                        >
                          {DAY_LETTERS[parseISO(d.date).getDay()]}
                        </button>
                      ))}
                    </div>

                    <div className="w-24 hidden sm:block">
                      <div className="flex justify-between text-[10.5px] font-mono mb-0.5">
                        <span className="text-amber-600 dark:text-amber-400 font-bold">
                          🔥 {stats.currentStreak}d
                        </span>
                        <span className="text-text-muted">{stats.consistencyPercent}%</span>
                      </div>
                      <ProgressBar value={stats.consistencyPercent} color={h.color} height={5} />
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() =>
                          void setStatus(h, selectedDate, isSkipped ? 'clear' : 'skipped')
                        }
                        title="Mark skipped"
                        className={cn(
                          'p-1.5 rounded-lg border text-xs transition-colors',
                          isSkipped
                            ? 'bg-amber-500 text-white border-amber-500'
                            : 'border-border-subtle text-text-muted hover:text-amber-600 hover:bg-amber-500/10',
                        )}
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() =>
                          void setStatus(h, selectedDate, isMissed ? 'clear' : 'missed')
                        }
                        title="Mark missed"
                        className={cn(
                          'p-1.5 rounded-lg border text-xs transition-colors',
                          isMissed
                            ? 'bg-rose-500 text-white border-rose-500'
                            : 'border-border-subtle text-text-muted hover:text-rose-600 hover:bg-rose-500/10',
                        )}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() =>
                          setNoteModal({
                            habitId: h.id,
                            date: selectedDate,
                            text: log?.note ?? '',
                            value: log?.value !== undefined ? String(log.value) : '',
                          })
                        }
                        title="Add entry note"
                        className={cn(
                          'p-1.5 rounded-lg border transition-colors',
                          log?.note
                            ? 'border-accent/40 text-accent bg-accent-soft'
                            : 'border-border-subtle text-text-muted hover:text-text-primary hover:bg-surface-muted',
                        )}
                      >
                        <MessageSquarePlus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Performance Charts */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="card p-5 sm:p-6">
          <h3 className="text-base font-bold text-text-primary mb-1">Habit-Wise Consistency</h3>
          <p className="text-xs text-text-secondary mb-4">Ranked by recorded completion rate</p>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={habitPerfData}
                layout="vertical"
                margin={{ top: 0, right: 16, left: 10, bottom: 0 }}
              >
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={132}
                  tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip formatter={(val) => [`${val}%`, 'Consistency']} />
                <Bar dataKey="pct" radius={[0, 6, 6, 0]} barSize={16}>
                  {habitPerfData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5 sm:p-6">
          <h3 className="text-base font-bold text-text-primary mb-1">
            {heatmapYear} Monthly Comparison
          </h3>
          <p className="text-xs text-text-secondary mb-4">
            Average consistency percentage logged each month
          </p>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChartData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <XAxis
                  dataKey="month"
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(val, name) =>
                    name === 'pct' ? [`${val}%`, 'Monthly Rate'] : [String(val), 'Check-ins']
                  }
                />
                <Bar dataKey="pct" fill="#10B981" radius={[6, 6, 0, 0]} barSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Habit Detail SlideOver Drawer */}
      <SlideOver
        open={selectedHabit !== null}
        onClose={() => setSelectedHabitId(null)}
        title={selectedHabit?.name ?? ''}
        subtitle={selectedHabit?.description}
      >
        {selectedHabit && selectedHabitStats && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-11 h-11 rounded-2xl flex items-center justify-center text-white"
                  style={{ backgroundColor: selectedHabit.color }}
                >
                  <IconByName name={selectedHabit.icon} className="w-5 h-5" />
                </div>
                <div className="text-xs">
                  <div className="font-semibold text-text-primary capitalize">
                    {selectedHabit.frequency} · {selectedHabit.category}
                  </div>
                  {selectedHabit.targetValue && (
                    <div className="text-text-muted">
                      Target: {selectedHabit.targetValue} {selectedHabit.targetUnit}
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => openEditHabit(selectedHabit)}
                  className="btn-secondary text-xs py-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  onClick={() => void deleteHabit(selectedHabit)}
                  className="p-2 rounded-lg text-rose-500 hover:bg-rose-500/10"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Current Streak', value: `${selectedHabitStats.currentStreak} days` },
                { label: 'Longest Streak', value: `${selectedHabitStats.longestStreak} days` },
                { label: 'Overall Rate', value: `${selectedHabitStats.consistencyPercent}%` },
                { label: 'This Month', value: `${selectedHabitStats.monthlyPercent}%` },
                { label: 'Completed', value: String(selectedHabitStats.completedCount) },
                { label: 'Missed Days', value: String(selectedHabitStats.missedCount) },
              ].map((s) => (
                <div key={s.label} className="p-3.5 rounded-xl bg-surface-muted/60 border border-border-subtle">
                  <div className="text-[11px] font-medium text-text-muted">{s.label}</div>
                  <div className="text-lg font-extrabold font-mono text-text-primary mt-0.5">
                    {s.value}
                  </div>
                </div>
              ))}
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase text-text-muted mb-2.5">Recent History</h4>
              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {logs
                  .filter((l) => l.habitId === selectedHabit.id)
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .slice(0, 20)
                  .map((l) => (
                    <div
                      key={l.id}
                      className="flex items-start justify-between gap-3 p-2.5 rounded-xl border border-border-subtle text-xs"
                    >
                      <div>
                        <div className="font-mono font-semibold text-text-primary">
                          {formatDateDisplay(l.date, settings.dateFormat)}
                        </div>
                        {l.note && <p className="text-text-secondary mt-0.5">{l.note}</p>}
                      </div>
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-full font-semibold capitalize text-[10.5px]',
                          l.status === 'completed'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : l.status === 'skipped'
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
                        )}
                      >
                        {l.status}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </SlideOver>

      {/* Habit Create/Edit Modal */}
      <Modal
        open={habitModalOpen}
        onClose={() => setHabitModalOpen(false)}
        title={editingHabit ? 'Edit Habit' : 'Create Habit'}
        subtitle="Configure frequency, measurable target, icon, and color."
        footer={
          <>
            <button onClick={() => setHabitModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button onClick={() => void saveHabit()} className="btn-primary">
              {editingHabit ? 'Update Habit' : 'Create Habit'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="field-label">Habit Name</label>
            <input
              autoFocus
              className="field-input"
              placeholder="e.g., Study DSA"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          </div>
          <div>
            <label className="field-label">Description</label>
            <textarea
              className="field-input min-h-[68px]"
              placeholder="Make it concrete and achievable..."
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Frequency</label>
              <select
                className="field-input"
                value={form.frequency}
                onChange={(e) =>
                  setForm((f) => ({ ...f, frequency: e.target.value as HabitFrequency }))
                }
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly Target</option>
                <option value="custom">Custom Days</option>
              </select>
            </div>
            <div>
              <label className="field-label">Category</label>
              <select
                className="field-input"
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              >
                {['Personal', 'Health', 'Learning', 'Work', 'Finance', 'Lifestyle'].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          {form.frequency === 'weekly' && (
            <div>
              <label className="field-label">Target days per week</label>
              <input
                type="number"
                min={1}
                max={7}
                className="field-input"
                value={form.targetDaysPerWeek}
                onChange={(e) =>
                  setForm((f) => ({ ...f, targetDaysPerWeek: Number(e.target.value) }))
                }
              />
            </div>
          )}

          {form.frequency === 'custom' && (
            <div>
              <label className="field-label">Select active days</label>
              <div className="flex gap-2">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, idx) => {
                  const selected = form.customDays.includes(idx)
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          customDays: selected
                            ? f.customDays.filter((x) => x !== idx)
                            : [...f.customDays, idx].sort(),
                        }))
                      }
                      className={cn(
                        'px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors',
                        selected
                          ? 'bg-accent text-white border-accent'
                          : 'bg-surface border-border-subtle text-text-secondary',
                      )}
                    >
                      {d}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Target Value (optional)</label>
              <input
                type="number"
                className="field-input"
                placeholder="e.g., 7000"
                value={form.targetValue}
                onChange={(e) => setForm((f) => ({ ...f, targetValue: e.target.value }))}
              />
            </div>
            <div>
              <label className="field-label">Unit (optional)</label>
              <input
                className="field-input"
                placeholder="e.g., steps, min, pages"
                value={form.targetUnit}
                onChange={(e) => setForm((f) => ({ ...f, targetUnit: e.target.value }))}
              />
            </div>
          </div>

          <div>
            <label className="field-label">Icon</label>
            <div className="grid grid-cols-10 gap-1.5">
              {HABIT_ICON_NAMES.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, icon: ic }))}
                  className={cn(
                    'h-9 rounded-lg flex items-center justify-center border transition-all',
                    form.icon === ic
                      ? 'bg-accent-soft border-accent text-accent scale-105'
                      : 'border-border-subtle text-text-secondary hover:bg-surface-muted',
                  )}
                >
                  <IconByName name={ic} className="w-4 h-4" />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="field-label">Color</label>
            <div className="flex flex-wrap gap-2">
              {HABIT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, color: c }))}
                  className={cn(
                    'w-7 h-7 rounded-full border-2 transition-transform',
                    form.color === c ? 'scale-110 border-text-primary' : 'border-transparent',
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        </div>
      </Modal>

      {/* Habit Log Note Modal */}
      <Modal
        open={noteModal !== null}
        onClose={() => setNoteModal(null)}
        title="Habit Entry Note"
        subtitle={noteModal ? formatDateDisplay(noteModal.date, settings.dateFormat) : ''}
        maxWidth="max-w-md"
        footer={
          <>
            <button onClick={() => setNoteModal(null)} className="btn-secondary">
              Cancel
            </button>
            <button
              onClick={async () => {
                if (!noteModal) return
                try {
                  const existing = logIndex.get(`${noteModal.habitId}__${noteModal.date}`)
                  await data.setHabitLog({
                    id: existing?.id ?? newUuid(),
                    habitId: noteModal.habitId,
                    date: noteModal.date,
                    status: existing?.status ?? 'completed',
                    value: noteModal.value ? Number(noteModal.value) : existing?.value,
                    note: noteModal.text.trim(),
                    updatedAt: new Date().toISOString(),
                  })
                  setNoteModal(null)
                  toast('Entry note saved')
                } catch (err) {
                  toast(err instanceof Error ? err.message : 'Failed to save note', 'error')
                }
              }}
              className="btn-primary"
            >
              Save Note
            </button>
          </>
        }
      >
        {noteModal && (
          <div className="space-y-3">
            <div>
              <label className="field-label">Measured Value (optional)</label>
              <input
                type="number"
                className="field-input"
                value={noteModal.value}
                onChange={(e) => setNoteModal({ ...noteModal, value: e.target.value })}
                placeholder="e.g., 8200"
              />
            </div>
            <div>
              <label className="field-label">Reflection / Note</label>
              <textarea
                autoFocus
                className="field-input min-h-[100px]"
                value={noteModal.text}
                onChange={(e) => setNoteModal({ ...noteModal, text: e.target.value })}
                placeholder="How did it go today?"
              />
            </div>
          </div>
        )}
      </Modal>
    </PageTransition>
  )
}
