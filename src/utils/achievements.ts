import type {
  CountdownItem,
  Goal,
  Habit,
  HabitLog,
  Note,
  Task,
  UserAchievement,
  VisionItem,
  WeeklyReflection,
} from '../types/models'
import { computeHabitStats, isHabitScheduledOnDate } from './stats'

export type BadgeCategory = 'Streaks' | 'Habits' | 'Tasks' | 'Goals' | 'Mindset' | 'Planning'

export interface BadgeDefinition {
  key: string
  title: string
  description: string
  category: BadgeCategory
  icon: string
  tier: 'bronze' | 'silver' | 'gold' | 'emerald'
  target: number
  unit: string
  getCurrent: (ctx: AchievementMetrics) => number
}

export interface AchievementMetrics {
  longestStreak: number
  bestCurrentStreak: number
  totalHabitCheckIns: number
  todayPerfect: boolean
  completedTasks: number
  totalGoals: number
  completedGoals: number
  journalEntries: number
  weeklyReflectionsCompleted: number
  visionItemsCount: number
  countdownsCount: number
}

export interface ComputedBadge {
  definition: BadgeDefinition
  current: number
  progressPct: number
  unlocked: boolean
  unlockedAt?: string
}

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  {
    key: 'first_checkin',
    title: 'First Step',
    description: 'Complete your very first habit check-in.',
    category: 'Habits',
    icon: 'Sparkles',
    tier: 'bronze',
    target: 1,
    unit: 'check-in',
    getCurrent: (m) => m.totalHabitCheckIns,
  },
  {
    key: 'streak_7',
    title: '7-Day Streak',
    description: 'Stay consistent on any habit for 7 days in a row.',
    category: 'Streaks',
    icon: 'Flame',
    tier: 'bronze',
    target: 7,
    unit: 'days',
    getCurrent: (m) => m.longestStreak,
  },
  {
    key: 'streak_14',
    title: 'Fortnight Flow',
    description: 'Maintain an unbroken 14-day habit streak.',
    category: 'Streaks',
    icon: 'Zap',
    tier: 'silver',
    target: 14,
    unit: 'days',
    getCurrent: (m) => m.longestStreak,
  },
  {
    key: 'streak_30',
    title: '30-Day Habit Master',
    description: 'Lock in a full 30-day streak on a habit.',
    category: 'Streaks',
    icon: 'Award',
    tier: 'gold',
    target: 30,
    unit: 'days',
    getCurrent: (m) => m.longestStreak,
  },
  {
    key: 'streak_100',
    title: '100-Day Legend',
    description: 'Unstoppable discipline — reach a 100-day streak.',
    category: 'Streaks',
    icon: 'ShieldCheck',
    tier: 'emerald',
    target: 100,
    unit: 'days',
    getCurrent: (m) => m.longestStreak,
  },
  {
    key: 'checkins_25',
    title: 'Momentum Builder',
    description: 'Log 25 completed habit sessions.',
    category: 'Habits',
    icon: 'Activity',
    tier: 'bronze',
    target: 25,
    unit: 'check-ins',
    getCurrent: (m) => m.totalHabitCheckIns,
  },
  {
    key: 'checkins_100',
    title: 'Century Club',
    description: 'Reach 100 completed habit check-ins.',
    category: 'Habits',
    icon: 'Dumbbell',
    tier: 'silver',
    target: 100,
    unit: 'check-ins',
    getCurrent: (m) => m.totalHabitCheckIns,
  },
  {
    key: 'checkins_250',
    title: 'Iron Consistency',
    description: 'Complete 250 habit check-ins across 2027.',
    category: 'Habits',
    icon: 'HeartPulse',
    tier: 'gold',
    target: 250,
    unit: 'check-ins',
    getCurrent: (m) => m.totalHabitCheckIns,
  },
  {
    key: 'perfect_day',
    title: 'Perfect Day',
    description: 'Complete 100% of your scheduled habits in a single day.',
    category: 'Habits',
    icon: 'Sun',
    tier: 'emerald',
    target: 1,
    unit: 'day',
    getCurrent: (m) => (m.todayPerfect ? 1 : 0),
  },
  {
    key: 'first_task',
    title: 'Action Taker',
    description: 'Complete your first task.',
    category: 'Tasks',
    icon: 'Target',
    tier: 'bronze',
    target: 1,
    unit: 'task',
    getCurrent: (m) => m.completedTasks,
  },
  {
    key: 'tasks_25',
    title: 'Execution Engine',
    description: 'Finish 25 tasks on your board.',
    category: 'Tasks',
    icon: 'Briefcase',
    tier: 'silver',
    target: 25,
    unit: 'tasks',
    getCurrent: (m) => m.completedTasks,
  },
  {
    key: 'tasks_100',
    title: 'Centurion Finisher',
    description: 'Conquer 100 completed tasks.',
    category: 'Tasks',
    icon: 'Award',
    tier: 'gold',
    target: 100,
    unit: 'tasks',
    getCurrent: (m) => m.completedTasks,
  },
  {
    key: 'goal_setter',
    title: 'North Star',
    description: 'Define your first meaningful goal.',
    category: 'Goals',
    icon: 'Target',
    tier: 'bronze',
    target: 1,
    unit: 'goal',
    getCurrent: (m) => m.totalGoals,
  },
  {
    key: 'goal_first_done',
    title: 'Milestone Unlocked',
    description: 'Achieve 100% completion on your first goal.',
    category: 'Goals',
    icon: 'Star',
    tier: 'gold',
    target: 1,
    unit: 'goal',
    getCurrent: (m) => m.completedGoals,
  },
  {
    key: 'journal_first',
    title: 'Reflective Mind',
    description: 'Write your first daily journal reflection.',
    category: 'Mindset',
    icon: 'BookOpen',
    tier: 'bronze',
    target: 1,
    unit: 'entry',
    getCurrent: (m) => m.journalEntries,
  },
  {
    key: 'weekly_reflection_first',
    title: 'Sunday Strategist',
    description: 'Complete your first Sunday Weekly Reflection.',
    category: 'Mindset',
    icon: 'Brain',
    tier: 'silver',
    target: 1,
    unit: 'review',
    getCurrent: (m) => m.weeklyReflectionsCompleted,
  },
  {
    key: 'visionary_3',
    title: 'Visionary',
    description: 'Curate at least 3 aspirations on your Vision Board.',
    category: 'Planning',
    icon: 'Sparkles',
    tier: 'silver',
    target: 3,
    unit: 'cards',
    getCurrent: (m) => m.visionItemsCount,
  },
  {
    key: 'countdown_first',
    title: 'Future Focused',
    description: 'Track your first upcoming milestone countdown.',
    category: 'Planning',
    icon: 'Timer',
    tier: 'bronze',
    target: 1,
    unit: 'countdown',
    getCurrent: (m) => m.countdownsCount,
  },
]

export function computeAchievements(params: {
  habits: Habit[]
  habitLogs: HabitLog[]
  tasks: Task[]
  goals: Goal[]
  notes: Note[]
  visionItems: VisionItem[]
  countdowns: CountdownItem[]
  weeklyReflections: WeeklyReflection[]
  storedUnlocks: UserAchievement[]
  todayISO: string
}): ComputedBadge[] {
  const activeHabits = params.habits.filter((h) => !h.archived)
  const habitStats = activeHabits.map((h) => computeHabitStats(h, params.habitLogs, params.todayISO))
  const longestStreak = habitStats.reduce((m, s) => Math.max(m, s.longestStreak), 0)
  const bestCurrentStreak = habitStats.reduce((m, s) => Math.max(m, s.currentStreak), 0)
  const totalHabitCheckIns = params.habitLogs.filter((l) => l.status === 'completed').length

  const scheduledToday = activeHabits.filter((h) => isHabitScheduledOnDate(h, params.todayISO))
  const completedToday = scheduledToday.filter((h) =>
    params.habitLogs.some((l) => l.habitId === h.id && l.date === params.todayISO && l.status === 'completed'),
  ).length
  const todayPerfect = scheduledToday.length > 0 && completedToday >= scheduledToday.length

  const metrics: AchievementMetrics = {
    longestStreak,
    bestCurrentStreak,
    totalHabitCheckIns,
    todayPerfect,
    completedTasks: params.tasks.filter((t) => t.status === 'completed').length,
    totalGoals: params.goals.length,
    completedGoals: params.goals.filter((g) => g.status === 'completed' || g.progress >= 100).length,
    journalEntries: params.notes.filter((n) => n.type === 'journal').length,
    weeklyReflectionsCompleted: params.weeklyReflections.filter((w) => w.completed).length,
    visionItemsCount: params.visionItems.length,
    countdownsCount: params.countdowns.length,
  }

  const unlockMap = new Map(params.storedUnlocks.map((u) => [u.badgeKey, u.unlockedAt]))

  return BADGE_DEFINITIONS.map((def) => {
    const current = def.getCurrent(metrics)
    const persistedAt = unlockMap.get(def.key)
    const unlocked = current >= def.target || Boolean(persistedAt)
    const progressPct = Math.min(100, Math.round((Math.min(current, def.target) / def.target) * 100))
    return {
      definition: def,
      current,
      progressPct: unlocked ? 100 : progressPct,
      unlocked,
      unlockedAt: persistedAt,
    }
  })
}
