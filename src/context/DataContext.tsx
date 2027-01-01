import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useAuth } from './AuthContext'
import {
  clearAllCloudDataForUser,
  fetchAllUserData,
  recordAchievementUnlock,
  removeBirthday,
  removeCategory,
  removeCountdown,
  removeDailyProgressLog,
  removeEvent,
  removeGoal,
  removeHabit,
  removeHabitLog,
  removeNote,
  removeNutritionItem,
  removeNutritionLog,
  removeReminder,
  removeTask,
  removeTransaction,
  removeVisionItem,
  upsertBirthday,
  upsertBudget,
  upsertCategory,
  upsertCountdown,
  upsertDailyProgressLog,
  upsertEvent,
  upsertGoal,
  upsertHabit,
  upsertHabitLog,
  upsertNote,
  upsertNutritionItem,
  upsertNutritionLog,
  upsertReminder,
  upsertSettings,
  upsertTask,
  upsertTransaction,
  upsertVisionItem,
  upsertWeeklyReflection,
} from '../db/supabaseRepository'
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type BackupPayload,
  type Birthday,
  type Budget,
  type CalendarEvent,
  type Category,
  type CountdownItem,
  type DailyProgressLog,
  type Goal,
  type Habit,
  type HabitLog,
  type Note,
  type NutritionItem,
  type NutritionLog,
  type Reminder,
  type Task,
  type Transaction,
  type UserAchievement,
  type VisionItem,
  type WeeklyReflection,
} from '../types/models'

interface DataContextValue {
  loading: boolean
  error: string | null
  phase3Ready: boolean
  phase4Ready: boolean
  refresh: () => Promise<void>

  settings: AppSettings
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
  visionItems: VisionItem[]
  countdowns: CountdownItem[]
  weeklyReflections: WeeklyReflection[]
  achievements: UserAchievement[]
  nutritionItems: NutritionItem[]
  nutritionLogs: NutritionLog[]
  dailyProgressLogs: DailyProgressLog[]

  updateSettings: (patch: Partial<AppSettings>) => Promise<void>
  saveCategory: (cat: Category) => Promise<void>
  deleteCategory: (id: string) => Promise<void>
  saveEvent: (ev: CalendarEvent) => Promise<void>
  deleteEvent: (id: string) => Promise<void>
  saveBirthday: (b: Birthday) => Promise<void>
  deleteBirthday: (id: string) => Promise<void>
  saveReminder: (r: Reminder) => Promise<void>
  deleteReminder: (id: string) => Promise<void>
  saveHabit: (h: Habit) => Promise<void>
  deleteHabit: (id: string) => Promise<void>
  setHabitLog: (log: HabitLog) => Promise<void>
  deleteHabitLog: (habitId: string, date: string) => Promise<void>
  saveGoal: (g: Goal) => Promise<void>
  deleteGoal: (id: string) => Promise<void>
  saveTask: (t: Task) => Promise<void>
  deleteTask: (id: string) => Promise<void>
  saveNote: (n: Note, previousType?: 'note' | 'journal') => Promise<Note>
  deleteNote: (id: string, type: 'note' | 'journal') => Promise<void>
  saveTransaction: (tx: Transaction) => Promise<void>
  deleteTransaction: (id: string) => Promise<void>
  saveBudget: (b: Budget) => Promise<void>
  saveVisionItem: (item: VisionItem) => Promise<void>
  deleteVisionItem: (id: string) => Promise<void>
  saveCountdown: (c: CountdownItem) => Promise<void>
  deleteCountdown: (id: string) => Promise<void>
  saveWeeklyReflection: (wr: WeeklyReflection) => Promise<void>
  unlockAchievement: (badgeKey: string) => Promise<void>
  saveNutritionItem: (item: NutritionItem) => Promise<NutritionItem>
  deleteNutritionItem: (id: string) => Promise<void>
  saveNutritionLog: (log: NutritionLog) => Promise<NutritionLog>
  deleteNutritionLog: (id: string) => Promise<void>
  saveDailyProgressLog: (log: DailyProgressLog) => Promise<DailyProgressLog>
  deleteDailyProgressLog: (id: string) => Promise<void>
  clearAllData: () => Promise<void>
  importBackup: (payload: BackupPayload, mode: 'replace' | 'merge') => Promise<number>
}

const DataContext = createContext<DataContextValue | null>(null)

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [phase3Ready, setPhase3Ready] = useState(true)
  const [phase4Ready, setPhase4Ready] = useState(true)

  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)
  const [categories, setCategories] = useState<Category[]>([])
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [birthdays, setBirthdays] = useState<Birthday[]>([])
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [habits, setHabits] = useState<Habit[]>([])
  const [habitLogs, setHabitLogs] = useState<HabitLog[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [notes, setNotes] = useState<Note[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [visionItems, setVisionItems] = useState<VisionItem[]>([])
  const [countdowns, setCountdowns] = useState<CountdownItem[]>([])
  const [weeklyReflections, setWeeklyReflections] = useState<WeeklyReflection[]>([])
  const [achievements, setAchievements] = useState<UserAchievement[]>([])
  const [nutritionItems, setNutritionItems] = useState<NutritionItem[]>([])
  const [nutritionLogs, setNutritionLogs] = useState<NutritionLog[]>([])
  const [dailyProgressLogs, setDailyProgressLogs] = useState<DailyProgressLog[]>([])

  const resetLocalState = useCallback(() => {
    setSettings(DEFAULT_SETTINGS)
    setCategories([])
    setEvents([])
    setBirthdays([])
    setReminders([])
    setHabits([])
    setHabitLogs([])
    setGoals([])
    setTasks([])
    setNotes([])
    setTransactions([])
    setBudgets([])
    setVisionItems([])
    setCountdowns([])
    setWeeklyReflections([])
    setAchievements([])
    setNutritionItems([])
    setNutritionLogs([])
    setDailyProgressLogs([])
    setPhase3Ready(true)
    setPhase4Ready(true)
    setError(null)
  }, [])

  const refresh = useCallback(async () => {
    if (!user) {
      resetLocalState()
      return
    }
    setLoading(true)
    setError(null)
    try {
      const data = await fetchAllUserData(user.id)
      setSettings(data.settings)
      setCategories(data.categories)
      setEvents(data.events)
      setBirthdays(data.birthdays)
      setReminders(data.reminders)
      setHabits(data.habits)
      setHabitLogs(data.habitLogs)
      setGoals(data.goals)
      setTasks(data.tasks)
      setNotes(data.notes)
      setTransactions(data.transactions)
      setBudgets(data.budgets)
      setVisionItems(data.visionItems)
      setCountdowns(data.countdowns)
      setWeeklyReflections(data.weeklyReflections)
      setAchievements(data.achievements)
      setNutritionItems(data.nutritionItems)
      setNutritionLogs(data.nutritionLogs)
      setDailyProgressLogs(data.dailyProgressLogs)
      setPhase3Ready(data.phase3Ready)
      setPhase4Ready(data.phase4Ready)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load your cloud data.'
      setError(msg)
      console.error('Supabase fetch error:', err)
    } finally {
      setLoading(false)
    }
  }, [user, resetLocalState])

  useEffect(() => {
    if (!user) {
      resetLocalState()
      setLoading(false)
      return
    }
    void refresh()
  }, [user?.id])

  const requireUser = useCallback(() => {
    if (!user) throw new Error('You must be signed in to modify your planner.')
    return user
  }, [user])

  const updateSettings = useCallback(
    async (patch: Partial<AppSettings>) => {
      const u = requireUser()
      setSettings((prev) => ({ ...prev, ...patch }))
      await upsertSettings(u.id, patch, u.email)
    },
    [requireUser],
  )

  const saveCategory = useCallback(
    async (cat: Category) => {
      const u = requireUser()
      const saved = await upsertCategory(u.id, cat)
      setCategories((prev) => {
        const exists = prev.some((c) => c.id === saved.id)
        return exists ? prev.map((c) => (c.id === saved.id ? saved : c)) : [...prev, saved]
      })
    },
    [requireUser],
  )

  const deleteCategory = useCallback(
    async (id: string) => {
      const u = requireUser()
      await removeCategory(u.id, id)
      setCategories((prev) => prev.filter((c) => c.id !== id))
    },
    [requireUser],
  )

  const saveEvent = useCallback(
    async (ev: CalendarEvent) => {
      const u = requireUser()
      const saved = await upsertEvent(u.id, ev)
      setEvents((prev) => {
        const exists = prev.some((x) => x.id === saved.id)
        const next = exists ? prev.map((x) => (x.id === saved.id ? saved : x)) : [...prev, saved]
        return next.sort((a, b) => a.startDate.localeCompare(b.startDate))
      })
    },
    [requireUser],
  )

  const deleteEvent = useCallback(
    async (id: string) => {
      const u = requireUser()
      await removeEvent(u.id, id)
      setEvents((prev) => prev.filter((x) => x.id !== id))
      setReminders((prev) => prev.filter((r) => !(r.type === 'event' && r.linkedId === id)))
    },
    [requireUser],
  )

  const saveBirthday = useCallback(
    async (b: Birthday) => {
      const u = requireUser()
      const saved = await upsertBirthday(u.id, b)
      setBirthdays((prev) => {
        const exists = prev.some((x) => x.id === saved.id)
        return exists ? prev.map((x) => (x.id === saved.id ? saved : x)) : [...prev, saved]
      })
    },
    [requireUser],
  )

  const deleteBirthday = useCallback(
    async (id: string) => {
      const u = requireUser()
      await removeBirthday(u.id, id)
      setBirthdays((prev) => prev.filter((x) => x.id !== id))
      setReminders((prev) => prev.filter((r) => !(r.type === 'birthday' && r.linkedId === id)))
    },
    [requireUser],
  )

  const saveReminder = useCallback(
    async (r: Reminder) => {
      const u = requireUser()
      const saved = await upsertReminder(u.id, r)
      setReminders((prev) => {
        const exists = prev.some((x) => x.id === saved.id)
        return exists ? prev.map((x) => (x.id === saved.id ? saved : x)) : [...prev, saved]
      })
    },
    [requireUser],
  )

  const deleteReminder = useCallback(
    async (id: string) => {
      const u = requireUser()
      await removeReminder(u.id, id)
      setReminders((prev) => prev.filter((x) => x.id !== id))
    },
    [requireUser],
  )

  const saveHabit = useCallback(
    async (h: Habit) => {
      const u = requireUser()
      const saved = await upsertHabit(u.id, h)
      setHabits((prev) => {
        const exists = prev.some((x) => x.id === saved.id)
        const next = exists ? prev.map((x) => (x.id === saved.id ? saved : x)) : [...prev, saved]
        return next.sort((a, b) => a.sortOrder - b.sortOrder)
      })
    },
    [requireUser],
  )

  const deleteHabit = useCallback(
    async (id: string) => {
      const u = requireUser()
      await removeHabit(u.id, id)
      setHabits((prev) => prev.filter((x) => x.id !== id))
      setHabitLogs((prev) => prev.filter((l) => l.habitId !== id))
    },
    [requireUser],
  )

  const setHabitLog = useCallback(
    async (log: HabitLog) => {
      const u = requireUser()
      const saved = await upsertHabitLog(u.id, log)
      setHabitLogs((prev) => {
        const filtered = prev.filter(
          (l) => !(l.habitId === saved.habitId && l.date === saved.date),
        )
        return [...filtered, saved]
      })
    },
    [requireUser],
  )

  const deleteHabitLog = useCallback(
    async (habitId: string, date: string) => {
      const u = requireUser()
      await removeHabitLog(u.id, habitId, date)
      setHabitLogs((prev) => prev.filter((l) => !(l.habitId === habitId && l.date === date)))
    },
    [requireUser],
  )

  const saveGoal = useCallback(
    async (g: Goal) => {
      const u = requireUser()
      const saved = await upsertGoal(u.id, g)
      setGoals((prev) => {
        const exists = prev.some((x) => x.id === saved.id)
        return exists ? prev.map((x) => (x.id === saved.id ? saved : x)) : [...prev, saved]
      })
    },
    [requireUser],
  )

  const deleteGoal = useCallback(
    async (id: string) => {
      const u = requireUser()
      await removeGoal(u.id, id)
      setGoals((prev) => prev.filter((x) => x.id !== id))
    },
    [requireUser],
  )

  const saveTask = useCallback(
    async (t: Task) => {
      const u = requireUser()
      const saved = await upsertTask(u.id, t)
      setTasks((prev) => {
        const exists = prev.some((x) => x.id === saved.id)
        const next = exists ? prev.map((x) => (x.id === saved.id ? saved : x)) : [...prev, saved]
        return next.sort((a, b) => a.order - b.order)
      })
    },
    [requireUser],
  )

  const deleteTask = useCallback(
    async (id: string) => {
      const u = requireUser()
      await removeTask(u.id, id)
      setTasks((prev) => prev.filter((x) => x.id !== id))
    },
    [requireUser],
  )

  const saveNote = useCallback(
    async (n: Note, previousType?: 'note' | 'journal') => {
      const u = requireUser()
      const saved = await upsertNote(u.id, n, previousType)
      setNotes((prev) => {
        const filtered = prev.filter((x) => x.id !== saved.id && x.id !== n.id)
        return [saved, ...filtered].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      })
      return saved
    },
    [requireUser],
  )

  const deleteNote = useCallback(
    async (id: string, type: 'note' | 'journal') => {
      const u = requireUser()
      await removeNote(u.id, id, type)
      setNotes((prev) => prev.filter((x) => x.id !== id))
    },
    [requireUser],
  )

  const saveTransaction = useCallback(
    async (tx: Transaction) => {
      const u = requireUser()
      const saved = await upsertTransaction(u.id, tx)
      setTransactions((prev) => {
        const exists = prev.some((x) => x.id === saved.id)
        const next = exists ? prev.map((x) => (x.id === saved.id ? saved : x)) : [saved, ...prev]
        return next.sort((a, b) => b.date.localeCompare(a.date))
      })
    },
    [requireUser],
  )

  const deleteTransaction = useCallback(
    async (id: string) => {
      const u = requireUser()
      await removeTransaction(u.id, id)
      setTransactions((prev) => prev.filter((x) => x.id !== id))
    },
    [requireUser],
  )

  const saveBudget = useCallback(
    async (b: Budget) => {
      const u = requireUser()
      const saved = await upsertBudget(u.id, b)
      setBudgets((prev) => {
        const filtered = prev.filter(
          (x) => !(x.month === saved.month && x.category === saved.category),
        )
        return [...filtered, saved]
      })
    },
    [requireUser],
  )

  const saveVisionItem = useCallback(
    async (item: VisionItem) => {
      const u = requireUser()
      const saved = await upsertVisionItem(u.id, item)
      setVisionItems((prev) => {
        const exists = prev.some((x) => x.id === saved.id)
        const next = exists ? prev.map((x) => (x.id === saved.id ? saved : x)) : [saved, ...prev]
        return next.sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.sortOrder - b.sortOrder)
      })
    },
    [requireUser],
  )

  const deleteVisionItem = useCallback(
    async (id: string) => {
      const u = requireUser()
      await removeVisionItem(u.id, id)
      setVisionItems((prev) => prev.filter((x) => x.id !== id))
    },
    [requireUser],
  )

  const saveCountdown = useCallback(
    async (c: CountdownItem) => {
      const u = requireUser()
      const saved = await upsertCountdown(u.id, c)
      setCountdowns((prev) => {
        const exists = prev.some((x) => x.id === saved.id)
        const next = exists ? prev.map((x) => (x.id === saved.id ? saved : x)) : [...prev, saved]
        return next.sort((a, b) => a.targetDate.localeCompare(b.targetDate))
      })
    },
    [requireUser],
  )

  const deleteCountdown = useCallback(
    async (id: string) => {
      const u = requireUser()
      await removeCountdown(u.id, id)
      setCountdowns((prev) => prev.filter((x) => x.id !== id))
    },
    [requireUser],
  )

  const saveWeeklyReflection = useCallback(
    async (wr: WeeklyReflection) => {
      const u = requireUser()
      const saved = await upsertWeeklyReflection(u.id, wr)
      setWeeklyReflections((prev) => {
        const filtered = prev.filter((x) => x.weekStart !== saved.weekStart)
        return [saved, ...filtered].sort((a, b) => b.weekStart.localeCompare(a.weekStart))
      })
    },
    [requireUser],
  )

  const unlockAchievement = useCallback(
    async (badgeKey: string) => {
      const u = requireUser()
      if (!phase3Ready) return
      const saved = await recordAchievementUnlock(u.id, badgeKey)
      setAchievements((prev) => {
        if (prev.some((a) => a.badgeKey === saved.badgeKey)) return prev
        return [...prev, saved]
      })
    },
    [requireUser, phase3Ready],
  )

  const saveNutritionItem = useCallback(
    async (item: NutritionItem) => {
      const u = requireUser()
      const saved = await upsertNutritionItem(u.id, item)
      setNutritionItems((prev) => {
        const exists = prev.some((x) => x.id === saved.id)
        const next = exists ? prev.map((x) => (x.id === saved.id ? saved : x)) : [...prev, saved]
        return next.sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt))
      })
      return saved
    },
    [requireUser],
  )

  const deleteNutritionItem = useCallback(
    async (id: string) => {
      const u = requireUser()
      await removeNutritionItem(u.id, id)
      setNutritionItems((prev) => prev.filter((x) => x.id !== id))
      setNutritionLogs((prev) => prev.filter((l) => l.itemId !== id))
    },
    [requireUser],
  )

  const saveNutritionLog = useCallback(
    async (log: NutritionLog) => {
      const u = requireUser()
      const saved = await upsertNutritionLog(u.id, log)
      setNutritionLogs((prev) => {
        const filtered = prev.filter((x) => {
          if (saved.itemId && x.itemId === saved.itemId && x.logDate === saved.logDate) return false
          return x.id !== saved.id
        })
        return [saved, ...filtered].sort((a, b) => b.logDate.localeCompare(a.logDate) || a.createdAt.localeCompare(b.createdAt))
      })
      return saved
    },
    [requireUser],
  )

  const deleteNutritionLog = useCallback(
    async (id: string) => {
      const u = requireUser()
      await removeNutritionLog(u.id, id)
      setNutritionLogs((prev) => prev.filter((x) => x.id !== id))
    },
    [requireUser],
  )

  const saveDailyProgressLog = useCallback(
    async (entry: DailyProgressLog) => {
      const u = requireUser()
      const saved = await upsertDailyProgressLog(u.id, entry)
      setDailyProgressLogs((prev) => {
        const filtered = prev.filter((x) => x.logDate !== saved.logDate && x.id !== saved.id)
        return [saved, ...filtered].sort((a, b) => b.logDate.localeCompare(a.logDate))
      })
      return saved
    },
    [requireUser],
  )

  const deleteDailyProgressLog = useCallback(
    async (id: string) => {
      const u = requireUser()
      await removeDailyProgressLog(u.id, id)
      setDailyProgressLogs((prev) => prev.filter((x) => x.id !== id))
    },
    [requireUser],
  )

  const clearAllData = useCallback(async () => {
    const u = requireUser()
    await clearAllCloudDataForUser(u.id)
    setEvents([])
    setBirthdays([])
    setReminders([])
    setHabits([])
    setHabitLogs([])
    setGoals([])
    setTasks([])
    setNotes([])
    setTransactions([])
    setBudgets([])
    setVisionItems([])
    setCountdowns([])
    setWeeklyReflections([])
    setAchievements([])
    setNutritionItems([])
    setNutritionLogs([])
    setDailyProgressLogs([])
  }, [requireUser])

  const importBackup = useCallback(
    async (payload: BackupPayload, mode: 'replace' | 'merge'): Promise<number> => {
      const u = requireUser()
      if (mode === 'replace') {
        await clearAllCloudDataForUser(u.id)
      }
      const d = payload.data
      let count = 0
      const catIdMap = new Map<string, string>()
      const habitIdMap = new Map<string, string>()
      const goalIdMap = new Map<string, string>()

      for (const c of d.categories ?? []) {
        const saved = await upsertCategory(u.id, c)
        catIdMap.set(c.id, saved.id)
        count += 1
      }
      for (const ev of d.events ?? []) {
        await upsertEvent(u.id, { ...ev, categoryId: catIdMap.get(ev.categoryId) ?? ev.categoryId })
        count += 1
      }
      for (const b of d.birthdays ?? []) {
        await upsertBirthday(u.id, b)
        count += 1
      }
      for (const r of d.reminders ?? []) {
        await upsertReminder(u.id, r)
        count += 1
      }
      for (const h of d.habits ?? []) {
        const saved = await upsertHabit(u.id, h)
        habitIdMap.set(h.id, saved.id)
        count += 1
      }
      for (const l of d.habitLogs ?? []) {
        const mappedHabitId = habitIdMap.get(l.habitId) ?? l.habitId
        if (!mappedHabitId) continue
        await upsertHabitLog(u.id, { ...l, habitId: mappedHabitId })
        count += 1
      }
      for (const g of d.goals ?? []) {
        const saved = await upsertGoal(u.id, {
          ...g,
          parentGoalId: g.parentGoalId ? goalIdMap.get(g.parentGoalId) : undefined,
        })
        goalIdMap.set(g.id, saved.id)
        count += 1
      }
      for (const t of d.tasks ?? []) {
        await upsertTask(u.id, {
          ...t,
          categoryId: t.categoryId ? catIdMap.get(t.categoryId) ?? t.categoryId : undefined,
        })
        count += 1
      }
      for (const n of d.notes ?? []) {
        await upsertNote(u.id, n)
        count += 1
      }
      for (const tx of d.transactions ?? []) {
        await upsertTransaction(u.id, tx)
        count += 1
      }
      for (const b of d.budgets ?? []) {
        await upsertBudget(u.id, b)
        count += 1
      }
      if (phase3Ready) {
        for (const v of d.visionItems ?? []) {
          await upsertVisionItem(u.id, v)
          count += 1
        }
        for (const cd of d.countdowns ?? []) {
          await upsertCountdown(u.id, cd)
          count += 1
        }
        for (const wr of d.weeklyReflections ?? []) {
          await upsertWeeklyReflection(u.id, wr)
          count += 1
        }
      }
      if (phase4Ready) {
        const niIdMap = new Map<string, string>()
        for (const ni of d.nutritionItems ?? []) {
          const saved = await upsertNutritionItem(u.id, ni)
          niIdMap.set(ni.id, saved.id)
          count += 1
        }
        for (const nl of d.nutritionLogs ?? []) {
          await upsertNutritionLog(u.id, {
            ...nl,
            itemId: nl.itemId ? niIdMap.get(nl.itemId) ?? nl.itemId : undefined,
          })
          count += 1
        }
        for (const dp of d.dailyProgressLogs ?? []) {
          await upsertDailyProgressLog(u.id, dp)
          count += 1
        }
      }

      await refresh()
      return count
    },
    [requireUser, refresh, phase3Ready, phase4Ready],
  )

  const value = useMemo<DataContextValue>(
    () => ({
      loading,
      error,
      phase3Ready,
      phase4Ready,
      refresh,
      settings,
      categories,
      events,
      birthdays,
      reminders,
      habits,
      habitLogs,
      goals,
      tasks,
      notes,
      transactions,
      budgets,
      visionItems,
      countdowns,
      weeklyReflections,
      achievements,
      nutritionItems,
      nutritionLogs,
      dailyProgressLogs,
      updateSettings,
      saveCategory,
      deleteCategory,
      saveEvent,
      deleteEvent,
      saveBirthday,
      deleteBirthday,
      saveReminder,
      deleteReminder,
      saveHabit,
      deleteHabit,
      setHabitLog,
      deleteHabitLog,
      saveGoal,
      deleteGoal,
      saveTask,
      deleteTask,
      saveNote,
      deleteNote,
      saveTransaction,
      deleteTransaction,
      saveBudget,
      saveVisionItem,
      deleteVisionItem,
      saveCountdown,
      deleteCountdown,
      saveWeeklyReflection,
      unlockAchievement,
      saveNutritionItem,
      deleteNutritionItem,
      saveNutritionLog,
      deleteNutritionLog,
      saveDailyProgressLog,
      deleteDailyProgressLog,
      clearAllData,
      importBackup,
    }),
    [
      loading,
      error,
      phase3Ready,
      phase4Ready,
      refresh,
      settings,
      categories,
      events,
      birthdays,
      reminders,
      habits,
      habitLogs,
      goals,
      tasks,
      notes,
      transactions,
      budgets,
      visionItems,
      countdowns,
      weeklyReflections,
      achievements,
      nutritionItems,
      nutritionLogs,
      dailyProgressLogs,
      updateSettings,
      saveCategory,
      deleteCategory,
      saveEvent,
      deleteEvent,
      saveBirthday,
      deleteBirthday,
      saveReminder,
      deleteReminder,
      saveHabit,
      deleteHabit,
      setHabitLog,
      deleteHabitLog,
      saveGoal,
      deleteGoal,
      saveTask,
      deleteTask,
      saveNote,
      deleteNote,
      saveTransaction,
      deleteTransaction,
      saveBudget,
      saveVisionItem,
      deleteVisionItem,
      saveCountdown,
      deleteCountdown,
      saveWeeklyReflection,
      unlockAchievement,
      saveNutritionItem,
      deleteNutritionItem,
      saveNutritionLog,
      deleteNutritionLog,
      saveDailyProgressLog,
      deleteDailyProgressLog,
      clearAllData,
      importBackup,
    ],
  )

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function usePlannerData(): DataContextValue {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('usePlannerData must be used inside DataProvider')
  return ctx
}
