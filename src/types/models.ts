export type Priority = 'low' | 'medium' | 'high'
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'
export type Recurrence = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly'
export type TaskRecurrence = 'none' | 'daily' | 'weekly' | 'monthly'
export type GoalPeriod = 'yearly' | 'quarterly' | 'monthly' | 'weekly'
export type GoalStatus = 'not_started' | 'in_progress' | 'completed'
export type TaskStatus = 'todo' | 'in_progress' | 'completed'
export type HabitFrequency = 'daily' | 'weekly' | 'custom'
export type HabitLogStatus = 'completed' | 'skipped' | 'missed'
export type ReminderType = 'event' | 'birthday' | 'task' | 'personal' | 'custom'
export type CategoryScope = 'event' | 'task' | 'goal' | 'expense' | 'all'
export type ThemeMode = 'light' | 'dark' | 'system'
export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP'
export type DateFormatOption = 'DD MMM YYYY' | 'MMM DD, YYYY' | 'DD/MM/YYYY' | 'YYYY-MM-DD'

export type VisionCategory =
  | 'Career'
  | 'Finance'
  | 'Travel'
  | 'Health'
  | 'Personal'
  | 'Relationships'
  | 'Lifestyle'
  | 'Learning'

export type CountdownCategory =
  | 'Milestone'
  | 'Interview'
  | 'Exam'
  | 'Birthday'
  | 'Deadline'
  | 'Travel'
  | 'Personal'

export interface Category {
  id: string
  name: string
  color: string
  icon: string
  scope: CategoryScope
  isDefault?: boolean
}

export interface CalendarEvent {
  id: string
  title: string
  description: string
  notes?: string
  startDate: string // YYYY-MM-DD
  endDate: string // YYYY-MM-DD
  startTime?: string // HH:mm
  endTime?: string // HH:mm
  allDay: boolean
  categoryId: string
  color: string
  priority: Priority
  recurrence: Recurrence
  recurrenceEndDate?: string
  location?: string
  createdAt: string
  updatedAt: string
}

export interface Birthday {
  id: string
  name: string
  birthDate: string // YYYY-MM-DD
  relationship: string
  photoUrl?: string
  notes?: string
  reminderDaysBefore: number
  createdAt: string
}

export interface Reminder {
  id: string
  title: string
  description?: string
  dueDate: string // YYYY-MM-DD
  dueTime?: string // HH:mm
  type: ReminderType
  linkedId?: string
  recurrence: Recurrence
  completed: boolean
  completedAt?: string
  priority: Priority
  notify: boolean
  createdAt: string
}

export interface Habit {
  id: string
  name: string
  description: string
  icon: string
  color: string
  frequency: HabitFrequency
  targetDaysPerWeek: number
  customDays: number[] // 0=Sun..6=Sat
  targetValue?: number
  targetUnit?: string
  category?: string
  archived: boolean
  sortOrder: number
  createdAt: string
}

export interface HabitLog {
  id: string
  habitId: string
  date: string // YYYY-MM-DD
  status: HabitLogStatus
  value?: number
  note?: string
  updatedAt: string
}

export interface Milestone {
  id: string
  title: string
  completed: boolean
  dueDate?: string
}

export interface Goal {
  id: string
  title: string
  description: string
  category: string
  period: GoalPeriod
  parentGoalId?: string
  startDate: string // YYYY-MM-DD
  targetDate: string // YYYY-MM-DD
  priority: Priority
  progress: number // 0..100
  status: GoalStatus
  milestones: Milestone[]
  notes: string
  color: string
  createdAt: string
  updatedAt: string
}

export interface Subtask {
  id: string
  title: string
  completed: boolean
}

export interface Task {
  id: string
  title: string
  description: string
  dueDate?: string // YYYY-MM-DD
  dueTime?: string // HH:mm
  priority: TaskPriority
  categoryId?: string
  tags: string[]
  subtasks: Subtask[]
  status: TaskStatus
  recurrence: TaskRecurrence
  completedAt?: string
  order: number
  createdAt: string
  updatedAt: string
}

export interface DailyReflection {
  accomplished: string
  learned: string
  improve: string
  grateful: string
  tomorrowFocus: string
}

export type MoodType = 'great' | 'good' | 'neutral' | 'tired' | 'stressed'

export interface Note {
  id: string
  title: string
  content: string // HTML
  plainText: string
  type: 'note' | 'journal'
  date: string // YYYY-MM-DD
  folder: string
  tags: string[]
  pinned: boolean
  mood?: MoodType
  reflection?: DailyReflection
  createdAt: string
  updatedAt: string
}

export interface Transaction {
  id: string
  type: 'income' | 'expense'
  amount: number
  category: string
  description: string
  date: string // YYYY-MM-DD
  paymentMethod?: string
  notes?: string
  createdAt: string
}

export interface Budget {
  id: string
  month: string // YYYY-MM
  category: string // '__total__' or category name
  limitAmount: number
}

export interface VisionItem {
  id: string
  title: string
  description: string
  category: VisionCategory
  imageUrl?: string
  targetDate?: string
  color: string
  whyStatement: string
  pinned: boolean
  achieved: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export interface CountdownItem {
  id: string
  title: string
  description: string
  category: CountdownCategory
  startDate: string // YYYY-MM-DD
  targetDate: string // YYYY-MM-DD
  targetTime?: string // HH:mm
  color: string
  icon: string
  pinned: boolean
  createdAt: string
  updatedAt: string
}

export interface WeeklyReflection {
  id: string
  weekStart: string // YYYY-MM-DD (Monday or Sunday)
  weekEnd: string // YYYY-MM-DD
  wins: string
  missedHabitsNote: string
  lessons: string
  nextWeekPlan: string
  rating?: number // 1..5
  completed: boolean
  createdAt: string
  updatedAt: string
}

export interface UserAchievement {
  id: string
  badgeKey: string
  unlockedAt: string
}

export type NutritionItemCategory =
  | 'Breakfast'
  | 'Lunch'
  | 'Snacks'
  | 'Dinner'
  | 'Whole Food'
  | 'Drink'
  | 'Supplement'

export type NutritionMealType =
  | 'Breakfast'
  | 'Lunch'
  | 'Snacks'
  | 'Dinner'
  | 'Supplement'
  | 'General'

export type ElasticLevel = 'none' | 'mini' | 'plus' | 'elite'

export interface NutritionItem {
  id: string
  name: string
  category: NutritionItemCategory
  defaultQuantity: string
  sortOrder: number
  active: boolean
  createdAt: string
  updatedAt: string
}

export interface NutritionLog {
  id: string
  itemId?: string // undefined for ad-hoc meal entries
  logDate: string // YYYY-MM-DD
  mealType: NutritionMealType
  foodName: string
  quantity: string
  proteinGrams?: number
  completed: boolean
  notes: string
  createdAt: string
  updatedAt: string
}

export interface DailyProgressLog {
  id: string
  logDate: string // YYYY-MM-DD
  wakeUpTime?: string // HH:mm
  bedTime?: string // HH:mm
  sleepHours?: number
  deepworkSessions?: number
  studyHours?: number
  trackDistanceKm?: number
  proteinIntakeG?: number
  steps?: number
  elasticStudy?: ElasticLevel
  elasticActivity?: ElasticLevel
  elasticDiet?: ElasticLevel
  elasticSleep?: ElasticLevel
  notes: string
  createdAt: string
  updatedAt: string
}

export interface AppSettings {
  id: 'user_settings'
  profileName: string
  profileImage?: string
  theme: ThemeMode
  accentColor: string // preset id
  weekStartsOn: 0 | 1 // 0=Sun, 1=Mon
  dateFormat: DateFormatOption
  timeFormat: '12h' | '24h'
  timezone: string
  currency: CurrencyCode
  notificationsEnabled: boolean
  soundEffects: boolean
  seeded: boolean
}

export interface BackupPayload {
  app: 'My 2027'
  schemaVersion: number
  exportedAt: string
  data: {
    categories: Category[]
    events: CalendarEvent[]
    birthdays: Birthday[]
    reminders: Reminder[]
    habits: Habit[]
    habitLogs: HabitLog[]
    goals: Goal[]
    tasks: Task[]
    notes: Note[]
    transactions: Transaction[]
    budgets: Budget[]
    settings: AppSettings[]
    visionItems?: VisionItem[]
    countdowns?: CountdownItem[]
    weeklyReflections?: WeeklyReflection[]
    nutritionItems?: NutritionItem[]
    nutritionLogs?: NutritionLog[]
    dailyProgressLogs?: DailyProgressLog[]
  }
}

export interface AccentPreset {
  id: string
  label: string
  light: string
  lightHover: string
  lightRgb: string
  dark: string
  darkHover: string
  darkRgb: string
}

export const ACCENT_PRESETS: AccentPreset[] = [
  {
    id: 'forest',
    label: 'Botanical Forest',
    light: '#163832',
    lightHover: '#235347',
    lightRgb: '22, 56, 50',
    dark: '#6EE7B7',
    darkHover: '#8EB69B',
    darkRgb: '110, 231, 183',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    light: '#1B6B50',
    lightHover: '#14533E',
    lightRgb: '27, 107, 80',
    dark: '#34D399',
    darkHover: '#6EE7B7',
    darkRgb: '52, 211, 153',
  },
  {
    id: 'teal',
    label: 'Ocean Teal',
    light: '#0F766E',
    lightHover: '#0D5E57',
    lightRgb: '15, 118, 110',
    dark: '#2DD4BF',
    darkHover: '#5EEAD4',
    darkRgb: '45, 212, 191',
  },
  {
    id: 'gold',
    label: 'Warm Amber',
    light: '#B58122',
    lightHover: '#96691A',
    lightRgb: '181, 129, 34',
    dark: '#E5B85B',
    darkHover: '#F0CA7A',
    darkRgb: '229, 184, 91',
  },
  {
    id: 'sage',
    label: 'Mist Sage',
    light: '#3B6E5C',
    lightHover: '#2E584A',
    lightRgb: '59, 110, 92',
    dark: '#8EB69B',
    darkHover: '#DAF1DE',
    darkRgb: '142, 182, 155',
  },
  {
    id: 'coral',
    label: 'Terracotta',
    light: '#C25638',
    lightHover: '#A3442A',
    lightRgb: '194, 86, 56',
    dark: '#FB923C',
    darkHover: '#FDBA74',
    darkRgb: '251, 146, 60',
  },
  {
    id: 'slate',
    label: 'Graphite',
    light: '#2F3A3A',
    lightHover: '#1F2828',
    lightRgb: '47, 58, 58',
    dark: '#9FB3AE',
    darkHover: '#C2D1CD',
    darkRgb: '159, 179, 174',
  },
]

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'user_settings',
  profileName: 'Arun',
  theme: 'light',
  accentColor: 'forest',
  weekStartsOn: 1,
  dateFormat: 'DD MMM YYYY',
  timeFormat: '12h',
  timezone: 'Asia/Kolkata',
  currency: 'INR',
  notificationsEnabled: true,
  soundEffects: true,
  seeded: false,
}
