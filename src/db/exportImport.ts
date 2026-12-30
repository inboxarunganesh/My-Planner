import { db } from './database'
import type { BackupPayload, Birthday, CalendarEvent, Goal, Habit, HabitLog, Task, Transaction } from '../types/models'

function downloadBlob(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

function escapeCSV(val: unknown): string {
  const str = String(val ?? '')
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

function escapeICS(val: string): string {
  return (val || '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;')
}

export async function exportAllDataAsJSON(): Promise<void> {
  const [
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
    settings,
  ] = await Promise.all([
    db.categories.toArray(),
    db.events.toArray(),
    db.birthdays.toArray(),
    db.reminders.toArray(),
    db.habits.toArray(),
    db.habitLogs.toArray(),
    db.goals.toArray(),
    db.tasks.toArray(),
    db.notes.toArray(),
    db.transactions.toArray(),
    db.budgets.toArray(),
    db.settings.toArray(),
  ])

  const payload: BackupPayload = {
    app: 'My 2027',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    data: {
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
      settings,
    },
  }

  const stamp = new Date().toISOString().slice(0, 10)
  downloadBlob(JSON.stringify(payload, null, 2), `my-2027-backup-${stamp}.json`, 'application/json')
}

export async function importDataFromJSON(
  file: File,
  mode: 'replace' | 'merge' = 'replace',
): Promise<{ importedRecords: number }> {
  const text = await file.text()
  const parsed = JSON.parse(text) as Partial<BackupPayload>
  if (!parsed || typeof parsed !== 'object' || !parsed.data || typeof parsed.data !== 'object') {
    throw new Error('Invalid backup file format. Expected a My 2027 JSON export.')
  }

  const d = parsed.data
  let count = 0

  await db.transaction(
    'rw',
    [
      db.categories,
      db.events,
      db.birthdays,
      db.reminders,
      db.habits,
      db.habitLogs,
      db.goals,
      db.tasks,
      db.notes,
      db.transactions,
      db.budgets,
      db.settings,
    ],
    async () => {
      if (mode === 'replace') {
        await Promise.all([
          db.categories.clear(),
          db.events.clear(),
          db.birthdays.clear(),
          db.reminders.clear(),
          db.habits.clear(),
          db.habitLogs.clear(),
          db.goals.clear(),
          db.tasks.clear(),
          db.notes.clear(),
          db.transactions.clear(),
          db.budgets.clear(),
          db.settings.clear(),
        ])
      }

      if (Array.isArray(d.categories)) { await db.categories.bulkPut(d.categories); count += d.categories.length }
      if (Array.isArray(d.events)) { await db.events.bulkPut(d.events); count += d.events.length }
      if (Array.isArray(d.birthdays)) { await db.birthdays.bulkPut(d.birthdays); count += d.birthdays.length }
      if (Array.isArray(d.reminders)) { await db.reminders.bulkPut(d.reminders); count += d.reminders.length }
      if (Array.isArray(d.habits)) { await db.habits.bulkPut(d.habits); count += d.habits.length }
      if (Array.isArray(d.habitLogs)) { await db.habitLogs.bulkPut(d.habitLogs); count += d.habitLogs.length }
      if (Array.isArray(d.goals)) { await db.goals.bulkPut(d.goals); count += d.goals.length }
      if (Array.isArray(d.tasks)) { await db.tasks.bulkPut(d.tasks); count += d.tasks.length }
      if (Array.isArray(d.notes)) { await db.notes.bulkPut(d.notes); count += d.notes.length }
      if (Array.isArray(d.transactions)) { await db.transactions.bulkPut(d.transactions); count += d.transactions.length }
      if (Array.isArray(d.budgets)) { await db.budgets.bulkPut(d.budgets); count += d.budgets.length }
      if (Array.isArray(d.settings)) { await db.settings.bulkPut(d.settings); count += d.settings.length }
    },
  )

  return { importedRecords: count }
}

function toICSDate(isoDate: string): string {
  return isoDate.replace(/-/g, '')
}

function toICSDateTime(isoDate: string, time = '09:00'): string {
  return `${isoDate.replace(/-/g, '')}T${time.replace(/:/g, '')}00`
}

export function exportCalendarAsICS(events: CalendarEvent[], birthdays: Birthday[] = []): void {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//My 2027//Personal Life Planner//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:My 2027 Planner',
    'X-WR-TIMEZONE:Asia/Kolkata',
  ]

  const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'

  for (const ev of events) {
    lines.push('BEGIN:VEVENT')
    lines.push(`UID:${ev.id}@my2027.local`)
    lines.push(`DTSTAMP:${stamp}`)
    if (ev.allDay || !ev.startTime) {
      lines.push(`DTSTART;VALUE=DATE:${toICSDate(ev.startDate)}`)
      lines.push(`DTEND;VALUE=DATE:${toICSDate(ev.endDate || ev.startDate)}`)
    } else {
      lines.push(`DTSTART:${toICSDateTime(ev.startDate, ev.startTime)}`)
      lines.push(`DTEND:${toICSDateTime(ev.endDate || ev.startDate, ev.endTime || ev.startTime)}`)
    }
    lines.push(`SUMMARY:${escapeICS(ev.title)}`)
    if (ev.description) lines.push(`DESCRIPTION:${escapeICS(ev.description)}`)
    if (ev.location) lines.push(`LOCATION:${escapeICS(ev.location)}`)
    if (ev.recurrence && ev.recurrence !== 'none') {
      lines.push(`RRULE:FREQ=${ev.recurrence.toUpperCase()}`)
    }
    lines.push('END:VEVENT')
  }

  for (const b of birthdays) {
    lines.push('BEGIN:VEVENT')
    lines.push(`UID:bday-${b.id}@my2027.local`)
    lines.push(`DTSTAMP:${stamp}`)
    lines.push(`DTSTART;VALUE=DATE:${toICSDate(b.birthDate)}`)
    lines.push(`SUMMARY:${escapeICS(`${b.name}'s Birthday (${b.relationship})`)}`)
    if (b.notes) lines.push(`DESCRIPTION:${escapeICS(b.notes)}`)
    lines.push('RRULE:FREQ=YEARLY')
    lines.push('END:VEVENT')
  }

  lines.push('END:VCALENDAR')
  downloadBlob(lines.join('\r\n'), 'my-2027-calendar.ics', 'text/calendar;charset=utf-8')
}

export function exportTasksCSV(tasks: Task[]): void {
  const header = ['Title', 'Status', 'Priority', 'Due Date', 'Due Time', 'Tags', 'Subtasks Done', 'Subtasks Total', 'Description']
  const rows = tasks.map((t) => [
    t.title,
    t.status,
    t.priority,
    t.dueDate ?? '',
    t.dueTime ?? '',
    t.tags.join('; '),
    t.subtasks.filter((s) => s.completed).length,
    t.subtasks.length,
    t.description,
  ])
  const csv = [header, ...rows].map((r) => r.map(escapeCSV).join(',')).join('\n')
  downloadBlob(csv, 'my-2027-tasks.csv', 'text/csv;charset=utf-8')
}

export function exportHabitsCSV(habits: Habit[], logs: HabitLog[]): void {
  const header = ['Habit', 'Frequency', 'Date', 'Status', 'Value', 'Unit', 'Note']
  const habitMap = new Map(habits.map((h) => [h.id, h]))
  const rows = logs
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((l) => {
      const h = habitMap.get(l.habitId)
      return [h?.name ?? l.habitId, h?.frequency ?? '', l.date, l.status, l.value ?? '', h?.targetUnit ?? '', l.note ?? '']
    })
  const csv = [header, ...rows].map((r) => r.map(escapeCSV).join(',')).join('\n')
  downloadBlob(csv, 'my-2027-habits.csv', 'text/csv;charset=utf-8')
}

export function exportTransactionsCSV(txs: Transaction[]): void {
  const header = ['Date', 'Type', 'Category', 'Description', 'Amount', 'Payment Method', 'Notes']
  const rows = txs
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((t) => [t.date, t.type, t.category, t.description, t.amount, t.paymentMethod ?? '', t.notes ?? ''])
  const csv = [header, ...rows].map((r) => r.map(escapeCSV).join(',')).join('\n')
  downloadBlob(csv, 'my-2027-finance.csv', 'text/csv;charset=utf-8')
}

export function exportGoalsCSV(goals: Goal[]): void {
  const header = ['Title', 'Period', 'Category', 'Status', 'Priority', 'Progress %', 'Start Date', 'Target Date', 'Milestones Done', 'Total Milestones']
  const rows = goals.map((g) => [
    g.title,
    g.period,
    g.category,
    g.status,
    g.priority,
    g.progress,
    g.startDate,
    g.targetDate,
    g.milestones.filter((m) => m.completed).length,
    g.milestones.length,
  ])
  const csv = [header, ...rows].map((r) => r.map(escapeCSV).join(',')).join('\n')
  downloadBlob(csv, 'my-2027-goals.csv', 'text/csv;charset=utf-8')
}

export function exportEventsCSV(events: CalendarEvent[]): void {
  const header = ['Title', 'Start Date', 'End Date', 'Start Time', 'End Time', 'All Day', 'Priority', 'Recurrence', 'Location', 'Description']
  const rows = events.map((e) => [
    e.title,
    e.startDate,
    e.endDate,
    e.startTime ?? '',
    e.endTime ?? '',
    e.allDay ? 'Yes' : 'No',
    e.priority,
    e.recurrence,
    e.location ?? '',
    e.description,
  ])
  const csv = [header, ...rows].map((r) => r.map(escapeCSV).join(',')).join('\n')
  downloadBlob(csv, 'my-2027-events.csv', 'text/csv;charset=utf-8')
}
