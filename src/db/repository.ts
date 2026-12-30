import { db } from './database'
import type {
  AppSettings,
  Birthday,
  Budget,
  CalendarEvent,
  Category,
  Goal,
  Habit,
  HabitLog,
  Note,
  Reminder,
  Task,
  Transaction,
} from '../types/models'
import { DEFAULT_SETTINGS } from '../types/models'

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

/**
 * Storage repository abstraction layer.
 * Components call these domain operations instead of talking directly
 * to IndexedDB, allowing a future Supabase adapter to drop in cleanly.
 */
export interface PlannerRepository {
  // Categories
  saveCategory(category: Category): Promise<void>
  deleteCategory(id: string): Promise<void>

  // Events
  saveEvent(event: CalendarEvent): Promise<void>
  deleteEvent(id: string): Promise<void>

  // Birthdays
  saveBirthday(birthday: Birthday): Promise<void>
  deleteBirthday(id: string): Promise<void>

  // Reminders
  saveReminder(reminder: Reminder): Promise<void>
  deleteReminder(id: string): Promise<void>

  // Habits & logs
  saveHabit(habit: Habit): Promise<void>
  deleteHabit(id: string): Promise<void>
  setHabitLog(log: HabitLog): Promise<void>
  deleteHabitLog(habitId: string, date: string): Promise<void>

  // Goals
  saveGoal(goal: Goal): Promise<void>
  deleteGoal(id: string): Promise<void>

  // Tasks
  saveTask(task: Task): Promise<void>
  deleteTask(id: string): Promise<void>

  // Notes
  saveNote(note: Note): Promise<void>
  deleteNote(id: string): Promise<void>

  // Finance
  saveTransaction(tx: Transaction): Promise<void>
  deleteTransaction(id: string): Promise<void>
  saveBudget(budget: Budget): Promise<void>
  deleteBudget(id: string): Promise<void>

  // Settings
  getSettings(): Promise<AppSettings>
  updateSettings(patch: Partial<AppSettings>): Promise<AppSettings>
}

export const localRepository: PlannerRepository = {
  async saveCategory(category) {
    await db.categories.put(category)
  },
  async deleteCategory(id) {
    await db.categories.delete(id)
  },

  async saveEvent(event) {
    await db.events.put({ ...event, updatedAt: new Date().toISOString() })
  },
  async deleteEvent(id) {
    await db.events.delete(id)
    await db.reminders.where('linkedId').equals(id).delete()
  },

  async saveBirthday(birthday) {
    await db.birthdays.put(birthday)
  },
  async deleteBirthday(id) {
    await db.birthdays.delete(id)
  },

  async saveReminder(reminder) {
    await db.reminders.put(reminder)
  },
  async deleteReminder(id) {
    await db.reminders.delete(id)
  },

  async saveHabit(habit) {
    await db.habits.put(habit)
  },
  async deleteHabit(id) {
    await db.transaction('rw', db.habits, db.habitLogs, async () => {
      await db.habits.delete(id)
      await db.habitLogs.where('habitId').equals(id).delete()
    })
  },
  async setHabitLog(log) {
    const existing = await db.habitLogs
      .where('[habitId+date]')
      .equals([log.habitId, log.date])
      .first()
    if (existing) {
      await db.habitLogs.put({ ...existing, ...log, id: existing.id, updatedAt: new Date().toISOString() })
    } else {
      await db.habitLogs.put({ ...log, updatedAt: new Date().toISOString() })
    }
  },
  async deleteHabitLog(habitId, date) {
    await db.habitLogs.where('[habitId+date]').equals([habitId, date]).delete()
  },

  async saveGoal(goal) {
    await db.goals.put({ ...goal, updatedAt: new Date().toISOString() })
  },
  async deleteGoal(id) {
    await db.goals.delete(id)
  },

  async saveTask(task) {
    await db.tasks.put({ ...task, updatedAt: new Date().toISOString() })
  },
  async deleteTask(id) {
    await db.tasks.delete(id)
  },

  async saveNote(note) {
    await db.notes.put({ ...note, updatedAt: new Date().toISOString() })
  },
  async deleteNote(id) {
    await db.notes.delete(id)
  },

  async saveTransaction(tx) {
    await db.transactions.put(tx)
  },
  async deleteTransaction(id) {
    await db.transactions.delete(id)
  },
  async saveBudget(budget) {
    const existing = await db.budgets
      .where('[month+category]')
      .equals([budget.month, budget.category])
      .first()
    if (existing) {
      await db.budgets.put({ ...budget, id: existing.id })
    } else {
      await db.budgets.put(budget)
    }
  },
  async deleteBudget(id) {
    await db.budgets.delete(id)
  },

  async getSettings() {
    const found = await db.settings.get('user_settings')
    if (found) return found
    await db.settings.put(DEFAULT_SETTINGS)
    return DEFAULT_SETTINGS
  },
  async updateSettings(patch) {
    const current = await this.getSettings()
    const next: AppSettings = { ...current, ...patch, id: 'user_settings' }
    await db.settings.put(next)
    return next
  },
}

export const repo: PlannerRepository = localRepository
