import { addDays, format, parseISO, subDays } from 'date-fns'
import type { CurrencyCode, Habit, HabitLog, Task, Goal } from '../types/models'

export const DAILY_QUOTES: Array<{ text: string; author: string }> = [
  { text: 'Small daily improvements over time lead to remarkable results.', author: 'Robin Sharma' },
  { text: 'You do not rise to the level of your goals. You fall to the level of your systems.', author: 'James Clear' },
  { text: 'Discipline is choosing between what you want now and what you want most.', author: 'Abraham Lincoln' },
  { text: 'Focus on being productive instead of busy.', author: 'Tim Ferriss' },
  { text: 'Consistency compounds faster than intensity ever will.', author: 'My 2027' },
  { text: 'The secret of getting ahead is getting started.', author: 'Mark Twain' },
  { text: 'Action is the foundational key to all success.', author: 'Pablo Picasso' },
  { text: 'Protect your mornings and the rest of the day takes care of itself.', author: 'My 2027' },
  { text: 'What gets measured gets managed — and what gets scheduled gets done.', author: 'Peter Drucker' },
  { text: 'A year from now you will wish you had started today.', author: 'Karen Lamb' },
  { text: 'Clarity precedes mastery. Plan deliberately, execute calmly.', author: 'Robin Sharma' },
  { text: 'Greatness is a lot of small things done well every single day.', author: 'Ray Lewis' },
  { text: 'Energy follows attention. Invest both where they matter most.', author: 'My 2027' },
  { text: 'Amateurs sit and wait for inspiration; the rest of us just get up and go to work.', author: 'Stephen King' },
]

export function getDailyQuote(isoDate: string): { text: string; author: string } {
  const num = isoDate
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
  return DAILY_QUOTES[num % DAILY_QUOTES.length]
}

export function formatCurrency(amount: number, currency: CurrencyCode = 'INR'): string {
  const localeMap: Record<CurrencyCode, string> = {
    INR: 'en-IN',
    USD: 'en-US',
    EUR: 'de-DE',
    GBP: 'en-GB',
  }
  try {
    return new Intl.NumberFormat(localeMap[currency], {
      style: 'currency',
      currency,
      maximumFractionDigits: Math.abs(amount % 1) > 0.001 ? 2 : 0,
    }).format(amount)
  } catch {
    const symbol = currency === 'INR' ? '₹' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$'
    return `${symbol}${amount.toLocaleString()}`
  }
}

export function isHabitScheduledOnDate(habit: Habit, dateISO: string): boolean {
  if (habit.archived) return false
  if (habit.frequency === 'daily') return true
  const dayOfWeek = parseISO(dateISO).getDay()
  if (habit.frequency === 'custom' && habit.customDays.length > 0) {
    return habit.customDays.includes(dayOfWeek)
  }
  // weekly target defaults to active every day until target reached, treat as eligible
  return true
}

export interface HabitStats {
  habitId: string
  currentStreak: number
  longestStreak: number
  completedCount: number
  skippedCount: number
  missedCount: number
  scheduledDays: number
  consistencyPercent: number
  monthlyPercent: number
  weeklyCompleted: number
  weeklyTarget: number
  last7Days: Array<{ date: string; status: 'completed' | 'skipped' | 'missed' | 'none'; scheduled: boolean }>
}

export function computeHabitStats(
  habit: Habit,
  allLogs: HabitLog[],
  todayISO: string,
  referenceMonth?: string, // YYYY-MM
): HabitStats {
  const logs = allLogs.filter((l) => l.habitId === habit.id)
  const logMap = new Map<string, HabitLog>()
  for (const log of logs) {
    logMap.set(log.date, log)
  }

  const completedLogs = logs.filter((l) => l.status === 'completed')
  const skippedLogs = logs.filter((l) => l.status === 'skipped')
  const explicitMissedLogs = logs.filter((l) => l.status === 'missed')

  // Compute current streak walking backwards from today
  let currentStreak = 0
  let cursor = parseISO(todayISO)
  const todayLog = logMap.get(todayISO)
  if (!todayLog || todayLog.status !== 'completed') {
    // Allow streak to stay alive if today isn't logged yet and yesterday was completed
    cursor = subDays(cursor, 1)
  }

  for (let i = 0; i < 400; i++) {
    const iso = format(cursor, 'yyyy-MM-dd')
    const log = logMap.get(iso)
    const scheduled = isHabitScheduledOnDate(habit, iso)
    if (!scheduled && !log) {
      cursor = subDays(cursor, 1)
      continue
    }
    if (log?.status === 'completed') {
      currentStreak += 1
      cursor = subDays(cursor, 1)
    } else if (log?.status === 'skipped') {
      // Skipped days preserve streak without incrementing
      cursor = subDays(cursor, 1)
    } else {
      break
    }
  }

  // Compute longest streak from sorted completed/skipped logs
  const sortedDates = [...completedLogs].map((l) => l.date).sort()
  let longestStreak = 0
  let run = 0
  let prevDate: Date | null = null
  for (const dStr of sortedDates) {
    const d = parseISO(dStr)
    if (!prevDate) {
      run = 1
    } else {
      let gapOk = true
      let step = addDays(prevDate, 1)
      while (format(step, 'yyyy-MM-dd') < dStr) {
        const sIso = format(step, 'yyyy-MM-dd')
        const sLog = logMap.get(sIso)
        if (sLog?.status === 'skipped' || !isHabitScheduledOnDate(habit, sIso)) {
          step = addDays(step, 1)
        } else {
          gapOk = false
          break
        }
      }
      run = gapOk ? run + 1 : 1
    }
    if (run > longestStreak) longestStreak = run
    prevDate = d
  }

  // Last 7 days
  const todayDate = parseISO(todayISO)
  const last7Days: HabitStats['last7Days'] = []
  let weeklyCompleted = 0
  for (let i = 6; i >= 0; i--) {
    const iso = format(subDays(todayDate, i), 'yyyy-MM-dd')
    const log = logMap.get(iso)
    if (log?.status === 'completed') weeklyCompleted += 1
    last7Days.push({
      date: iso,
      status: log?.status ?? 'none',
      scheduled: isHabitScheduledOnDate(habit, iso),
    })
  }

  // Monthly % based on elapsed days in reference month (or current month)
  const monthKey = referenceMonth ?? todayISO.slice(0, 7)
  const monthLogs = logs.filter((l) => l.date.startsWith(monthKey))
  const monthCompleted = monthLogs.filter((l) => l.status === 'completed').length
  const monthSkipped = monthLogs.filter((l) => l.status === 'skipped').length
  const monthDenominator = Math.max(1, monthCompleted + monthLogs.filter((l) => l.status === 'missed').length || (monthLogs.length - monthSkipped))
  const monthlyPercent = monthLogs.length === 0
    ? 0
    : Math.min(100, Math.round((monthCompleted / Math.max(1, monthDenominator)) * 100))

  // Overall consistency across recorded logs + past unlogged scheduled days since earliest log
  let recordedTotal = completedLogs.length + explicitMissedLogs.length
  if (sortedDates.length > 0 && recordedTotal === 0) {
    recordedTotal = completedLogs.length
  }
  const allLoggedWindow = Math.max(recordedTotal, logs.length - skippedLogs.length)
  const consistencyPercent = allLoggedWindow === 0
    ? 0
    : Math.min(100, Math.round((completedLogs.length / allLoggedWindow) * 100))

  // Count missed days within past 30 days for unlogged or explicitly missed scheduled days
  let missedDays = explicitMissedLogs.length
  if (missedDays === 0 && logs.length > 0) {
    const earliest = logs.map((l) => l.date).sort()[0]
    let walk = parseISO(earliest)
    const end = subDays(todayDate, 1)
    let safety = 0
    while (format(walk, 'yyyy-MM-dd') <= format(end, 'yyyy-MM-dd') && safety < 400) {
      const iso = format(walk, 'yyyy-MM-dd')
      if (isHabitScheduledOnDate(habit, iso) && !logMap.has(iso)) {
        missedDays += 1
      }
      walk = addDays(walk, 1)
      safety += 1
    }
  }

  return {
    habitId: habit.id,
    currentStreak,
    longestStreak,
    completedCount: completedLogs.length,
    skippedCount: skippedLogs.length,
    missedCount: missedDays,
    scheduledDays: allLoggedWindow,
    consistencyPercent,
    monthlyPercent,
    weeklyCompleted,
    weeklyTarget: habit.frequency === 'daily' ? 7 : habit.targetDaysPerWeek || habit.customDays.length || 7,
    last7Days,
  }
}

export function computeOverallProductivityScore(params: {
  tasks: Task[]
  habits: Habit[]
  habitLogs: HabitLog[]
  goals: Goal[]
  startDateISO: string
  endDateISO: string
}): number {
  const { tasks, habits, habitLogs, goals, startDateISO, endDateISO } = params

  // Task completion rate in range (fallback to overall if no tasks dated in range)
  const rangeTasks = tasks.filter(
    (t) =>
      (t.dueDate && t.dueDate >= startDateISO && t.dueDate <= endDateISO) ||
      (t.completedAt && t.completedAt.slice(0, 10) >= startDateISO && t.completedAt.slice(0, 10) <= endDateISO),
  )
  const taskPool = rangeTasks.length > 0 ? rangeTasks : tasks
  const taskScore = taskPool.length === 0
    ? 0
    : (taskPool.filter((t) => t.status === 'completed').length / taskPool.length) * 100

  // Habit completion rate in range
  const activeHabits = habits.filter((h) => !h.archived)
  const rangeLogs = habitLogs.filter(
    (l) => l.date >= startDateISO && l.date <= endDateISO && activeHabits.some((h) => h.id === l.habitId),
  )
  const denom = rangeLogs.filter((l) => l.status !== 'skipped').length
  const habitScore = denom === 0
    ? 0
    : (rangeLogs.filter((l) => l.status === 'completed').length / denom) * 100

  // Goals average progress
  const goalScore = goals.length === 0
    ? 0
    : goals.reduce((acc, g) => acc + g.progress, 0) / goals.length

  const hasData = taskPool.length > 0 || rangeLogs.length > 0 || goals.length > 0
  if (!hasData) return 0

  return Math.round(habitScore * 0.45 + taskScore * 0.35 + goalScore * 0.2)
}

export function triggerCelebration(intensity: 'subtle' | 'big' = 'subtle') {
  import('canvas-confetti').then((mod) => {
    const confetti = mod.default
    if (intensity === 'big') {
      confetti({
        particleCount: 90,
        spread: 75,
        origin: { y: 0.65 },
        colors: ['#2563EB', '#10B981', '#F59E0B', '#0EA5E9', '#EC4899'],
      })
    } else {
      confetti({
        particleCount: 38,
        spread: 52,
        startVelocity: 26,
        origin: { y: 0.72 },
        colors: ['#10B981', '#2563EB', '#34D399'],
      })
    }
  }).catch(() => {
    // non-fatal
  })
}
