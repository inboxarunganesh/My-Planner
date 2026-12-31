import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from 'date-fns'
import {
  Bell,
  Cake,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  List,
  MapPin,
  Plus,
  Repeat,
  Search,
  Trash2,
  Upload,
} from 'lucide-react'
import { newUuid } from '../db/supabaseRepository'
import { usePlannerData } from '../context/DataContext'
import { exportCalendarAsICS } from '../db/exportImport'
import { useApp } from '../context/AppContext'
import type {
  Birthday,
  CalendarEvent,
  Priority,
  Recurrence,
  Reminder,
  ReminderType,
} from '../types/models'
import {
  computeBirthdayInfo,
  expandEventsInRange,
  formatDateDisplay,
  formatTimeDisplay,
} from '../utils/dates'
import { EmptyState, PageTransition, PriorityBadge } from '../components/ui/MotionPrimitives'
import { Modal } from '../components/ui/Modal'
import { cn } from '../utils/cn'

type MainTab = 'calendar' | 'birthdays' | 'reminders'
type CalView = 'year' | 'month' | 'week' | 'day' | 'agenda'

const WEEKDAYS_MON = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const WEEKDAYS_SUN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const COLOR_SWATCHES = ['#2563EB', '#0F766E', '#0284C7', '#10B981', '#F59E0B', '#059669', '#EC4899', '#EF4444', '#475569']

export function CalendarPage() {
  const { settings, todayISO, toast, confirm } = useApp()
  const [searchParams, setSearchParams] = useSearchParams()
  const initialTab = (searchParams.get('tab') as MainTab) || 'calendar'
  const [activeTab, setActiveTab] = useState<MainTab>(
    ['calendar', 'birthdays', 'reminders'].includes(initialTab) ? initialTab : 'calendar',
  )
  const [view, setView] = useState<CalView>('month')
  // Default focus date to Jan 2027 if we're in 2026 so the 2027 calendar immediately shines, otherwise today
  const [focusDateISO, setFocusDateISO] = useState<string>(() =>
    todayISO < '2027-01-01' ? '2027-01-01' : todayISO,
  )
  const [selectedDayISO, setSelectedDayISO] = useState<string>(todayISO)
  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [dragEventId, setDragEventId] = useState<string | null>(null)
  const [reminderFilter, setReminderFilter] = useState<'all' | 'overdue' | 'upcoming' | 'completed'>('all')

  useEffect(() => {
    const t = searchParams.get('tab') as MainTab | null
    if (t && ['calendar', 'birthdays', 'reminders'].includes(t)) {
      setActiveTab(t)
    }
  }, [searchParams])

  const switchTab = (tab: MainTab) => {
    setActiveTab(tab)
    setSearchParams(tab === 'calendar' ? {} : { tab })
  }

  const data = usePlannerData()
  const events = data.events
  const birthdays = data.birthdays
  const reminders = data.reminders
  const categories = data.categories

  // Event modal state
  const [eventModalOpen, setEventModalOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null)
  const [evForm, setEvForm] = useState({
    title: '',
    description: '',
    notes: '',
    startDate: todayISO,
    endDate: todayISO,
    startTime: '09:00',
    endTime: '10:00',
    allDay: false,
    categoryId: '',
    color: '#2563EB',
    priority: 'medium' as Priority,
    recurrence: 'none' as Recurrence,
    recurrenceEndDate: '2027-12-31',
    location: '',
  })

  // Birthday modal state
  const [bdayModalOpen, setBdayModalOpen] = useState(false)
  const [editingBday, setEditingBday] = useState<Birthday | null>(null)
  const [bdForm, setBdForm] = useState({
    name: '',
    birthDate: '1998-01-15',
    relationship: 'Friend',
    photoUrl: '',
    notes: '',
    reminderDaysBefore: 7,
  })

  // Reminder modal state
  const [remModalOpen, setRemModalOpen] = useState(false)
  const [editingRem, setEditingRem] = useState<Reminder | null>(null)
  const [remForm, setRemForm] = useState({
    title: '',
    description: '',
    dueDate: todayISO,
    dueTime: '09:00',
    type: 'personal' as ReminderType,
    recurrence: 'none' as Recurrence,
    priority: 'medium' as Priority,
    notify: true,
  })

  const focusDate = parseISO(focusDateISO)
  const weekStartsOn = settings.weekStartsOn
  const weekdayLabels = weekStartsOn === 1 ? WEEKDAYS_MON : WEEKDAYS_SUN

  // Filter events
  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return events.filter((ev) => {
      if (categoryFilter !== 'all' && ev.categoryId !== categoryFilter) return false
      if (q && !ev.title.toLowerCase().includes(q) && !ev.description.toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  }, [events, categoryFilter, searchQuery])

  // Expanded instances for active view
  const viewRange = useMemo(() => {
    if (view === 'year') {
      const y = focusDate.getFullYear()
      return { start: `${y}-01-01`, end: `${y}-12-31` }
    }
    if (view === 'month') {
      const s = startOfWeek(startOfMonth(focusDate), { weekStartsOn })
      const e = endOfWeek(endOfMonth(focusDate), { weekStartsOn })
      return { start: format(s, 'yyyy-MM-dd'), end: format(e, 'yyyy-MM-dd') }
    }
    if (view === 'week') {
      const s = startOfWeek(focusDate, { weekStartsOn })
      const e = endOfWeek(focusDate, { weekStartsOn })
      return { start: format(s, 'yyyy-MM-dd'), end: format(e, 'yyyy-MM-dd') }
    }
    if (view === 'day') {
      return { start: focusDateISO, end: focusDateISO }
    }
    return { start: '2026-12-01', end: '2027-12-31' }
  }, [view, focusDate, focusDateISO, weekStartsOn])

  const expandedEvents = useMemo(
    () => expandEventsInRange(filteredEvents, viewRange.start, viewRange.end),
    [filteredEvents, viewRange],
  )

  const birthdayByMonthDay = useMemo(() => {
    const map = new Map<string, Birthday[]>()
    for (const b of birthdays) {
      const md = b.birthDate.slice(5) // MM-DD
      const list = map.get(md) ?? []
      list.push(b)
      map.set(md, list)
    }
    return map
  }, [birthdays])

  const computedBirthdays = useMemo(
    () => birthdays.map((b) => computeBirthdayInfo(b, todayISO)).sort((a, b) => a.daysUntil - b.daysUntil),
    [birthdays, todayISO],
  )

  const filteredReminders = useMemo(() => {
    const list = reminders.filter((r) => {
      if (reminderFilter === 'completed') return r.completed
      if (reminderFilter === 'overdue') return !r.completed && r.dueDate < todayISO
      if (reminderFilter === 'upcoming') return !r.completed && r.dueDate >= todayISO
      return true
    })
    return list.sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  }, [reminders, reminderFilter, todayISO])

  // Event CRUD
  function openNewEvent(dateISO?: string) {
    const d = dateISO ?? selectedDayISO ?? todayISO
    const defaultCat = categories[0]
    setEditingEvent(null)
    setEvForm({
      title: '',
      description: '',
      notes: '',
      startDate: d,
      endDate: d,
      startTime: '09:00',
      endTime: '10:00',
      allDay: false,
      categoryId: defaultCat?.id ?? '',
      color: defaultCat?.color ?? '#2563EB',
      priority: 'medium',
      recurrence: 'none',
      recurrenceEndDate: '2027-12-31',
      location: '',
    })
    setEventModalOpen(true)
  }

  function openEditEvent(ev: CalendarEvent) {
    setEditingEvent(ev)
    setEvForm({
      title: ev.title,
      description: ev.description,
      notes: ev.notes ?? '',
      startDate: ev.startDate,
      endDate: ev.endDate,
      startTime: ev.startTime ?? '09:00',
      endTime: ev.endTime ?? '10:00',
      allDay: ev.allDay,
      categoryId: ev.categoryId,
      color: ev.color,
      priority: ev.priority,
      recurrence: ev.recurrence,
      recurrenceEndDate: ev.recurrenceEndDate ?? '2027-12-31',
      location: ev.location ?? '',
    })
    setEventModalOpen(true)
  }

  async function saveEvent() {
    if (!evForm.title.trim()) return
    const nowIso = new Date().toISOString()
    const payload: CalendarEvent = {
      id: editingEvent?.id ?? newUuid(),
      title: evForm.title.trim(),
      description: evForm.description.trim(),
      notes: evForm.notes.trim(),
      startDate: evForm.startDate,
      endDate: evForm.endDate < evForm.startDate ? evForm.startDate : evForm.endDate,
      startTime: evForm.allDay ? undefined : evForm.startTime,
      endTime: evForm.allDay ? undefined : evForm.endTime,
      allDay: evForm.allDay,
      categoryId: evForm.categoryId,
      color: evForm.color,
      priority: evForm.priority,
      recurrence: evForm.recurrence,
      recurrenceEndDate: evForm.recurrence !== 'none' ? evForm.recurrenceEndDate : undefined,
      location: evForm.location.trim(),
      createdAt: editingEvent?.createdAt ?? nowIso,
      updatedAt: nowIso,
    }
    try {
      await data.saveEvent(payload)
      setEventModalOpen(false)
      toast(editingEvent ? 'Event updated' : 'Event created')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save event', 'error')
    }
  }

  async function deleteEvent(ev: CalendarEvent) {
    const ok = await confirm({
      title: 'Delete event?',
      description: `Are you sure you want to permanently delete "${ev.title}"?`,
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!ok) return
    try {
      await data.deleteEvent(ev.id)
      setEventModalOpen(false)
      toast('Event deleted', 'info')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete event', 'error')
    }
  }

  // Drag-and-drop move event to new date
  async function handleDropEventOnDate(targetISO: string) {
    if (!dragEventId) return
    const ev = events.find((x) => x.id === dragEventId)
    setDragEventId(null)
    if (!ev || ev.startDate === targetISO) return
    const start = parseISO(ev.startDate)
    const end = parseISO(ev.endDate || ev.startDate)
    const span = Math.max(0, Math.round((end.getTime() - start.getTime()) / 86400000))
    const newEnd = format(addDays(parseISO(targetISO), span), 'yyyy-MM-dd')
    try {
      await data.saveEvent({ ...ev, startDate: targetISO, endDate: newEnd })
      toast(`Moved "${ev.title}" to ${formatDateDisplay(targetISO, settings.dateFormat)}`)
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to move event', 'error')
    }
  }

  // Birthday CRUD
  function openNewBirthday() {
    setEditingBday(null)
    setBdForm({
      name: '',
      birthDate: '1998-01-15',
      relationship: 'Friend',
      photoUrl: '',
      notes: '',
      reminderDaysBefore: 7,
    })
    setBdayModalOpen(true)
  }

  function openEditBirthday(b: Birthday) {
    setEditingBday(b)
    setBdForm({
      name: b.name,
      birthDate: b.birthDate,
      relationship: b.relationship,
      photoUrl: b.photoUrl ?? '',
      notes: b.notes ?? '',
      reminderDaysBefore: b.reminderDaysBefore,
    })
    setBdayModalOpen(true)
  }

  function handleBdayPhotoUpload(file?: File) {
    if (!file) return
    if (file.size > 1_200_000) {
      toast('Please choose an image smaller than 1.2 MB', 'error')
      return
    }
    const reader = new FileReader()
    reader.onload = () => setBdForm((f) => ({ ...f, photoUrl: String(reader.result || '') }))
    reader.readAsDataURL(file)
  }

  async function saveBirthday() {
    if (!bdForm.name.trim()) return
    try {
      await data.saveBirthday({
        id: editingBday?.id ?? newUuid(),
        name: bdForm.name.trim(),
        birthDate: bdForm.birthDate,
        relationship: bdForm.relationship.trim() || 'Friend',
        photoUrl: bdForm.photoUrl || undefined,
        notes: bdForm.notes.trim(),
        reminderDaysBefore: Number(bdForm.reminderDaysBefore) || 7,
        createdAt: editingBday?.createdAt ?? new Date().toISOString(),
      })
      setBdayModalOpen(false)
      toast(editingBday ? 'Birthday updated' : 'Birthday saved')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save birthday', 'error')
    }
  }

  async function deleteBirthday(b: Birthday) {
    const ok = await confirm({
      title: 'Delete birthday?',
      description: `Remove ${b.name}'s birthday from your calendar?`,
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!ok) return
    try {
      await data.deleteBirthday(b.id)
      toast('Birthday removed', 'info')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete birthday', 'error')
    }
  }

  // Reminder CRUD
  function openNewReminder() {
    setEditingRem(null)
    setRemForm({
      title: '',
      description: '',
      dueDate: todayISO,
      dueTime: '09:00',
      type: 'personal',
      recurrence: 'none',
      priority: 'medium',
      notify: true,
    })
    setRemModalOpen(true)
  }

  function openEditReminder(r: Reminder) {
    setEditingRem(r)
    setRemForm({
      title: r.title,
      description: r.description ?? '',
      dueDate: r.dueDate,
      dueTime: r.dueTime ?? '09:00',
      type: r.type,
      recurrence: r.recurrence,
      priority: r.priority,
      notify: r.notify,
    })
    setRemModalOpen(true)
  }

  async function saveReminder() {
    if (!remForm.title.trim()) return
    try {
      await data.saveReminder({
        id: editingRem?.id ?? newUuid(),
        title: remForm.title.trim(),
        description: remForm.description.trim(),
        dueDate: remForm.dueDate,
        dueTime: remForm.dueTime || undefined,
        type: remForm.type,
        recurrence: remForm.recurrence,
        completed: editingRem?.completed ?? false,
        completedAt: editingRem?.completedAt,
        priority: remForm.priority,
        notify: remForm.notify,
        createdAt: editingRem?.createdAt ?? new Date().toISOString(),
      })
      setRemModalOpen(false)
      toast(editingRem ? 'Reminder updated' : 'Reminder created')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save reminder', 'error')
    }
  }

  async function deleteReminder(r: Reminder) {
    const ok = await confirm({
      title: 'Delete reminder?',
      description: `Permanently delete "${r.title}"?`,
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!ok) return
    try {
      await data.deleteReminder(r.id)
      toast('Reminder deleted', 'info')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete reminder', 'error')
    }
  }

  function navigatePeriod(dir: -1 | 1) {
    if (view === 'year') {
      setFocusDateISO(`${focusDate.getFullYear() + dir}-01-01`)
    } else if (view === 'month') {
      setFocusDateISO(format(dir === 1 ? addMonths(focusDate, 1) : subMonths(focusDate, 1), 'yyyy-MM-dd'))
    } else if (view === 'week') {
      setFocusDateISO(format(dir === 1 ? addWeeks(focusDate, 1) : subWeeks(focusDate, 1), 'yyyy-MM-dd'))
    } else {
      setFocusDateISO(format(addDays(focusDate, dir), 'yyyy-MM-dd'))
    }
  }

  const periodHeading =
    view === 'year'
      ? `${focusDate.getFullYear()}`
      : view === 'month'
        ? format(focusDate, 'MMMM yyyy')
        : view === 'week'
          ? `${format(startOfWeek(focusDate, { weekStartsOn }), 'dd MMM')} – ${format(
              endOfWeek(focusDate, { weekStartsOn }),
              'dd MMM yyyy',
            )}`
          : view === 'day'
            ? format(focusDate, 'EEEE, dd MMMM yyyy')
            : '2027 Agenda'

  // Build month grid cells
  const monthDays = useMemo(() => {
    const s = startOfWeek(startOfMonth(focusDate), { weekStartsOn })
    const e = endOfWeek(endOfMonth(focusDate), { weekStartsOn })
    const out: Date[] = []
    let cursor = s
    while (cursor <= e) {
      out.push(cursor)
      cursor = addDays(cursor, 1)
    }
    return out
  }, [focusDate, weekStartsOn])

  const weekDays = useMemo(() => {
    const s = startOfWeek(focusDate, { weekStartsOn })
    return Array.from({ length: 7 }, (_, i) => addDays(s, i))
  }, [focusDate, weekStartsOn])

  return (
    <PageTransition>
      {/* Top Bar with Sub-Tabs & Primary Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 rounded-xl bg-surface-muted border border-border-subtle self-start">
          {[
            { id: 'calendar' as const, label: 'Calendar', icon: CalendarIcon },
            { id: 'birthdays' as const, label: `Birthdays (${birthdays.length})`, icon: Cake },
            {
              id: 'reminders' as const,
              label: `Reminders (${reminders.filter((r) => !r.completed).length})`,
              icon: Bell,
            },
          ].map((t) => {
            const Icon = t.icon
            const active = activeTab === t.id
            return (
              <button
                key={t.id}
                onClick={() => switchTab(t.id)}
                className={cn(
                  'flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all',
                  active
                    ? 'bg-surface text-text-primary shadow-xs'
                    : 'text-text-secondary hover:text-text-primary',
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              exportCalendarAsICS(events, birthdays)
              toast('Exported calendar & birthdays as .ics')
            }}
            className="btn-secondary text-xs"
          >
            <Download className="w-3.5 h-3.5" />
            Export ICS
          </button>
          {activeTab === 'calendar' && (
            <button onClick={() => openNewEvent()} className="btn-primary">
              <Plus className="w-4 h-4" />
              New Event
            </button>
          )}
          {activeTab === 'birthdays' && (
            <button onClick={openNewBirthday} className="btn-primary">
              <Plus className="w-4 h-4" />
              Add Birthday
            </button>
          )}
          {activeTab === 'reminders' && (
            <button onClick={openNewReminder} className="btn-primary">
              <Plus className="w-4 h-4" />
              New Reminder
            </button>
          )}
        </div>
      </div>

      {/* ---------------- CALENDAR TAB ---------------- */}
      {activeTab === 'calendar' && (
        <div className="space-y-4">
          {/* Controls Toolbar */}
          <div className="card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => navigatePeriod(-1)}
                  className="p-1.5 rounded-lg hover:bg-surface-muted border border-border-subtle"
                  aria-label="Previous period"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setFocusDateISO('2027-01-01')}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold hover:bg-surface-muted border border-border-subtle"
                >
                  Jan 2027
                </button>
                <button
                  onClick={() => setFocusDateISO(todayISO)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold hover:bg-surface-muted border border-border-subtle"
                >
                  Today
                </button>
                <button
                  onClick={() => navigatePeriod(1)}
                  className="p-1.5 rounded-lg hover:bg-surface-muted border border-border-subtle"
                  aria-label="Next period"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-text-primary ml-1">{periodHeading}</h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:flex-none sm:w-44">
                <Search className="w-3.5 h-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search events..."
                  className="field-input pl-8 py-1.5 text-xs"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="field-input w-auto py-1.5 text-xs"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <div className="inline-flex p-0.5 rounded-lg bg-surface-muted border border-border-subtle">
                {(['year', 'month', 'week', 'day', 'agenda'] as CalView[]).map((v) => (
                  <button
                    key={v}
                    onClick={() => setView(v)}
                    className={cn(
                      'px-2.5 py-1 rounded-md text-xs font-semibold capitalize transition-all',
                      view === v ? 'bg-surface text-accent shadow-xs' : 'text-text-secondary hover:text-text-primary',
                    )}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* YEAR VIEW (12-month overview) */}
          {view === 'year' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {Array.from({ length: 12 }, (_, mIdx) => {
                const mStart = new Date(focusDate.getFullYear(), mIdx, 1)
                const gStart = startOfWeek(mStart, { weekStartsOn })
                const gEnd = endOfWeek(endOfMonth(mStart), { weekStartsOn })
                const days: Date[] = []
                let cur = gStart
                while (cur <= gEnd) {
                  days.push(cur)
                  cur = addDays(cur, 1)
                }
                return (
                  <div key={mIdx} className="card p-4">
                    <button
                      onClick={() => {
                        setFocusDateISO(format(mStart, 'yyyy-MM-dd'))
                        setView('month')
                      }}
                      className="text-sm font-bold text-text-primary hover:text-accent transition-colors mb-2.5 block"
                    >
                      {format(mStart, 'MMMM yyyy')}
                    </button>
                    <div className="grid grid-cols-7 gap-0.5 text-[10px] font-semibold text-text-muted text-center mb-1">
                      {weekdayLabels.map((w) => (
                        <div key={w}>{w[0]}</div>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 gap-0.5">
                      {days.map((d) => {
                        const iso = format(d, 'yyyy-MM-dd')
                        const inMonth = d.getMonth() === mIdx
                        const dayEvs = expandedEvents.filter((e) => e.occurrenceDate === iso)
                        const hasBday = birthdayByMonthDay.has(iso.slice(5))
                        const isToday = iso === todayISO
                        return (
                          <button
                            key={iso}
                            onClick={() => {
                              setSelectedDayISO(iso)
                              setFocusDateISO(iso)
                              setView('day')
                            }}
                            className={cn(
                              'h-7 rounded-md text-[11px] flex flex-col items-center justify-center relative transition-colors',
                              !inMonth && 'opacity-25',
                              isToday && 'bg-accent text-white font-bold',
                              !isToday && inMonth && 'hover:bg-surface-muted text-text-primary',
                            )}
                          >
                            <span>{d.getDate()}</span>
                            {(dayEvs.length > 0 || hasBday) && !isToday && (
                              <div className="flex gap-0.5 mt-0.5">
                                {dayEvs.slice(0, 2).map((e) => (
                                  <span
                                    key={e.instanceId}
                                    className="w-1 h-1 rounded-full"
                                    style={{ backgroundColor: e.event.color }}
                                  />
                                ))}
                                {hasBday && <span className="w-1 h-1 rounded-full bg-pink-500" />}
                              </div>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* MONTH VIEW (supports drag-and-drop!) */}
          {view === 'month' && (
            <div className="card overflow-hidden">
              <div className="grid grid-cols-7 border-b border-border-subtle bg-surface-muted/60">
                {weekdayLabels.map((w) => (
                  <div
                    key={w}
                    className="py-2.5 text-center text-[11px] font-bold uppercase tracking-wider text-text-muted"
                  >
                    {w}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {monthDays.map((d) => {
                  const iso = format(d, 'yyyy-MM-dd')
                  const inMonth = d.getMonth() === focusDate.getMonth()
                  const isToday = iso === todayISO
                  const dayEvents = expandedEvents.filter(
                    (e) => e.occurrenceDate <= iso && e.occurrenceEndDate >= iso,
                  )
                  const dayBdays = birthdayByMonthDay.get(iso.slice(5)) ?? []
                  return (
                    <div
                      key={iso}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => void handleDropEventOnDate(iso)}
                      onClick={() => {
                        setSelectedDayISO(iso)
                        openNewEvent(iso)
                      }}
                      className={cn(
                        'min-h-[104px] sm:min-h-[118px] p-1.5 sm:p-2 border-r border-b border-border-subtle transition-colors cursor-pointer group hover:bg-surface-muted/40',
                        !inMonth && 'bg-surface-muted/25 opacity-55',
                      )}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span
                          className={cn(
                            'w-6 h-6 rounded-full text-xs font-semibold flex items-center justify-center tabular-nums',
                            isToday ? 'bg-accent text-white' : 'text-text-primary',
                          )}
                        >
                          {d.getDate()}
                        </span>
                        <Plus className="w-3 h-3 text-text-muted opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                      <div className="space-y-1">
                        {dayBdays.map((b) => (
                          <div
                            key={b.id}
                            onClick={(e) => {
                              e.stopPropagation()
                              switchTab('birthdays')
                            }}
                            className="px-1.5 py-0.5 rounded-md text-[10.5px] font-semibold bg-pink-500/15 text-pink-700 dark:text-pink-300 truncate flex items-center gap-1"
                          >
                            <Cake className="w-2.5 h-2.5 shrink-0" />
                            <span className="truncate">{b.name}</span>
                          </div>
                        ))}
                        {dayEvents.slice(0, 3).map((inst) => (
                          <div
                            key={inst.instanceId}
                            draggable
                            onDragStart={(e) => {
                              e.stopPropagation()
                              setDragEventId(inst.event.id)
                            }}
                            onClick={(e) => {
                              e.stopPropagation()
                              openEditEvent(inst.event)
                            }}
                            className="px-1.5 py-0.5 rounded-md text-[10.5px] font-semibold text-white truncate cursor-grab active:cursor-grabbing hover:brightness-110 transition"
                            style={{ backgroundColor: inst.event.color }}
                            title={`${inst.event.title}${inst.event.startTime ? ` (${formatTimeDisplay(inst.event.startTime, settings.timeFormat)})` : ''}`}
                          >
                            {!inst.event.allDay && inst.event.startTime
                              ? `${inst.event.startTime} `
                              : ''}
                            {inst.event.title}
                          </div>
                        ))}
                        {dayEvents.length > 3 && (
                          <div className="text-[10px] font-semibold text-text-muted px-1">
                            +{dayEvents.length - 3} more
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
              <div className="px-4 py-2 text-[11px] text-text-muted bg-surface-muted/35">
                Tip: Drag and drop any event onto another date to reschedule it, or click a day to add a new event.
              </div>
            </div>
          )}

          {/* WEEK VIEW */}
          {view === 'week' && (
            <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
              {weekDays.map((d) => {
                const iso = format(d, 'yyyy-MM-dd')
                const isToday = iso === todayISO
                const dayEvents = expandedEvents.filter(
                  (e) => e.occurrenceDate <= iso && e.occurrenceEndDate >= iso,
                )
                const dayBdays = birthdayByMonthDay.get(iso.slice(5)) ?? []
                return (
                  <div
                    key={iso}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => void handleDropEventOnDate(iso)}
                    className={cn(
                      'card p-3 min-h-[260px] flex flex-col gap-2',
                      isToday && 'ring-2 ring-accent/40',
                    )}
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-border-subtle">
                      <div>
                        <div className="text-[11px] font-bold uppercase text-text-muted">
                          {format(d, 'EEE')}
                        </div>
                        <div
                          className={cn(
                            'text-lg font-extrabold font-mono',
                            isToday ? 'text-accent' : 'text-text-primary',
                          )}
                        >
                          {d.getDate()}
                        </div>
                      </div>
                      <button
                        onClick={() => openNewEvent(iso)}
                        className="p-1 rounded-lg hover:bg-surface-muted text-text-muted hover:text-text-primary"
                        aria-label={`Add event on ${iso}`}
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="space-y-1.5 flex-1">
                      {dayBdays.map((b) => (
                        <div
                          key={b.id}
                          className="p-2 rounded-lg bg-pink-500/12 text-pink-700 dark:text-pink-300 text-xs font-semibold flex items-center gap-1.5"
                        >
                          <Cake className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{b.name}’s Bday</span>
                        </div>
                      ))}
                      {dayEvents.map((inst) => (
                        <button
                          key={inst.instanceId}
                          draggable
                          onDragStart={() => setDragEventId(inst.event.id)}
                          onClick={() => openEditEvent(inst.event)}
                          className="w-full text-left p-2 rounded-lg border border-border-subtle bg-surface-muted/50 hover:bg-surface-muted transition-colors"
                          style={{ borderLeftWidth: 3, borderLeftColor: inst.event.color }}
                        >
                          <div className="text-xs font-semibold text-text-primary line-clamp-2">
                            {inst.event.title}
                          </div>
                          <div className="text-[10.5px] font-mono text-text-muted mt-0.5">
                            {inst.event.allDay
                              ? 'All day'
                              : formatTimeDisplay(inst.event.startTime, settings.timeFormat)}
                          </div>
                        </button>
                      ))}
                      {dayEvents.length === 0 && dayBdays.length === 0 && (
                        <div className="text-[11px] text-text-muted pt-4 text-center">Free day</div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* DAY VIEW */}
          {view === 'day' && (
            <div className="card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-text-primary">
                    {format(focusDate, 'EEEE, MMMM d, yyyy')}
                  </h3>
                  <p className="text-xs text-text-secondary">Daily schedule timeline</p>
                </div>
                <button onClick={() => openNewEvent(focusDateISO)} className="btn-primary text-xs">
                  <Plus className="w-3.5 h-3.5" /> Add Event
                </button>
              </div>
              {(birthdayByMonthDay.get(focusDateISO.slice(5)) ?? []).map((b) => (
                <div
                  key={b.id}
                  className="p-3.5 rounded-xl bg-pink-500/12 border border-pink-500/25 flex items-center gap-3"
                >
                  <Cake className="w-5 h-5 text-pink-500" />
                  <div>
                    <div className="font-semibold text-sm text-text-primary">
                      {b.name}’s Birthday ({b.relationship})
                    </div>
                    {b.notes && <div className="text-xs text-text-secondary">{b.notes}</div>}
                  </div>
                </div>
              ))}
              {expandedEvents.length === 0 ? (
                <EmptyState
                  icon={<CalendarIcon className="w-6 h-6" />}
                  title="No events scheduled"
                  description="Enjoy a clear day or schedule a focused deep-work block."
                  action={
                    <button onClick={() => openNewEvent(focusDateISO)} className="btn-primary">
                      <Plus className="w-4 h-4" /> Schedule Event
                    </button>
                  }
                />
              ) : (
                <div className="space-y-3">
                  {expandedEvents.map((inst) => (
                    <div
                      key={inst.instanceId}
                      onClick={() => openEditEvent(inst.event)}
                      className="p-4 rounded-xl border border-border-subtle bg-surface-muted/40 hover:bg-surface-muted transition-colors cursor-pointer flex items-start gap-4"
                      style={{ borderLeftWidth: 4, borderLeftColor: inst.event.color }}
                    >
                      <div className="w-24 shrink-0 font-mono text-xs font-semibold text-text-secondary pt-0.5">
                        {inst.event.allDay
                          ? 'ALL DAY'
                          : `${formatTimeDisplay(inst.event.startTime, settings.timeFormat)}${
                              inst.event.endTime
                                ? ` - ${formatTimeDisplay(inst.event.endTime, settings.timeFormat)}`
                                : ''
                            }`}
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-text-primary">{inst.event.title}</span>
                          <PriorityBadge priority={inst.event.priority} />
                          {inst.event.recurrence !== 'none' && (
                            <span className="inline-flex items-center gap-1 text-[10.5px] px-1.5 py-0.5 rounded bg-surface text-text-muted capitalize">
                              <Repeat className="w-2.5 h-2.5" /> {inst.event.recurrence}
                            </span>
                          )}
                        </div>
                        {inst.event.description && (
                          <p className="text-xs text-text-secondary">{inst.event.description}</p>
                        )}
                        {inst.event.location && (
                          <p className="text-[11px] text-text-muted flex items-center gap-1">
                            <MapPin className="w-3 h-3" /> {inst.event.location}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* AGENDA VIEW */}
          {view === 'agenda' && (
            <div className="card p-5 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-border-subtle">
                <div className="flex items-center gap-2">
                  <List className="w-4 h-4 text-accent" />
                  <h3 className="text-sm font-bold text-text-primary">
                    All Planned Events ({expandedEvents.length})
                  </h3>
                </div>
              </div>
              {expandedEvents.length === 0 ? (
                <p className="text-sm text-text-muted text-center py-8">No matching events found.</p>
              ) : (
                <div className="divide-y divide-border-subtle">
                  {expandedEvents.slice(0, 60).map((inst) => (
                    <div
                      key={inst.instanceId}
                      onClick={() => openEditEvent(inst.event)}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-surface-muted/40 px-2 rounded-lg cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: inst.event.color }}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-text-primary truncate">
                            {inst.event.title}
                          </div>
                          {inst.event.description && (
                            <div className="text-xs text-text-muted truncate">
                              {inst.event.description}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 text-xs font-mono text-text-secondary pl-5 sm:pl-0">
                        <span>{formatDateDisplay(inst.occurrenceDate, settings.dateFormat)}</span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {inst.event.allDay
                            ? 'All day'
                            : formatTimeDisplay(inst.event.startTime, settings.timeFormat)}
                        </span>
                        <PriorityBadge priority={inst.event.priority} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ---------------- BIRTHDAYS TAB ---------------- */}
      {activeTab === 'birthdays' && (
        <div className="space-y-4">
          {computedBirthdays.length === 0 ? (
            <EmptyState
              icon={<Cake className="w-6 h-6" />}
              title="No birthdays saved yet"
              description="Keep track of loved ones, automatically calculate turning age, and see days remaining."
              action={
                <button onClick={openNewBirthday} className="btn-primary">
                  <Plus className="w-4 h-4" /> Add First Birthday
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {computedBirthdays.map((info) => (
                <div key={info.birthday.id} className="card card-interactive p-5 flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {info.birthday.photoUrl ? (
                        <img
                          src={info.birthday.photoUrl}
                          alt={info.birthday.name}
                          className="w-12 h-12 rounded-full object-cover border border-border-subtle shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-pink-500/14 text-pink-600 dark:text-pink-400 font-bold text-base flex items-center justify-center shrink-0">
                          {info.birthday.name.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="font-bold text-text-primary truncate">{info.birthday.name}</h3>
                        <p className="text-xs text-text-secondary">{info.birthday.relationship}</p>
                      </div>
                    </div>
                    <span
                      className={cn(
                        'font-mono text-xs font-bold px-2.5 py-1 rounded-full shrink-0',
                        info.isToday
                          ? 'bg-pink-500 text-white'
                          : info.daysUntil <= 14
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : 'bg-surface-muted text-text-secondary',
                      )}
                    >
                      {info.isToday ? 'Today!' : `In ${info.daysUntil}d`}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs bg-surface-muted/50 rounded-xl p-3">
                    <div>
                      <div className="text-text-muted">Next Birthday</div>
                      <div className="font-semibold text-text-primary font-mono mt-0.5">
                        {formatDateDisplay(info.nextDateISO, settings.dateFormat)}
                      </div>
                    </div>
                    <div>
                      <div className="text-text-muted">Turning Age</div>
                      <div className="font-semibold text-text-primary font-mono mt-0.5">
                        {info.turningAge} yrs old
                      </div>
                    </div>
                  </div>

                  {info.birthday.notes && (
                    <p className="text-xs text-text-secondary leading-relaxed">
                      {info.birthday.notes}
                    </p>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t border-border-subtle text-xs">
                    <span className="text-text-muted">
                      Remind {info.birthday.reminderDaysBefore}d before
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEditBirthday(info.birthday)}
                        className="p-1.5 rounded-lg hover:bg-surface-muted text-text-secondary"
                        aria-label={`Edit ${info.birthday.name}`}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => void deleteBirthday(info.birthday)}
                        className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-500"
                        aria-label={`Delete ${info.birthday.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ---------------- REMINDERS TAB ---------------- */}
      {activeTab === 'reminders' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'overdue', 'upcoming', 'completed'] as const).map((f) => {
              const count = reminders.filter((r) => {
                if (f === 'completed') return r.completed
                if (f === 'overdue') return !r.completed && r.dueDate < todayISO
                if (f === 'upcoming') return !r.completed && r.dueDate >= todayISO
                return true
              }).length
              return (
                <button
                  key={f}
                  onClick={() => setReminderFilter(f)}
                  className={cn(
                    'px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors capitalize',
                    reminderFilter === f
                      ? 'bg-accent text-white border-accent'
                      : 'bg-surface border-border-subtle text-text-secondary hover:border-border-strong',
                  )}
                >
                  {f} ({count})
                </button>
              )
            })}
          </div>

          {filteredReminders.length === 0 ? (
            <EmptyState
              icon={<Bell className="w-6 h-6" />}
              title="No reminders here"
              description="Create reminders for events, birthdays, bills, or custom personal tasks."
              action={
                <button onClick={openNewReminder} className="btn-primary">
                  <Plus className="w-4 h-4" /> New Reminder
                </button>
              }
            />
          ) : (
            <div className="card divide-y divide-border-subtle">
              {filteredReminders.map((r) => {
                const overdue = !r.completed && r.dueDate < todayISO
                return (
                  <div
                    key={r.id}
                    className="p-4 flex items-start sm:items-center justify-between gap-4 hover:bg-surface-muted/35 transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        onClick={async () => {
                          try {
                            await data.saveReminder({
                              ...r,
                              completed: !r.completed,
                              completedAt: !r.completed ? new Date().toISOString() : undefined,
                            })
                            toast(!r.completed ? 'Reminder completed' : 'Reminder reopened', 'info')
                          } catch (err) {
                            toast(err instanceof Error ? err.message : 'Failed to update reminder', 'error')
                          }
                        }}
                        className={cn(
                          'w-5 h-5 mt-0.5 rounded-md border flex items-center justify-center shrink-0 transition-colors',
                          r.completed
                            ? 'bg-emerald-500 border-emerald-500 text-white'
                            : 'border-border-strong hover:border-accent',
                        )}
                      >
                        {r.completed && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                      </button>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              'text-sm font-semibold',
                              r.completed ? 'line-through text-text-muted' : 'text-text-primary',
                            )}
                          >
                            {r.title}
                          </span>
                          <span className="text-[10.5px] px-2 py-0.5 rounded-full bg-surface-muted text-text-muted capitalize">
                            {r.type}
                          </span>
                          {overdue && (
                            <span className="text-[10.5px] px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 font-semibold">
                              Overdue
                            </span>
                          )}
                          <PriorityBadge priority={r.priority} />
                        </div>
                        {r.description && (
                          <p className="text-xs text-text-secondary mt-0.5">{r.description}</p>
                        )}
                        <div className="text-[11px] font-mono text-text-muted mt-1 flex items-center gap-2">
                          <span>{formatDateDisplay(r.dueDate, settings.dateFormat)}</span>
                          {r.dueTime && (
                            <span>{formatTimeDisplay(r.dueTime, settings.timeFormat)}</span>
                          )}
                          {r.recurrence !== 'none' && (
                            <span className="capitalize flex items-center gap-1">
                              <Repeat className="w-3 h-3" /> {r.recurrence}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => openEditReminder(r)}
                        className="p-1.5 rounded-lg hover:bg-surface-muted text-text-secondary"
                        aria-label="Edit reminder"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => void deleteReminder(r)}
                        className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-500"
                        aria-label="Delete reminder"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* EVENT MODAL */}
      <Modal
        open={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        title={editingEvent ? 'Edit Event' : 'Create Event'}
        subtitle="Add details, category, priority, and recurrence."
        footer={
          <div className="flex items-center justify-between w-full">
            <div>
              {editingEvent && (
                <button
                  onClick={() => void deleteEvent(editingEvent)}
                  className="btn-ghost text-rose-600 hover:bg-rose-500/10"
                >
                  <Trash2 className="w-4 h-4" /> Delete
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setEventModalOpen(false)} className="btn-secondary">
                Cancel
              </button>
              <button onClick={() => void saveEvent()} className="btn-primary">
                {editingEvent ? 'Update Event' : 'Save Event'}
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="field-label">Event Title</label>
            <input
              autoFocus
              className="field-input"
              placeholder="e.g., Q1 Architecture Review"
              value={evForm.title}
              onChange={(e) => setEvForm((f) => ({ ...f, title: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="field-label">Start Date</label>
              <input
                type="date"
                className="field-input"
                value={evForm.startDate}
                onChange={(e) =>
                  setEvForm((f) => ({
                    ...f,
                    startDate: e.target.value,
                    endDate: f.endDate < e.target.value ? e.target.value : f.endDate,
                  }))
                }
              />
            </div>
            <div>
              <label className="field-label">End Date</label>
              <input
                type="date"
                className="field-input"
                value={evForm.endDate}
                onChange={(e) => setEvForm((f) => ({ ...f, endDate: e.target.value }))}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-text-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={evForm.allDay}
              onChange={(e) => setEvForm((f) => ({ ...f, allDay: e.target.checked }))}
              className="rounded accent-[var(--accent)]"
            />
            All-day event
          </label>

          {!evForm.allDay && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="field-label">Start Time</label>
                <input
                  type="time"
                  className="field-input"
                  value={evForm.startTime}
                  onChange={(e) => setEvForm((f) => ({ ...f, startTime: e.target.value }))}
                />
              </div>
              <div>
                <label className="field-label">End Time</label>
                <input
                  type="time"
                  className="field-input"
                  value={evForm.endTime}
                  onChange={(e) => setEvForm((f) => ({ ...f, endTime: e.target.value }))}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="field-label">Category</label>
              <select
                className="field-input"
                value={evForm.categoryId}
                onChange={(e) => {
                  const cat = categories.find((c) => c.id === e.target.value)
                  setEvForm((f) => ({
                    ...f,
                    categoryId: e.target.value,
                    color: cat?.color ?? f.color,
                  }))
                }}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Priority</label>
              <select
                className="field-input"
                value={evForm.priority}
                onChange={(e) => setEvForm((f) => ({ ...f, priority: e.target.value as Priority }))}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="field-label">Recurrence</label>
              <select
                className="field-input"
                value={evForm.recurrence}
                onChange={(e) =>
                  setEvForm((f) => ({ ...f, recurrence: e.target.value as Recurrence }))
                }
              >
                <option value="none">Does not repeat</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
            {evForm.recurrence !== 'none' && (
              <div>
                <label className="field-label">Repeat Until</label>
                <input
                  type="date"
                  className="field-input"
                  value={evForm.recurrenceEndDate}
                  onChange={(e) => setEvForm((f) => ({ ...f, recurrenceEndDate: e.target.value }))}
                />
              </div>
            )}
          </div>

          <div>
            <label className="field-label">Color</label>
            <div className="flex flex-wrap gap-2">
              {COLOR_SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setEvForm((f) => ({ ...f, color: c }))}
                  className={cn(
                    'w-7 h-7 rounded-full border-2 transition-transform',
                    evForm.color === c ? 'scale-110 border-text-primary' : 'border-transparent',
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="field-label">Location (optional)</label>
            <input
              className="field-input"
              placeholder="e.g., Home Desk, Office, Coffee Shop"
              value={evForm.location}
              onChange={(e) => setEvForm((f) => ({ ...f, location: e.target.value }))}
            />
          </div>
          <div>
            <label className="field-label">Description</label>
            <textarea
              className="field-input min-h-[72px] resize-y"
              value={evForm.description}
              onChange={(e) => setEvForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>
        </div>
      </Modal>

      {/* BIRTHDAY MODAL */}
      <Modal
        open={bdayModalOpen}
        onClose={() => setBdayModalOpen(false)}
        title={editingBday ? 'Edit Birthday' : 'Add Birthday'}
        subtitle="Automatically appears on your 2027 calendar and dashboard."
        footer={
          <>
            <button onClick={() => setBdayModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button onClick={() => void saveBirthday()} className="btn-primary">
              Save Birthday
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="field-label">Name</label>
              <input
                autoFocus
                className="field-input"
                placeholder="e.g., Amma"
                value={bdForm.name}
                onChange={(e) => setBdForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div>
              <label className="field-label">Relationship</label>
              <input
                className="field-input"
                placeholder="e.g., Mother, Best Friend"
                value={bdForm.relationship}
                onChange={(e) => setBdForm((f) => ({ ...f, relationship: e.target.value }))}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="field-label">Birth Date</label>
              <input
                type="date"
                className="field-input"
                value={bdForm.birthDate}
                onChange={(e) => setBdForm((f) => ({ ...f, birthDate: e.target.value }))}
              />
            </div>
            <div>
              <label className="field-label">Remind Days Before</label>
              <input
                type="number"
                min={0}
                max={60}
                className="field-input"
                value={bdForm.reminderDaysBefore}
                onChange={(e) =>
                  setBdForm((f) => ({ ...f, reminderDaysBefore: Number(e.target.value) }))
                }
              />
            </div>
          </div>
          <div>
            <label className="field-label">Profile Photo (optional)</label>
            <div className="flex items-center gap-3">
              {bdForm.photoUrl ? (
                <img
                  src={bdForm.photoUrl}
                  alt="Preview"
                  className="w-11 h-11 rounded-full object-cover border border-border-subtle"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-surface-muted flex items-center justify-center text-text-muted">
                  <Cake className="w-5 h-5" />
                </div>
              )}
              <label className="btn-secondary text-xs cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Upload Photo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleBdayPhotoUpload(e.target.files?.[0])}
                />
              </label>
              {bdForm.photoUrl && (
                <button
                  type="button"
                  onClick={() => setBdForm((f) => ({ ...f, photoUrl: '' }))}
                  className="btn-ghost text-xs text-rose-500"
                >
                  Remove
                </button>
              )}
            </div>
          </div>
          <div>
            <label className="field-label">Notes &amp; Gift Ideas</label>
            <textarea
              className="field-input min-h-[76px]"
              placeholder="Gift preferences, party plans..."
              value={bdForm.notes}
              onChange={(e) => setBdForm((f) => ({ ...f, notes: e.target.value }))}
            />
          </div>
        </div>
      </Modal>

      {/* REMINDER MODAL */}
      <Modal
        open={remModalOpen}
        onClose={() => setRemModalOpen(false)}
        title={editingRem ? 'Edit Reminder' : 'New Reminder'}
        footer={
          <>
            <button onClick={() => setRemModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button onClick={() => void saveReminder()} className="btn-primary">
              Save Reminder
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="field-label">Reminder Title</label>
            <input
              autoFocus
              className="field-input"
              placeholder="e.g., Pay electricity bill"
              value={remForm.title}
              onChange={(e) => setRemForm((f) => ({ ...f, title: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Due Date</label>
              <input
                type="date"
                className="field-input"
                value={remForm.dueDate}
                onChange={(e) => setRemForm((f) => ({ ...f, dueDate: e.target.value }))}
              />
            </div>
            <div>
              <label className="field-label">Time</label>
              <input
                type="time"
                className="field-input"
                value={remForm.dueTime}
                onChange={(e) => setRemForm((f) => ({ ...f, dueTime: e.target.value }))}
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="field-label">Type</label>
              <select
                className="field-input"
                value={remForm.type}
                onChange={(e) => setRemForm((f) => ({ ...f, type: e.target.value as ReminderType }))}
              >
                <option value="personal">Personal</option>
                <option value="event">Event</option>
                <option value="birthday">Birthday</option>
                <option value="task">Task</option>
                <option value="custom">Custom</option>
              </select>
            </div>
            <div>
              <label className="field-label">Priority</label>
              <select
                className="field-input"
                value={remForm.priority}
                onChange={(e) => setRemForm((f) => ({ ...f, priority: e.target.value as Priority }))}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            <div>
              <label className="field-label">Repeat</label>
              <select
                className="field-input"
                value={remForm.recurrence}
                onChange={(e) =>
                  setRemForm((f) => ({ ...f, recurrence: e.target.value as Recurrence }))
                }
              >
                <option value="none">Once</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
          </div>
          <div>
            <label className="field-label">Description (optional)</label>
            <textarea
              className="field-input min-h-[70px]"
              value={remForm.description}
              onChange={(e) => setRemForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-text-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={remForm.notify}
              onChange={(e) => setRemForm((f) => ({ ...f, notify: e.target.checked }))}
              className="rounded accent-[var(--accent)]"
            />
            Enable notification preference for this reminder
          </label>
        </div>
      </Modal>
    </PageTransition>
  )
}
