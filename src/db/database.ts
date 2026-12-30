import Dexie, { type Table } from 'dexie'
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

/**
 * Local-first IndexedDB storage powered by Dexie.js.
 * Schema is normalized and mirrors a future Supabase PostgreSQL layout
 * so cloud sync can be wired in through src/db/repository.ts.
 */
export class My2027Database extends Dexie {
  categories!: Table<Category, string>
  events!: Table<CalendarEvent, string>
  birthdays!: Table<Birthday, string>
  reminders!: Table<Reminder, string>
  habits!: Table<Habit, string>
  habitLogs!: Table<HabitLog, string>
  goals!: Table<Goal, string>
  tasks!: Table<Task, string>
  notes!: Table<Note, string>
  transactions!: Table<Transaction, string>
  budgets!: Table<Budget, string>
  settings!: Table<AppSettings, string>

  constructor() {
    super('My2027PlannerDB')
    this.version(1).stores({
      categories: 'id, name, scope',
      events: 'id, startDate, endDate, categoryId, priority, recurrence',
      birthdays: 'id, name, birthDate, relationship',
      reminders: 'id, dueDate, type, completed, priority, linkedId',
      habits: 'id, name, frequency, archived, sortOrder',
      habitLogs: 'id, [habitId+date], habitId, date, status',
      goals: 'id, period, category, status, parentGoalId, targetDate',
      tasks: 'id, status, priority, dueDate, categoryId, order',
      notes: 'id, type, date, folder, pinned, updatedAt',
      transactions: 'id, type, date, category',
      budgets: 'id, [month+category], month, category',
      settings: 'id',
    })
  }
}

export const db = new My2027Database()
