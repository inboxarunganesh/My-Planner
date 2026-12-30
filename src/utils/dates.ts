import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  differenceInCalendarDays,
  format,
  isAfter,
  isBefore,
  parseISO,
} from 'date-fns'
import type { Birthday, CalendarEvent, DateFormatOption } from '../types/models'

/**
 * Returns YYYY-MM-DD string in the requested IANA timezone (default Asia/Kolkata).
 */
export function getTodayISO(timezone = 'Asia/Kolkata'): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date())
    const y = parts.find((p) => p.type === 'year')?.value ?? '2027'
    const m = parts.find((p) => p.type === 'month')?.value ?? '01'
    const d = parts.find((p) => p.type === 'day')?.value ?? '01'
    return `${y}-${m}-${d}`
  } catch {
    return format(new Date(), 'yyyy-MM-dd')
  }
}

export function getGreeting(timezone = 'Asia/Kolkata'): string {
  try {
    const hourStr = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      hour12: false,
    }).format(new Date())
    const hour = Number.parseInt(hourStr, 10)
    if (hour < 5) return 'Quiet night'
    if (hour < 12) return 'Good morning'
    if (hour < 17) return 'Good afternoon'
    if (hour < 21) return 'Good evening'
    return 'Good night'
  } catch {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 17) return 'Good afternoon'
    return 'Good evening'
  }
}

export function getClockString(
  now: Date,
  timezone = 'Asia/Kolkata',
  timeFormat: '12h' | '24h' = '12h',
): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: timeFormat === '12h',
    }).format(now)
  } catch {
    return format(now, timeFormat === '12h' ? 'hh:mm:ss a' : 'HH:mm:ss')
  }
}

export function formatTimeDisplay(
  time?: string,
  timeFormat: '12h' | '24h' = '12h',
): string {
  if (!time) return ''
  const [hStr, mStr] = time.split(':')
  const h = Number.parseInt(hStr, 10)
  const m = Number.parseInt(mStr ?? '0', 10)
  if (Number.isNaN(h)) return time
  if (timeFormat === '24h') {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
  }
  const period = h >= 12 ? 'PM' : 'AM'
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`
}

export function formatDateDisplay(
  iso: string,
  dateFormat: DateFormatOption = 'DD MMM YYYY',
): string {
  if (!iso) return ''
  try {
    const d = parseISO(iso)
    switch (dateFormat) {
      case 'MMM DD, YYYY':
        return format(d, 'MMM dd, yyyy')
      case 'DD/MM/YYYY':
        return format(d, 'dd/MM/yyyy')
      case 'YYYY-MM-DD':
        return format(d, 'yyyy-MM-dd')
      default:
        return format(d, 'dd MMM yyyy')
    }
  } catch {
    return iso
  }
}

export function formatLongDate(iso: string): string {
  try {
    return format(parseISO(iso), 'EEEE, MMMM d, yyyy')
  } catch {
    return iso
  }
}

export function getMonthKey(iso: string): string {
  return iso.slice(0, 7)
}

export interface AnnualProgressInfo {
  year: number
  status: 'upcoming' | 'active' | 'completed'
  percent: number
  daysElapsed: number
  daysRemaining: number
  totalDays: number
  daysUntilStart: number
  currentDayOfYear: number
}

export function get2027Progress(todayISO: string): AnnualProgressInfo {
  const start = parseISO('2027-01-01')
  const end = parseISO('2027-12-31')
  const today = parseISO(todayISO)
  const totalDays = 365

  if (isBefore(today, start)) {
    const daysUntilStart = differenceInCalendarDays(start, today)
    return {
      year: 2027,
      status: 'upcoming',
      percent: 0,
      daysElapsed: 0,
      daysRemaining: totalDays,
      totalDays,
      daysUntilStart,
      currentDayOfYear: 0,
    }
  }

  if (isAfter(today, end)) {
    return {
      year: 2027,
      status: 'completed',
      percent: 100,
      daysElapsed: totalDays,
      daysRemaining: 0,
      totalDays,
      daysUntilStart: 0,
      currentDayOfYear: totalDays,
    }
  }

  const daysElapsed = differenceInCalendarDays(today, start) + 1
  const daysRemaining = totalDays - daysElapsed
  const percent = Number(((daysElapsed / totalDays) * 100).toFixed(1))

  return {
    year: 2027,
    status: 'active',
    percent,
    daysElapsed,
    daysRemaining,
    totalDays,
    daysUntilStart: 0,
    currentDayOfYear: daysElapsed,
  }
}

export interface BirthdayComputed {
  birthday: Birthday
  nextDateISO: string
  daysUntil: number
  turningAge: number
  currentAge: number
  isToday: boolean
}

export function computeBirthdayInfo(birthday: Birthday, todayISO: string): BirthdayComputed {
  const today = parseISO(todayISO)
  const birth = parseISO(birthday.birthDate)
  const birthMonth = birth.getMonth()
  const birthDay = birth.getDate()

  const buildCandidate = (year: number): Date => {
    // Handle Feb 29 on non-leap years safely as Feb 28
    const candidate = new Date(year, birthMonth, birthDay)
    if (candidate.getMonth() !== birthMonth) {
      return new Date(year, birthMonth, 28)
    }
    return candidate
  }

  let next = buildCandidate(today.getFullYear())
  if (differenceInCalendarDays(next, today) < 0) {
    next = buildCandidate(today.getFullYear() + 1)
  }

  const daysUntil = differenceInCalendarDays(next, today)
  const turningAge = Math.max(0, next.getFullYear() - birth.getFullYear())
  const currentAge = Math.max(0, turningAge - (daysUntil === 0 ? 0 : 1))

  return {
    birthday,
    nextDateISO: format(next, 'yyyy-MM-dd'),
    daysUntil,
    turningAge,
    currentAge,
    isToday: daysUntil === 0,
  }
}

export interface ExpandedEventInstance {
  instanceId: string
  event: CalendarEvent
  occurrenceDate: string // YYYY-MM-DD
  occurrenceEndDate: string // YYYY-MM-DD
  isRecurringInstance: boolean
}

/**
 * Expands calendar events (including daily/weekly/monthly/yearly recurrence)
 * into concrete date instances within [rangeStartISO, rangeEndISO].
 */
export function expandEventsInRange(
  events: CalendarEvent[],
  rangeStartISO: string,
  rangeEndISO: string,
): ExpandedEventInstance[] {
  const rangeStart = parseISO(rangeStartISO)
  const rangeEnd = parseISO(rangeEndISO)
  const results: ExpandedEventInstance[] = []

  for (const ev of events) {
    const evStart = parseISO(ev.startDate)
    const evEnd = parseISO(ev.endDate || ev.startDate)
    const durationDays = Math.max(0, differenceInCalendarDays(evEnd, evStart))
    const recEnd = ev.recurrenceEndDate ? parseISO(ev.recurrenceEndDate) : parseISO('2028-12-31')
    const limitEnd = isBefore(recEnd, rangeEnd) ? recEnd : rangeEnd

    if (ev.recurrence === 'none') {
      if (!isAfter(evStart, rangeEnd) && !isBefore(evEnd, rangeStart)) {
        results.push({
          instanceId: `${ev.id}_${ev.startDate}`,
          event: ev,
          occurrenceDate: ev.startDate,
          occurrenceEndDate: ev.endDate || ev.startDate,
          isRecurringInstance: false,
        })
      }
      continue
    }

    let cursor = evStart
    let guard = 0
    const MAX_OCCURRENCES = 800
    while (!isAfter(cursor, limitEnd) && guard < MAX_OCCURRENCES) {
      const occEnd = addDays(cursor, durationDays)
      if (!isBefore(occEnd, rangeStart) && !isAfter(cursor, rangeEnd)) {
        const dateStr = format(cursor, 'yyyy-MM-dd')
        results.push({
          instanceId: `${ev.id}_${dateStr}`,
          event: ev,
          occurrenceDate: dateStr,
          occurrenceEndDate: format(occEnd, 'yyyy-MM-dd'),
          isRecurringInstance: guard > 0,
        })
      }
      guard += 1
      switch (ev.recurrence) {
        case 'daily':
          cursor = addDays(cursor, 1)
          break
        case 'weekly':
          cursor = addWeeks(cursor, 1)
          break
        case 'monthly':
          cursor = addMonths(cursor, 1)
          break
        case 'yearly':
          cursor = addYears(cursor, 1)
          break
      }
    }
  }

  return results.sort((a, b) => {
    if (a.occurrenceDate !== b.occurrenceDate) {
      return a.occurrenceDate.localeCompare(b.occurrenceDate)
    }
    if (a.event.allDay !== b.event.allDay) return a.event.allDay ? -1 : 1
    return (a.event.startTime ?? '').localeCompare(b.event.startTime ?? '')
  })
}

export function getAllDatesInYear(year = 2027): string[] {
  const start = new Date(year, 0, 1)
  const end = new Date(year, 11, 31)
  const dates: string[] = []
  let cursor = start
  while (!isAfter(cursor, end)) {
    dates.push(format(cursor, 'yyyy-MM-dd'))
    cursor = addDays(cursor, 1)
  }
  return dates
}
