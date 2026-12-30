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
    id: 'cobalt',
    label: 'Cobalt',
    light: '#2563EB',
    lightHover: '#1D4ED8',
    lightRgb: '37, 99, 235',
    dark: '#4F8BFF',
    darkHover: '#6BA0FF',
    darkRgb: '79, 139, 255',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    light: '#059669',
    lightHover: '#047857',
    lightRgb: '5, 150, 105',
    dark: '#10B981',
    darkHover: '#34D399',
    darkRgb: '16, 185, 129',
  },
  {
    id: 'teal',
    label: 'Ocean Teal',
    light: '#0D9488',
    lightHover: '#0F766E',
    lightRgb: '13, 148, 136',
    dark: '#14B8A6',
    darkHover: '#2DD4BF',
    darkRgb: '20, 184, 166',
  },
  {
    id: 'amber',
    label: 'Amber',
    light: '#D97706',
    lightHover: '#B45309',
    lightRgb: '217, 119, 6',
    dark: '#F59E0B',
    darkHover: '#FBBF24',
    darkRgb: '245, 158, 11',
  },
  {
    id: 'coral',
    label: 'Coral',
    light: '#EA580C',
    lightHover: '#C2410C',
    lightRgb: '234, 88, 12',
    dark: '#FB923C',
    darkHover: '#FDBA74',
    darkRgb: '251, 146, 60',
  },
  {
    id: 'rose',
    label: 'Rose',
    light: '#E11D48',
    lightHover: '#BE123C',
    lightRgb: '225, 29, 72',
    dark: '#F43F5E',
    darkHover: '#FB7185',
    darkRgb: '244, 63, 94',
  },
  {
    id: 'slate',
    label: 'Graphite',
    light: '#334155',
    lightHover: '#1E293B',
    lightRgb: '51, 65, 85',
    dark: '#94A3B8',
    darkHover: '#CBD5E1',
    darkRgb: '148, 163, 184',
  },
]

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'user_settings',
  profileName: 'Arun',
  theme: 'light',
  accentColor: 'cobalt',
  weekStartsOn: 1,
  dateFormat: 'DD MMM YYYY',
  timeFormat: '12h',
  timezone: 'Asia/Kolkata',
  currency: 'INR',
  notificationsEnabled: true,
  soundEffects: true,
  seeded: false,
}
