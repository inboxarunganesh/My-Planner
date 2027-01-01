import { supabase } from '../lib/supabase'
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type Birthday,
  type Budget,
  type CalendarEvent,
  type Category,
  type CountdownItem,
  type DailyProgressLog,
  type Goal,
  type Habit,
  type HabitLog,
  type Milestone,
  type Note,
  type NutritionItem,
  type NutritionLog,
  type Reminder,
  type Subtask,
  type Task,
  type Transaction,
  type UserAchievement,
  type VisionItem,
  type WeeklyReflection,
} from '../types/models'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function newUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  // RFC 4122 v4 fallback
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

export function isUuid(val?: string | null): val is string {
  return Boolean(val && UUID_RE.test(val))
}

function normTime(t?: string | null): string | undefined {
  if (!t) return undefined
  return t.slice(0, 5) // HH:mm:ss -> HH:mm
}

export interface AllUserData {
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
  phase3Ready: boolean
  phase4Ready: boolean
}

export async function fetchAllUserData(userId: string): Promise<AllUserData> {
  const [
    profileRes,
    prefsRes,
    catRes,
    evRes,
    bdRes,
    remRes,
    habRes,
    entryRes,
    goalRes,
    msRes,
    taskRes,
    subRes,
    noteRes,
    journalRes,
    txRes,
    budgetRes,
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('user_preferences').select('*').eq('user_id', userId).maybeSingle(),
    supabase.from('categories').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
    supabase.from('events').select('*').eq('user_id', userId).order('start_date', { ascending: true }),
    supabase.from('birthdays').select('*').eq('user_id', userId).order('birth_date', { ascending: true }),
    supabase.from('reminders').select('*').eq('user_id', userId).order('due_date', { ascending: true }),
    supabase.from('habits').select('*').eq('user_id', userId).order('sort_order', { ascending: true }),
    supabase.from('habit_entries').select('*').eq('user_id', userId).order('entry_date', { ascending: true }),
    supabase.from('goals').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
    supabase.from('goal_milestones').select('*').eq('user_id', userId).order('sort_order', { ascending: true }),
    supabase.from('tasks').select('*').eq('user_id', userId).order('sort_order', { ascending: true }),
    supabase.from('subtasks').select('*').eq('user_id', userId).order('sort_order', { ascending: true }),
    supabase.from('notes').select('*').eq('user_id', userId).order('updated_at', { ascending: false }),
    supabase.from('journal_entries').select('*').eq('user_id', userId).order('updated_at', { ascending: false }),
    supabase.from('transactions').select('*').eq('user_id', userId).order('transaction_date', { ascending: false }),
    supabase.from('budgets').select('*').eq('user_id', userId).order('month', { ascending: false }),
  ])

  const firstError =
    profileRes.error ||
    prefsRes.error ||
    catRes.error ||
    evRes.error ||
    bdRes.error ||
    remRes.error ||
    habRes.error ||
    entryRes.error ||
    goalRes.error ||
    msRes.error ||
    taskRes.error ||
    subRes.error ||
    noteRes.error ||
    journalRes.error ||
    txRes.error ||
    budgetRes.error

  if (firstError) {
    throw new Error(firstError.message)
  }

  const profile = profileRes.data
  const prefs = prefsRes.data

  const settings: AppSettings = {
    id: 'user_settings',
    profileName: profile?.display_name ?? DEFAULT_SETTINGS.profileName,
    profileImage: profile?.avatar_url ?? undefined,
    theme: (prefs?.theme as AppSettings['theme']) ?? DEFAULT_SETTINGS.theme,
    accentColor: prefs?.accent_color ?? DEFAULT_SETTINGS.accentColor,
    weekStartsOn: (prefs?.week_starts_on as 0 | 1) ?? DEFAULT_SETTINGS.weekStartsOn,
    dateFormat: (prefs?.date_format as AppSettings['dateFormat']) ?? DEFAULT_SETTINGS.dateFormat,
    timeFormat: (prefs?.time_format as '12h' | '24h') ?? DEFAULT_SETTINGS.timeFormat,
    timezone: prefs?.timezone ?? DEFAULT_SETTINGS.timezone,
    currency: (prefs?.currency as AppSettings['currency']) ?? DEFAULT_SETTINGS.currency,
    notificationsEnabled: prefs?.notifications_enabled ?? DEFAULT_SETTINGS.notificationsEnabled,
    soundEffects: prefs?.sound_effects ?? DEFAULT_SETTINGS.soundEffects,
    seeded: true,
  }

  const categories: Category[] = (catRes.data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    color: r.color,
    icon: r.icon,
    scope: r.scope,
    isDefault: r.is_default,
  }))

  const events: CalendarEvent[] = (evRes.data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description ?? '',
    notes: r.notes ?? undefined,
    startDate: r.start_date,
    endDate: r.end_date,
    startTime: normTime(r.start_time),
    endTime: normTime(r.end_time),
    allDay: r.all_day,
    categoryId: r.category_id ?? '',
    color: r.color,
    priority: r.priority,
    recurrence: r.recurrence,
    recurrenceEndDate: r.recurrence_end_date ?? undefined,
    location: r.location ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }))

  const birthdays: Birthday[] = (bdRes.data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    birthDate: r.birth_date,
    relationship: r.relationship,
    photoUrl: r.photo_url ?? undefined,
    notes: r.notes ?? undefined,
    reminderDaysBefore: r.reminder_days_before,
    createdAt: r.created_at,
  }))

  const reminders: Reminder[] = (remRes.data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description ?? undefined,
    dueDate: r.due_date,
    dueTime: normTime(r.due_time),
    type: r.type,
    linkedId: r.linked_event_id ?? r.linked_birthday_id ?? undefined,
    recurrence: r.recurrence,
    completed: r.completed,
    completedAt: r.completed_at ?? undefined,
    priority: r.priority,
    notify: r.notify,
    createdAt: r.created_at,
  }))

  const habits: Habit[] = (habRes.data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description ?? '',
    icon: r.icon,
    color: r.color,
    frequency: r.frequency,
    targetDaysPerWeek: r.target_days_per_week,
    customDays: Array.isArray(r.custom_days) ? r.custom_days : [0, 1, 2, 3, 4, 5, 6],
    targetValue: r.target_value !== null ? Number(r.target_value) : undefined,
    targetUnit: r.target_unit ?? undefined,
    category: r.category ?? undefined,
    archived: r.archived,
    sortOrder: r.sort_order,
    createdAt: r.created_at,
  }))

  const habitLogs: HabitLog[] = (entryRes.data ?? []).map((r) => ({
    id: r.id,
    habitId: r.habit_id,
    date: r.entry_date,
    status: r.status,
    value: r.value !== null ? Number(r.value) : undefined,
    note: r.note ?? undefined,
    updatedAt: r.updated_at,
  }))

  const milestonesByGoal = new Map<string, Milestone[]>()
  for (const m of msRes.data ?? []) {
    const list = milestonesByGoal.get(m.goal_id) ?? []
    list.push({
      id: m.id,
      title: m.title,
      completed: m.completed,
      dueDate: m.due_date ?? undefined,
    })
    milestonesByGoal.set(m.goal_id, list)
  }

  const goals: Goal[] = (goalRes.data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description ?? '',
    category: r.category,
    period: r.period,
    parentGoalId: r.parent_goal_id ?? undefined,
    startDate: r.start_date,
    targetDate: r.target_date,
    priority: r.priority,
    progress: r.progress,
    status: r.status,
    milestones: milestonesByGoal.get(r.id) ?? [],
    notes: r.notes ?? '',
    color: r.color,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }))

  const subtasksByTask = new Map<string, Subtask[]>()
  for (const s of subRes.data ?? []) {
    const list = subtasksByTask.get(s.task_id) ?? []
    list.push({ id: s.id, title: s.title, completed: s.completed })
    subtasksByTask.set(s.task_id, list)
  }

  const tasks: Task[] = (taskRes.data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description ?? '',
    dueDate: r.due_date ?? undefined,
    dueTime: normTime(r.due_time),
    priority: r.priority,
    categoryId: r.category_id ?? undefined,
    tags: Array.isArray(r.tags) ? r.tags : [],
    subtasks: subtasksByTask.get(r.id) ?? [],
    status: r.status,
    recurrence: r.recurrence,
    completedAt: r.completed_at ?? undefined,
    order: r.sort_order,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }))

  const regularNotes: Note[] = (noteRes.data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    content: r.content ?? '',
    plainText: r.plain_text ?? '',
    type: 'note',
    date: r.note_date,
    folder: r.folder,
    tags: Array.isArray(r.tags) ? r.tags : [],
    pinned: r.pinned,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }))

  const journalNotes: Note[] = (journalRes.data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    content: r.content ?? '',
    plainText: r.plain_text ?? '',
    type: 'journal',
    date: r.entry_date,
    folder: r.folder,
    tags: Array.isArray(r.tags) ? r.tags : [],
    pinned: r.pinned,
    mood: r.mood ?? undefined,
    reflection: {
      accomplished: r.accomplished ?? '',
      learned: r.learned ?? '',
      improve: r.improve ?? '',
      grateful: r.grateful ?? '',
      tomorrowFocus: r.tomorrow_focus ?? '',
    },
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }))

  const notes = [...regularNotes, ...journalNotes].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  )

  const transactions: Transaction[] = (txRes.data ?? []).map((r) => ({
    id: r.id,
    type: r.type,
    amount: Number(r.amount),
    category: r.category,
    description: r.description ?? '',
    date: r.transaction_date,
    paymentMethod: r.payment_method ?? undefined,
    notes: r.notes ?? undefined,
    createdAt: r.created_at,
  }))

  const budgets: Budget[] = (budgetRes.data ?? []).map((r) => ({
    id: r.id,
    month: r.month,
    category: r.category,
    limitAmount: Number(r.limit_amount),
  }))

  // Phase 3 optional tables (gracefully handle before Migration 3 is executed)
  const [visRes, cdRes, wrRes, achRes] = await Promise.all([
    supabase.from('vision_items').select('*').eq('user_id', userId).order('pinned', { ascending: false }).order('sort_order', { ascending: true }),
    supabase.from('countdowns').select('*').eq('user_id', userId).order('target_date', { ascending: true }),
    supabase.from('weekly_reflections').select('*').eq('user_id', userId).order('week_start', { ascending: false }),
    supabase.from('user_achievements').select('*').eq('user_id', userId),
  ])

  const phase3Ready = !visRes.error && !cdRes.error && !wrRes.error && !achRes.error

  const visionItems: VisionItem[] = (visRes.data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description ?? '',
    category: r.category,
    imageUrl: r.image_url ?? undefined,
    targetDate: r.target_date ?? undefined,
    color: r.color,
    whyStatement: r.why_statement ?? '',
    pinned: r.pinned,
    achieved: r.achieved,
    sortOrder: r.sort_order,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }))

  const countdowns: CountdownItem[] = (cdRes.data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description ?? '',
    category: r.category,
    startDate: r.start_date,
    targetDate: r.target_date,
    targetTime: normTime(r.target_time),
    color: r.color,
    icon: r.icon,
    pinned: r.pinned,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }))

  const weeklyReflections: WeeklyReflection[] = (wrRes.data ?? []).map((r) => ({
    id: r.id,
    weekStart: r.week_start,
    weekEnd: r.week_end,
    wins: r.wins ?? '',
    missedHabitsNote: r.missed_habits_note ?? '',
    lessons: r.lessons ?? '',
    nextWeekPlan: r.next_week_plan ?? '',
    rating: r.rating ?? undefined,
    completed: r.completed,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }))

  const achievements: UserAchievement[] = (achRes.data ?? []).map((r) => ({
    id: r.id,
    badgeKey: r.badge_key,
    unlockedAt: r.unlocked_at,
  }))

  // Phase 4 optional tables (gracefully handle before Migration 4 is executed)
  const [niRes, nlRes, dpRes] = await Promise.all([
    supabase
      .from('nutrition_items')
      .select('*')
      .eq('user_id', userId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase
      .from('nutrition_logs')
      .select('*')
      .eq('user_id', userId)
      .order('log_date', { ascending: false })
      .order('created_at', { ascending: true }),
    supabase
      .from('daily_progress_logs')
      .select('*')
      .eq('user_id', userId)
      .order('log_date', { ascending: false }),
  ])

  const phase4Ready = !niRes.error && !nlRes.error && !dpRes.error

  const nutritionItems: NutritionItem[] = (niRes.data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category,
    defaultQuantity: r.default_quantity ?? '',
    sortOrder: r.sort_order ?? 0,
    active: Boolean(r.active),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }))

  const nutritionLogs: NutritionLog[] = (nlRes.data ?? []).map((r) => ({
    id: r.id,
    itemId: r.item_id ?? undefined,
    logDate: r.log_date,
    mealType: r.meal_type,
    foodName: r.food_name,
    quantity: r.quantity ?? '',
    proteinGrams: r.protein_grams !== null && r.protein_grams !== undefined ? Number(r.protein_grams) : undefined,
    completed: Boolean(r.completed),
    notes: r.notes ?? '',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }))

  const dailyProgressLogs: DailyProgressLog[] = (dpRes.data ?? []).map((r) => ({
    id: r.id,
    logDate: r.log_date,
    wakeUpTime: normTime(r.wake_up_time),
    bedTime: normTime(r.bed_time),
    sleepHours: r.sleep_hours !== null && r.sleep_hours !== undefined ? Number(r.sleep_hours) : undefined,
    deepworkSessions: r.deepwork_sessions !== null && r.deepwork_sessions !== undefined ? Number(r.deepwork_sessions) : undefined,
    studyHours: r.study_hours !== null && r.study_hours !== undefined ? Number(r.study_hours) : undefined,
    trackDistanceKm: r.track_distance_km !== null && r.track_distance_km !== undefined ? Number(r.track_distance_km) : undefined,
    proteinIntakeG: r.protein_intake_g !== null && r.protein_intake_g !== undefined ? Number(r.protein_intake_g) : undefined,
    steps: r.steps !== null && r.steps !== undefined ? Number(r.steps) : undefined,
    elasticStudy: r.elastic_study ?? undefined,
    elasticActivity: r.elastic_activity ?? undefined,
    elasticDiet: r.elastic_diet ?? undefined,
    elasticSleep: r.elastic_sleep ?? undefined,
    notes: r.notes ?? '',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }))

  return {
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
    phase3Ready,
    phase4Ready,
  }
}

export async function upsertSettings(
  userId: string,
  patch: Partial<AppSettings>,
  userEmail?: string | null,
): Promise<void> {
  if (patch.profileName !== undefined || patch.profileImage !== undefined) {
    const profilePayload: Record<string, unknown> = { id: userId }
    if (patch.profileName !== undefined) profilePayload.display_name = patch.profileName
    if (patch.profileImage !== undefined) profilePayload.avatar_url = patch.profileImage || null
    if (userEmail) profilePayload.email = userEmail
    const { error } = await supabase.from('profiles').upsert(profilePayload, { onConflict: 'id' })
    if (error) throw new Error(error.message)
  }

  const prefPayload: Record<string, unknown> = { user_id: userId }
  let hasPref = false
  if (patch.theme !== undefined) { prefPayload.theme = patch.theme; hasPref = true }
  if (patch.accentColor !== undefined) { prefPayload.accent_color = patch.accentColor; hasPref = true }
  if (patch.weekStartsOn !== undefined) { prefPayload.week_starts_on = patch.weekStartsOn; hasPref = true }
  if (patch.dateFormat !== undefined) { prefPayload.date_format = patch.dateFormat; hasPref = true }
  if (patch.timeFormat !== undefined) { prefPayload.time_format = patch.timeFormat; hasPref = true }
  if (patch.timezone !== undefined) { prefPayload.timezone = patch.timezone; hasPref = true }
  if (patch.currency !== undefined) { prefPayload.currency = patch.currency; hasPref = true }
  if (patch.notificationsEnabled !== undefined) { prefPayload.notifications_enabled = patch.notificationsEnabled; hasPref = true }
  if (patch.soundEffects !== undefined) { prefPayload.sound_effects = patch.soundEffects; hasPref = true }

  if (hasPref) {
    const { error } = await supabase
      .from('user_preferences')
      .upsert(prefPayload, { onConflict: 'user_id' })
    if (error) throw new Error(error.message)
  }
}

export async function upsertCategory(userId: string, cat: Category): Promise<Category> {
  const id = isUuid(cat.id) ? cat.id : newUuid()
  const { data, error } = await supabase
    .from('categories')
    .upsert(
      {
        id,
        user_id: userId,
        name: cat.name,
        color: cat.color,
        icon: cat.icon,
        scope: cat.scope,
        is_default: Boolean(cat.isDefault),
      },
      { onConflict: 'id' },
    )
    .select()
    .single()
  if (error) throw new Error(error.message)
  return {
    id: data.id,
    name: data.name,
    color: data.color,
    icon: data.icon,
    scope: data.scope,
    isDefault: data.is_default,
  }
}

export async function removeCategory(userId: string, id: string): Promise<void> {
  const { error } = await supabase.from('categories').delete().eq('id', id).eq('user_id', userId)
  if (error) throw new Error(error.message)
}

export async function upsertEvent(userId: string, ev: CalendarEvent): Promise<CalendarEvent> {
  const id = isUuid(ev.id) ? ev.id : newUuid()
  const { data, error } = await supabase
    .from('events')
    .upsert(
      {
        id,
        user_id: userId,
        category_id: isUuid(ev.categoryId) ? ev.categoryId : null,
        title: ev.title,
        description: ev.description,
        notes: ev.notes ?? null,
        start_date: ev.startDate,
        end_date: ev.endDate,
        start_time: ev.allDay ? null : ev.startTime ?? null,
        end_time: ev.allDay ? null : ev.endTime ?? null,
        all_day: ev.allDay,
        color: ev.color,
        priority: ev.priority,
        recurrence: ev.recurrence,
        recurrence_end_date: ev.recurrence !== 'none' ? ev.recurrenceEndDate ?? null : null,
        location: ev.location ?? null,
      },
      { onConflict: 'id' },
    )
    .select()
    .single()
  if (error) throw new Error(error.message)
  return {
    id: data.id,
    title: data.title,
    description: data.description ?? '',
    notes: data.notes ?? undefined,
    startDate: data.start_date,
    endDate: data.end_date,
    startTime: normTime(data.start_time),
    endTime: normTime(data.end_time),
    allDay: data.all_day,
    categoryId: data.category_id ?? '',
    color: data.color,
    priority: data.priority,
    recurrence: data.recurrence,
    recurrenceEndDate: data.recurrence_end_date ?? undefined,
    location: data.location ?? undefined,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  }
}

export async function removeEvent(userId: string, id: string): Promise<void> {
  const { error } = await supabase.from('events').delete().eq('id', id).eq('user_id', userId)
  if (error) throw new Error(error.message)
}

export async function upsertBirthday(userId: string, b: Birthday): Promise<Birthday> {
  const id = isUuid(b.id) ? b.id : newUuid()
  const { data, error } = await supabase
    .from('birthdays')
    .upsert(
      {
        id,
        user_id: userId,
        name: b.name,
        birth_date: b.birthDate,
        relationship: b.relationship,
        photo_url: b.photoUrl ?? null,
        notes: b.notes ?? null,
        reminder_days_before: b.reminderDaysBefore,
      },
      { onConflict: 'id' },
    )
    .select()
    .single()
  if (error) throw new Error(error.message)
  return {
    id: data.id,
    name: data.name,
    birthDate: data.birth_date,
    relationship: data.relationship,
    photoUrl: data.photo_url ?? undefined,
    notes: data.notes ?? undefined,
    reminderDaysBefore: data.reminder_days_before,
    createdAt: data.created_at,
  }
}

export async function removeBirthday(userId: string, id: string): Promise<void> {
  const { error } = await supabase.from('birthdays').delete().eq('id', id).eq('user_id', userId)
  if (error) throw new Error(error.message)
}

export async function upsertReminder(userId: string, r: Reminder): Promise<Reminder> {
  const id = isUuid(r.id) ? r.id : newUuid()
  const { data, error } = await supabase
    .from('reminders')
    .upsert(
      {
        id,
        user_id: userId,
        title: r.title,
        description: r.description ?? null,
        due_date: r.dueDate,
        due_time: r.dueTime ?? null,
        type: r.type,
        linked_event_id: r.type === 'event' && isUuid(r.linkedId) ? r.linkedId : null,
        linked_birthday_id: r.type === 'birthday' && isUuid(r.linkedId) ? r.linkedId : null,
        recurrence: r.recurrence,
        completed: r.completed,
        completed_at: r.completedAt ?? null,
        priority: r.priority,
        notify: r.notify,
      },
      { onConflict: 'id' },
    )
    .select()
    .single()
  if (error) throw new Error(error.message)
  return {
    id: data.id,
    title: data.title,
    description: data.description ?? undefined,
    dueDate: data.due_date,
    dueTime: normTime(data.due_time),
    type: data.type,
    linkedId: data.linked_event_id ?? data.linked_birthday_id ?? undefined,
    recurrence: data.recurrence,
    completed: data.completed,
    completedAt: data.completed_at ?? undefined,
    priority: data.priority,
    notify: data.notify,
    createdAt: data.created_at,
  }
}

export async function removeReminder(userId: string, id: string): Promise<void> {
  const { error } = await supabase.from('reminders').delete().eq('id', id).eq('user_id', userId)
  if (error) throw new Error(error.message)
}

export async function upsertHabit(userId: string, h: Habit): Promise<Habit> {
  const id = isUuid(h.id) ? h.id : newUuid()
  const { data, error } = await supabase
    .from('habits')
    .upsert(
      {
        id,
        user_id: userId,
        name: h.name,
        description: h.description,
        icon: h.icon,
        color: h.color,
        frequency: h.frequency,
        target_days_per_week: h.targetDaysPerWeek,
        custom_days: h.customDays,
        target_value: h.targetValue ?? null,
        target_unit: h.targetUnit ?? null,
        category: h.category ?? null,
        archived: h.archived,
        sort_order: h.sortOrder,
      },
      { onConflict: 'id' },
    )
    .select()
    .single()
  if (error) throw new Error(error.message)
  return {
    id: data.id,
    name: data.name,
    description: data.description ?? '',
    icon: data.icon,
    color: data.color,
    frequency: data.frequency,
    targetDaysPerWeek: data.target_days_per_week,
    customDays: Array.isArray(data.custom_days) ? data.custom_days : [0, 1, 2, 3, 4, 5, 6],
    targetValue: data.target_value !== null ? Number(data.target_value) : undefined,
    targetUnit: data.target_unit ?? undefined,
    category: data.category ?? undefined,
    archived: data.archived,
    sortOrder: data.sort_order,
    createdAt: data.created_at,
  }
}

export async function removeHabit(userId: string, id: string): Promise<void> {
  const { error } = await supabase.from('habits').delete().eq('id', id).eq('user_id', userId)
  if (error) throw new Error(error.message)
}

export async function upsertHabitLog(userId: string, log: HabitLog): Promise<HabitLog> {
  const { data, error } = await supabase
    .from('habit_entries')
    .upsert(
      {
        id: isUuid(log.id) ? log.id : newUuid(),
        user_id: userId,
        habit_id: log.habitId,
        entry_date: log.date,
        status: log.status,
        value: log.value ?? null,
        note: log.note ?? null,
      },
      { onConflict: 'habit_id,entry_date' },
    )
    .select()
    .single()
  if (error) throw new Error(error.message)
  return {
    id: data.id,
    habitId: data.habit_id,
    date: data.entry_date,
    status: data.status,
    value: data.value !== null ? Number(data.value) : undefined,
    note: data.note ?? undefined,
    updatedAt: data.updated_at,
  }
}

export async function removeHabitLog(
  userId: string,
  habitId: string,
  date: string,
): Promise<void> {
  const { error } = await supabase
    .from('habit_entries')
    .delete()
    .eq('user_id', userId)
    .eq('habit_id', habitId)
    .eq('entry_date', date)
  if (error) throw new Error(error.message)
}

export async function upsertGoal(userId: string, g: Goal): Promise<Goal> {
  const id = isUuid(g.id) ? g.id : newUuid()
  const { data, error } = await supabase
    .from('goals')
    .upsert(
      {
        id,
        user_id: userId,
        parent_goal_id: isUuid(g.parentGoalId) && g.parentGoalId !== id ? g.parentGoalId : null,
        title: g.title,
        description: g.description,
        category: g.category,
        period: g.period,
        start_date: g.startDate,
        target_date: g.targetDate,
        priority: g.priority,
        progress: Math.max(0, Math.min(100, Math.round(g.progress))),
        status: g.status,
        notes: g.notes,
        color: g.color,
      },
      { onConflict: 'id' },
    )
    .select()
    .single()
  if (error) {
    if (error.code === '42P17' || error.message.toLowerCase().includes('infinite recursion')) {
      throw new Error(
        'Database policy update required: please run supabase/migrations/20261231000003_phase3_features_and_goal_rls_fix.sql in your Supabase SQL Editor to fix the goals RLS recursion.',
      )
    }
    throw new Error(error.message)
  }

  // Sync milestones safely: upsert current list & delete removed ones
  const { data: existingMs } = await supabase
    .from('goal_milestones')
    .select('id')
    .eq('goal_id', id)
    .eq('user_id', userId)

  const keepIds = new Set<string>()
  const savedMilestones: Milestone[] = []

  if (g.milestones.length > 0) {
    const msRows = g.milestones.map((m, idx) => {
      const mId = isUuid(m.id) ? m.id : newUuid()
      keepIds.add(mId)
      return {
        id: mId,
        user_id: userId,
        goal_id: id,
        title: m.title,
        completed: m.completed,
        due_date: m.dueDate ?? null,
        sort_order: idx,
      }
    })
    const { data: upsertedMs, error: msErr } = await supabase
      .from('goal_milestones')
      .upsert(msRows, { onConflict: 'id' })
      .select()
    if (msErr) throw new Error(msErr.message)
    for (const m of upsertedMs ?? []) {
      savedMilestones.push({
        id: m.id,
        title: m.title,
        completed: m.completed,
        dueDate: m.due_date ?? undefined,
      })
    }
  }

  const removeIds = (existingMs ?? []).map((x) => x.id).filter((x) => !keepIds.has(x))
  if (removeIds.length > 0) {
    const { error: delErr } = await supabase
      .from('goal_milestones')
      .delete()
      .in('id', removeIds)
      .eq('user_id', userId)
    if (delErr) throw new Error(delErr.message)
  }

  return {
    id: data.id,
    title: data.title,
    description: data.description ?? '',
    category: data.category,
    period: data.period,
    parentGoalId: data.parent_goal_id ?? undefined,
    startDate: data.start_date,
    targetDate: data.target_date,
    priority: data.priority,
    progress: data.progress,
    status: data.status,
    milestones: savedMilestones,
    notes: data.notes ?? '',
    color: data.color,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  }
}

export async function removeGoal(userId: string, id: string): Promise<void> {
  const { error } = await supabase.from('goals').delete().eq('id', id).eq('user_id', userId)
  if (error) throw new Error(error.message)
}

export async function upsertTask(userId: string, t: Task): Promise<Task> {
  const id = isUuid(t.id) ? t.id : newUuid()
  const { data, error } = await supabase
    .from('tasks')
    .upsert(
      {
        id,
        user_id: userId,
        category_id: isUuid(t.categoryId) ? t.categoryId : null,
        title: t.title,
        description: t.description,
        due_date: t.dueDate ?? null,
        due_time: t.dueTime ?? null,
        priority: t.priority,
        tags: t.tags,
        status: t.status,
        recurrence: t.recurrence,
        completed_at: t.completedAt ?? null,
        sort_order: t.order,
      },
      { onConflict: 'id' },
    )
    .select()
    .single()
  if (error) throw new Error(error.message)

  // Sync subtasks safely
  const { data: existingSubs } = await supabase
    .from('subtasks')
    .select('id')
    .eq('task_id', id)
    .eq('user_id', userId)

  const keepIds = new Set<string>()
  const savedSubtasks: Subtask[] = []

  if (t.subtasks.length > 0) {
    const subRows = t.subtasks.map((s, idx) => {
      const sId = isUuid(s.id) ? s.id : newUuid()
      keepIds.add(sId)
      return {
        id: sId,
        user_id: userId,
        task_id: id,
        title: s.title,
        completed: s.completed,
        sort_order: idx,
      }
    })
    const { data: upsertedSubs, error: subErr } = await supabase
      .from('subtasks')
      .upsert(subRows, { onConflict: 'id' })
      .select()
    if (subErr) throw new Error(subErr.message)
    for (const s of upsertedSubs ?? []) {
      savedSubtasks.push({ id: s.id, title: s.title, completed: s.completed })
    }
  }

  const removeIds = (existingSubs ?? []).map((x) => x.id).filter((x) => !keepIds.has(x))
  if (removeIds.length > 0) {
    const { error: delErr } = await supabase
      .from('subtasks')
      .delete()
      .in('id', removeIds)
      .eq('user_id', userId)
    if (delErr) throw new Error(delErr.message)
  }

  return {
    id: data.id,
    title: data.title,
    description: data.description ?? '',
    dueDate: data.due_date ?? undefined,
    dueTime: normTime(data.due_time),
    priority: data.priority,
    categoryId: data.category_id ?? undefined,
    tags: Array.isArray(data.tags) ? data.tags : [],
    subtasks: savedSubtasks,
    status: data.status,
    recurrence: data.recurrence,
    completedAt: data.completed_at ?? undefined,
    order: data.sort_order,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  }
}

export async function removeTask(userId: string, id: string): Promise<void> {
  const { error } = await supabase.from('tasks').delete().eq('id', id).eq('user_id', userId)
  if (error) throw new Error(error.message)
}

export async function upsertNote(
  userId: string,
  n: Note,
  previousType?: 'note' | 'journal',
): Promise<Note> {
  const id = isUuid(n.id) ? n.id : newUuid()

  // If user switched an existing record between 'note' and 'journal', remove from old table
  if (previousType && previousType !== n.type) {
    const oldTable = previousType === 'journal' ? 'journal_entries' : 'notes'
    await supabase.from(oldTable).delete().eq('id', id).eq('user_id', userId)
  }

  if (n.type === 'journal') {
    const { data, error } = await supabase
      .from('journal_entries')
      .upsert(
        {
          id,
          user_id: userId,
          title: n.title,
          entry_date: n.date,
          content: n.content,
          plain_text: n.plainText,
          folder: n.folder,
          tags: n.tags,
          pinned: n.pinned,
          mood: n.mood ?? null,
          accomplished: n.reflection?.accomplished ?? '',
          learned: n.reflection?.learned ?? '',
          improve: n.reflection?.improve ?? '',
          grateful: n.reflection?.grateful ?? '',
          tomorrow_focus: n.reflection?.tomorrowFocus ?? '',
        },
        { onConflict: 'id' },
      )
      .select()
      .single()
    if (error) throw new Error(error.message)
    return {
      id: data.id,
      title: data.title,
      content: data.content ?? '',
      plainText: data.plain_text ?? '',
      type: 'journal',
      date: data.entry_date,
      folder: data.folder,
      tags: Array.isArray(data.tags) ? data.tags : [],
      pinned: data.pinned,
      mood: data.mood ?? undefined,
      reflection: {
        accomplished: data.accomplished ?? '',
        learned: data.learned ?? '',
        improve: data.improve ?? '',
        grateful: data.grateful ?? '',
        tomorrowFocus: data.tomorrow_focus ?? '',
      },
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    }
  }

  const { data, error } = await supabase
    .from('notes')
    .upsert(
      {
        id,
        user_id: userId,
        title: n.title,
        content: n.content,
        plain_text: n.plainText,
        note_date: n.date,
        folder: n.folder,
        tags: n.tags,
        pinned: n.pinned,
      },
      { onConflict: 'id' },
    )
    .select()
    .single()
  if (error) throw new Error(error.message)
  return {
    id: data.id,
    title: data.title,
    content: data.content ?? '',
    plainText: data.plain_text ?? '',
    type: 'note',
    date: data.note_date,
    folder: data.folder,
    tags: Array.isArray(data.tags) ? data.tags : [],
    pinned: data.pinned,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  }
}

export async function removeNote(
  userId: string,
  id: string,
  type: 'note' | 'journal',
): Promise<void> {
  const table = type === 'journal' ? 'journal_entries' : 'notes'
  const { error } = await supabase.from(table).delete().eq('id', id).eq('user_id', userId)
  if (error) throw new Error(error.message)
}

export async function upsertTransaction(userId: string, tx: Transaction): Promise<Transaction> {
  const id = isUuid(tx.id) ? tx.id : newUuid()
  const { data, error } = await supabase
    .from('transactions')
    .upsert(
      {
        id,
        user_id: userId,
        type: tx.type,
        amount: tx.amount,
        category: tx.category,
        description: tx.description,
        transaction_date: tx.date,
        payment_method: tx.paymentMethod ?? null,
        notes: tx.notes ?? null,
      },
      { onConflict: 'id' },
    )
    .select()
    .single()
  if (error) throw new Error(error.message)
  return {
    id: data.id,
    type: data.type,
    amount: Number(data.amount),
    category: data.category,
    description: data.description ?? '',
    date: data.transaction_date,
    paymentMethod: data.payment_method ?? undefined,
    notes: data.notes ?? undefined,
    createdAt: data.created_at,
  }
}

export async function removeTransaction(userId: string, id: string): Promise<void> {
  const { error } = await supabase.from('transactions').delete().eq('id', id).eq('user_id', userId)
  if (error) throw new Error(error.message)
}

export async function upsertBudget(userId: string, b: Budget): Promise<Budget> {
  const { data, error } = await supabase
    .from('budgets')
    .upsert(
      {
        id: isUuid(b.id) ? b.id : newUuid(),
        user_id: userId,
        month: b.month,
        category: b.category,
        limit_amount: b.limitAmount,
      },
      { onConflict: 'user_id,month,category' },
    )
    .select()
    .single()
  if (error) throw new Error(error.message)
  return {
    id: data.id,
    month: data.month,
    category: data.category,
    limitAmount: Number(data.limit_amount),
  }
}

export async function upsertVisionItem(userId: string, item: VisionItem): Promise<VisionItem> {
  const id = isUuid(item.id) ? item.id : newUuid()
  const { data, error } = await supabase
    .from('vision_items')
    .upsert(
      {
        id,
        user_id: userId,
        title: item.title,
        description: item.description,
        category: item.category,
        image_url: item.imageUrl ?? null,
        target_date: item.targetDate ?? null,
        color: item.color,
        why_statement: item.whyStatement,
        pinned: item.pinned,
        achieved: item.achieved,
        sort_order: item.sortOrder,
      },
      { onConflict: 'id' },
    )
    .select()
    .single()
  if (error) throw new Error(error.message)
  return {
    id: data.id,
    title: data.title,
    description: data.description ?? '',
    category: data.category,
    imageUrl: data.image_url ?? undefined,
    targetDate: data.target_date ?? undefined,
    color: data.color,
    whyStatement: data.why_statement ?? '',
    pinned: data.pinned,
    achieved: data.achieved,
    sortOrder: data.sort_order,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  }
}

export async function removeVisionItem(userId: string, id: string): Promise<void> {
  const { error } = await supabase.from('vision_items').delete().eq('id', id).eq('user_id', userId)
  if (error) throw new Error(error.message)
}

export async function upsertCountdown(userId: string, c: CountdownItem): Promise<CountdownItem> {
  const id = isUuid(c.id) ? c.id : newUuid()
  const { data, error } = await supabase
    .from('countdowns')
    .upsert(
      {
        id,
        user_id: userId,
        title: c.title,
        description: c.description,
        category: c.category,
        start_date: c.startDate,
        target_date: c.targetDate,
        target_time: c.targetTime ?? null,
        color: c.color,
        icon: c.icon,
        pinned: c.pinned,
      },
      { onConflict: 'id' },
    )
    .select()
    .single()
  if (error) throw new Error(error.message)
  return {
    id: data.id,
    title: data.title,
    description: data.description ?? '',
    category: data.category,
    startDate: data.start_date,
    targetDate: data.target_date,
    targetTime: normTime(data.target_time),
    color: data.color,
    icon: data.icon,
    pinned: data.pinned,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  }
}

export async function removeCountdown(userId: string, id: string): Promise<void> {
  const { error } = await supabase.from('countdowns').delete().eq('id', id).eq('user_id', userId)
  if (error) throw new Error(error.message)
}

export async function upsertWeeklyReflection(
  userId: string,
  wr: WeeklyReflection,
): Promise<WeeklyReflection> {
  const { data, error } = await supabase
    .from('weekly_reflections')
    .upsert(
      {
        id: isUuid(wr.id) ? wr.id : newUuid(),
        user_id: userId,
        week_start: wr.weekStart,
        week_end: wr.weekEnd,
        wins: wr.wins,
        missed_habits_note: wr.missedHabitsNote,
        lessons: wr.lessons,
        next_week_plan: wr.nextWeekPlan,
        rating: wr.rating ?? null,
        completed: wr.completed,
      },
      { onConflict: 'user_id,week_start' },
    )
    .select()
    .single()
  if (error) throw new Error(error.message)
  return {
    id: data.id,
    weekStart: data.week_start,
    weekEnd: data.week_end,
    wins: data.wins ?? '',
    missedHabitsNote: data.missed_habits_note ?? '',
    lessons: data.lessons ?? '',
    nextWeekPlan: data.next_week_plan ?? '',
    rating: data.rating ?? undefined,
    completed: data.completed,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  }
}

export async function recordAchievementUnlock(
  userId: string,
  badgeKey: string,
): Promise<UserAchievement> {
  const { data, error } = await supabase
    .from('user_achievements')
    .upsert(
      {
        id: newUuid(),
        user_id: userId,
        badge_key: badgeKey,
      },
      { onConflict: 'user_id,badge_key', ignoreDuplicates: false },
    )
    .select()
    .single()
  if (error) throw new Error(error.message)
  return {
    id: data.id,
    badgeKey: data.badge_key,
    unlockedAt: data.unlocked_at,
  }
}

export async function upsertNutritionItem(
  userId: string,
  item: NutritionItem,
): Promise<NutritionItem> {
  const { data, error } = await supabase
    .from('nutrition_items')
    .upsert(
      {
        id: isUuid(item.id) ? item.id : newUuid(),
        user_id: userId,
        name: item.name.trim(),
        category: item.category,
        default_quantity: item.defaultQuantity ?? '',
        sort_order: item.sortOrder ?? 0,
        active: item.active,
      },
      { onConflict: 'id' },
    )
    .select()
    .single()
  if (error) throw new Error(error.message)
  return {
    id: data.id,
    name: data.name,
    category: data.category,
    defaultQuantity: data.default_quantity ?? '',
    sortOrder: data.sort_order ?? 0,
    active: Boolean(data.active),
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  }
}

export async function removeNutritionItem(userId: string, id: string): Promise<void> {
  const { error } = await supabase
    .from('nutrition_items')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
  if (error) throw new Error(error.message)
}

export async function upsertNutritionLog(
  userId: string,
  log: NutritionLog,
): Promise<NutritionLog> {
  const payload = {
    id: isUuid(log.id) ? log.id : newUuid(),
    user_id: userId,
    item_id: isUuid(log.itemId) ? log.itemId : null,
    log_date: log.logDate,
    meal_type: log.mealType,
    food_name: log.foodName.trim(),
    quantity: log.quantity ?? '',
    protein_grams: log.proteinGrams ?? null,
    completed: log.completed,
    notes: log.notes ?? '',
  }

  let data
  let error

  if (payload.item_id) {
    // Upsert by unique checklist item + date to prevent duplicate daily rows
    const existingRes = await supabase
      .from('nutrition_logs')
      .select('id')
      .eq('user_id', userId)
      .eq('item_id', payload.item_id)
      .eq('log_date', payload.log_date)
      .maybeSingle()

    if (existingRes.data?.id) {
      const upd = await supabase
        .from('nutrition_logs')
        .update({
          meal_type: payload.meal_type,
          food_name: payload.food_name,
          quantity: payload.quantity,
          protein_grams: payload.protein_grams,
          completed: payload.completed,
          notes: payload.notes,
        })
        .eq('id', existingRes.data.id)
        .eq('user_id', userId)
        .select()
        .single()
      data = upd.data
      error = upd.error
    } else {
      const ins = await supabase
        .from('nutrition_logs')
        .insert(payload)
        .select()
        .single()
      data = ins.data
      error = ins.error
    }
  } else {
    const res = await supabase
      .from('nutrition_logs')
      .upsert(payload, { onConflict: 'id' })
      .select()
      .single()
    data = res.data
    error = res.error
  }

  if (error || !data) throw new Error(error?.message || 'Failed to save nutrition log')
  return {
    id: data.id,
    itemId: data.item_id ?? undefined,
    logDate: data.log_date,
    mealType: data.meal_type,
    foodName: data.food_name,
    quantity: data.quantity ?? '',
    proteinGrams: data.protein_grams !== null && data.protein_grams !== undefined ? Number(data.protein_grams) : undefined,
    completed: Boolean(data.completed),
    notes: data.notes ?? '',
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  }
}

export async function removeNutritionLog(userId: string, id: string): Promise<void> {
  const { error } = await supabase
    .from('nutrition_logs')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
  if (error) throw new Error(error.message)
}

export async function upsertDailyProgressLog(
  userId: string,
  entry: DailyProgressLog,
): Promise<DailyProgressLog> {
  const { data, error } = await supabase
    .from('daily_progress_logs')
    .upsert(
      {
        id: isUuid(entry.id) ? entry.id : newUuid(),
        user_id: userId,
        log_date: entry.logDate,
        wake_up_time: entry.wakeUpTime ?? null,
        bed_time: entry.bedTime ?? null,
        sleep_hours: entry.sleepHours ?? null,
        deepwork_sessions: entry.deepworkSessions ?? null,
        study_hours: entry.studyHours ?? null,
        track_distance_km: entry.trackDistanceKm ?? null,
        protein_intake_g: entry.proteinIntakeG ?? null,
        steps: entry.steps ?? null,
        elastic_study: entry.elasticStudy ?? null,
        elastic_activity: entry.elasticActivity ?? null,
        elastic_diet: entry.elasticDiet ?? null,
        elastic_sleep: entry.elasticSleep ?? null,
        notes: entry.notes ?? '',
      },
      { onConflict: 'user_id,log_date' },
    )
    .select()
    .single()
  if (error) throw new Error(error.message)
  return {
    id: data.id,
    logDate: data.log_date,
    wakeUpTime: normTime(data.wake_up_time),
    bedTime: normTime(data.bed_time),
    sleepHours: data.sleep_hours !== null && data.sleep_hours !== undefined ? Number(data.sleep_hours) : undefined,
    deepworkSessions: data.deepwork_sessions !== null && data.deepwork_sessions !== undefined ? Number(data.deepwork_sessions) : undefined,
    studyHours: data.study_hours !== null && data.study_hours !== undefined ? Number(data.study_hours) : undefined,
    trackDistanceKm: data.track_distance_km !== null && data.track_distance_km !== undefined ? Number(data.track_distance_km) : undefined,
    proteinIntakeG: data.protein_intake_g !== null && data.protein_intake_g !== undefined ? Number(data.protein_intake_g) : undefined,
    steps: data.steps !== null && data.steps !== undefined ? Number(data.steps) : undefined,
    elasticStudy: data.elastic_study ?? undefined,
    elasticActivity: data.elastic_activity ?? undefined,
    elasticDiet: data.elastic_diet ?? undefined,
    elasticSleep: data.elastic_sleep ?? undefined,
    notes: data.notes ?? '',
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  }
}

export async function removeDailyProgressLog(userId: string, id: string): Promise<void> {
  const { error } = await supabase
    .from('daily_progress_logs')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
  if (error) throw new Error(error.message)
}

export async function clearAllCloudDataForUser(userId: string): Promise<void> {
  // Delete child tables / dependent tables safely scoped strictly to userId
  const tables = [
    'habit_entries',
    'goal_milestones',
    'subtasks',
    'reminders',
    'events',
    'birthdays',
    'habits',
    'goals',
    'tasks',
    'notes',
    'journal_entries',
    'transactions',
    'budgets',
  ]
  for (const tbl of tables) {
    const { error } = await supabase.from(tbl).delete().eq('user_id', userId)
    if (error) throw new Error(error.message)
  }
  // Optional Phase 3 & Phase 4 tables
  for (const tbl of [
    'vision_items',
    'countdowns',
    'weekly_reflections',
    'user_achievements',
    'nutrition_logs',
    'nutrition_items',
    'daily_progress_logs',
  ]) {
    await supabase.from(tbl).delete().eq('user_id', userId)
  }
}
