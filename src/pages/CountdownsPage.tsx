import { useMemo, useState } from 'react'
import { differenceInCalendarDays, parseISO } from 'date-fns'
import { motion } from 'framer-motion'
import {
  AlertCircle,
  Cake,
  Clock,
  Edit3,
  Pin,
  Plus,
  Trash2,
} from 'lucide-react'
import { usePlannerData } from '../context/DataContext'
import { useApp } from '../context/AppContext'
import { newUuid } from '../db/supabaseRepository'
import type { CountdownCategory, CountdownItem } from '../types/models'
import { computeBirthdayInfo, formatDateDisplay, formatTimeDisplay } from '../utils/dates'
import { DatePicker } from '../components/ui/DatePicker'
import { TimePicker } from '../components/ui/TimePicker'
import { Modal } from '../components/ui/Modal'
import {
  CircularProgress,
  EmptyState,
  PageTransition,
} from '../components/ui/MotionPrimitives'
import { cn } from '../utils/cn'

const CATEGORIES: CountdownCategory[] = [
  'Milestone',
  'Interview',
  'Exam',
  'Birthday',
  'Deadline',
  'Travel',
  'Personal',
]

const TILE_COLORS = [
  '#163832',
  '#235347',
  '#0F766E',
  '#2563EB',
  '#B58122',
  '#C25638',
  '#9D3E5E',
  '#475569',
]

function formatCountdownLabel(daysLeft: number): { main: string; sub: string } {
  if (daysLeft === 0) return { main: 'Today!', sub: 'The day is here' }
  if (daysLeft < 0) {
    const ago = Math.abs(daysLeft)
    return { main: `${ago}d ago`, sub: 'Completed milestone' }
  }
  if (daysLeft >= 60) {
    const months = Math.floor(daysLeft / 30)
    const rem = daysLeft % 30
    return {
      main: `${daysLeft} days`,
      sub: `${months} mo${months === 1 ? '' : 's'}${rem > 0 ? ` ${rem}d` : ''} left`,
    }
  }
  return { main: `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`, sub: 'remaining' }
}

export function CountdownsPage() {
  const { settings, todayISO, toast, confirm } = useApp()
  const { countdowns, birthdays, saveCountdown, deleteCountdown, phase3Ready } = usePlannerData()

  const [filter, setFilter] = useState<'All' | CountdownCategory>('All')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<CountdownItem | null>(null)
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Milestone' as CountdownCategory,
    startDate: todayISO,
    targetDate: '2027-06-01',
    targetTime: '',
    color: '#163832',
    pinned: false,
  })

  const enriched = useMemo(() => {
    const today = parseISO(todayISO)
    return countdowns
      .filter((c) => filter === 'All' || c.category === filter)
      .map((c) => {
        const start = parseISO(c.startDate || todayISO)
        const target = parseISO(c.targetDate)
        const totalSpan = Math.max(1, differenceInCalendarDays(target, start))
        const elapsed = Math.max(0, differenceInCalendarDays(today, start))
        const daysLeft = differenceInCalendarDays(target, today)
        const pct = daysLeft <= 0 ? 100 : Math.min(99, Math.round((elapsed / totalSpan) * 100))
        return { item: c, daysLeft, pct, label: formatCountdownLabel(daysLeft) }
      })
      .sort((a, b) => {
        if (a.item.pinned !== b.item.pinned) return a.item.pinned ? -1 : 1
        if (a.daysLeft >= 0 && b.daysLeft < 0) return -1
        if (a.daysLeft < 0 && b.daysLeft >= 0) return 1
        return a.daysLeft - b.daysLeft
      })
  }, [countdowns, filter, todayISO])

  function openNew() {
    setEditing(null)
    setForm({
      title: '',
      description: '',
      category: 'Milestone',
      startDate: todayISO,
      targetDate: '2027-03-31',
      targetTime: '',
      color: '#163832',
      pinned: false,
    })
    setModalOpen(true)
  }

  function openEdit(c: CountdownItem) {
    setEditing(c)
    setForm({
      title: c.title,
      description: c.description,
      category: c.category,
      startDate: c.startDate,
      targetDate: c.targetDate,
      targetTime: c.targetTime ?? '',
      color: c.color,
      pinned: c.pinned,
    })
    setModalOpen(true)
  }

  async function handleSave() {
    if (!form.title.trim() || !form.targetDate) {
      toast('Title and target date are required', 'error')
      return
    }
    const nowIso = new Date().toISOString()
    try {
      await saveCountdown({
        id: editing?.id ?? newUuid(),
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        startDate: form.startDate || todayISO,
        targetDate: form.targetDate,
        targetTime: form.targetTime || undefined,
        color: form.color,
        icon: 'Clock',
        pinned: form.pinned,
        createdAt: editing?.createdAt ?? nowIso,
        updatedAt: nowIso,
      })
      setModalOpen(false)
      toast(editing ? 'Countdown updated' : 'Countdown created')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save countdown', 'error')
    }
  }

  async function importBirthdays() {
    if (birthdays.length === 0) {
      toast('No saved birthdays to import yet', 'info')
      return
    }
    let added = 0
    try {
      for (const b of birthdays) {
        const info = computeBirthdayInfo(b, todayISO)
        const title = `${b.name}’s Birthday`
        if (countdowns.some((c) => c.title === title && c.targetDate === info.nextDateISO)) continue
        await saveCountdown({
          id: newUuid(),
          title,
          description: `Turning ${info.turningAge} (${b.relationship})`,
          category: 'Birthday',
          startDate: todayISO,
          targetDate: info.nextDateISO,
          color: '#9D3E5E',
          icon: 'Cake',
          pinned: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        })
        added += 1
      }
      toast(added > 0 ? `Imported ${added} birthday countdown(s)` : 'All birthdays are already tracked', 'info')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to import birthdays', 'error')
    }
  }

  async function handleDelete(c: CountdownItem) {
    const ok = await confirm({
      title: 'Delete countdown?',
      description: `Remove "${c.title}" from your Countdown Tracker?`,
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!ok) return
    try {
      await deleteCountdown(c.id)
      toast('Countdown deleted', 'info')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete countdown', 'error')
    }
  }

  return (
    <PageTransition>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-text-primary">
            Countdown Tracker
          </h1>
          <p className="text-sm text-text-secondary">
            Track days remaining to interviews, exams, birthdays, deadlines, and life milestones.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {birthdays.length > 0 && (
            <button onClick={() => void importBirthdays()} className="btn-secondary text-xs">
              <Cake className="w-3.5 h-3.5 text-pink-500" /> Sync Birthdays
            </button>
          )}
          <button onClick={openNew} className="btn-primary">
            <Plus className="w-4 h-4" /> New Countdown
          </button>
        </div>
      </div>

      {!phase3Ready && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            Run{' '}
            <code className="font-mono px-1 rounded bg-surface">
              supabase/migrations/20261231000003_phase3_features_and_goal_rls_fix.sql
            </code>{' '}
            in Supabase SQL Editor to enable saving countdowns to your cloud database.
          </p>
        </div>
      )}

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {(['All', ...CATEGORIES] as const).map((cat) => (
          <button
            key={cat}
            onClick={() => setFilter(cat)}
            className={cn(
              'px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all',
              filter === cat
                ? 'bg-[#163832] dark:bg-[#8EB69B] text-white dark:text-[#051F20] border-transparent'
                : 'bg-surface border-border-subtle text-text-secondary hover:border-border-strong',
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Vibrant Bento Tile Grid inspired by attached feature screenshot */}
      {enriched.length === 0 ? (
        <EmptyState
          icon={<Clock className="w-6 h-6" />}
          title="No countdowns yet"
          description="Add an upcoming exam, interview, travel trip, anniversary, or deadline to watch the momentum build."
          action={
            <button onClick={openNew} className="btn-primary">
              <Plus className="w-4 h-4" /> Create Countdown
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {enriched.map(({ item, daysLeft, pct, label }, idx) => (
            <motion.div
              key={item.id}
              whileHover={{ y: -2 }}
              className={cn(
                'rounded-3xl p-6 text-white relative overflow-hidden flex flex-col justify-between min-h-[196px] shadow-md',
                idx === 0 && item.pinned && 'md:col-span-2',
              )}
              style={{
                background: `linear-gradient(140deg, ${item.color} 0%, color-mix(in srgb, ${item.color} 68%, #051F20) 100%)`,
              }}
            >
              <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-white/10 blur-2xl pointer-events-none" />

              <div className="relative z-10 flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-sm text-[10.5px] font-bold uppercase tracking-wider text-white/95">
                    {item.category}
                  </span>
                  <h3 className="text-xl font-extrabold tracking-tight text-white leading-tight truncate pt-1">
                    {item.title}
                  </h3>
                  {item.description && (
                    <p className="text-xs text-white/80 line-clamp-1">{item.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => void saveCountdown({ ...item, pinned: !item.pinned })}
                    className={cn(
                      'p-1.5 rounded-lg transition-colors',
                      item.pinned ? 'bg-[#D9A441] text-[#051F20]' : 'bg-white/12 text-white hover:bg-white/25',
                    )}
                    title={item.pinned ? 'Unpin' : 'Pin'}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => openEdit(item)}
                    className="p-1.5 rounded-lg bg-white/12 text-white hover:bg-white/25"
                    title="Edit"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => void handleDelete(item)}
                    className="p-1.5 rounded-lg bg-white/12 text-white hover:bg-rose-500/80"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="relative z-10 flex items-end justify-between gap-4 pt-6">
                <div>
                  <div className="text-3xl sm:text-4xl font-extrabold font-display tracking-tight tabular-nums leading-none">
                    {label.main}
                  </div>
                  <div className="text-xs text-white/80 mt-1.5 font-medium">
                    {label.sub} ·{' '}
                    <span className="font-mono">
                      {formatDateDisplay(item.targetDate, settings.dateFormat)}
                      {item.targetTime
                        ? ` · ${formatTimeDisplay(item.targetTime, settings.timeFormat)}`
                        : ''}
                    </span>
                  </div>
                </div>

                <CircularProgress
                  value={pct}
                  size={68}
                  strokeWidth={6}
                  color={daysLeft <= 0 ? '#6EE7B7' : '#DAF1DE'}
                  trackColor="rgba(255,255,255,0.2)"
                >
                  <span className="text-xs font-mono font-bold text-white">{pct}%</span>
                </CircularProgress>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Countdown' : 'New Countdown'}
        subtitle="Watch progress fill up as you approach your milestone."
        footer={
          <>
            <button onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button onClick={() => void handleSave()} className="btn-primary">
              {editing ? 'Update Countdown' : 'Create Countdown'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="field-label">Milestone Title</label>
            <input
              autoFocus
              className="field-input"
              placeholder="e.g., Frontend System Design Interview"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="field-label">Category</label>
              <select
                className="field-input"
                value={form.category}
                onChange={(e) =>
                  setForm((f) => ({ ...f, category: e.target.value as CountdownCategory }))
                }
              >
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Target Time (optional)</label>
              <TimePicker
                value={form.targetTime}
                onChange={(t) => setForm((f) => ({ ...f, targetTime: t }))}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="field-label">Start Date</label>
              <DatePicker
                value={form.startDate}
                onChange={(iso) => setForm((f) => ({ ...f, startDate: iso }))}
              />
            </div>
            <div>
              <label className="field-label">Target Date</label>
              <DatePicker
                value={form.targetDate}
                onChange={(iso) => setForm((f) => ({ ...f, targetDate: iso }))}
              />
            </div>
          </div>
          <div>
            <label className="field-label">Notes (optional)</label>
            <textarea
              className="field-input min-h-[68px]"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>
          <div>
            <label className="field-label">Tile Color</label>
            <div className="flex flex-wrap gap-2">
              {TILE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, color: c }))}
                  className={cn(
                    'w-7 h-7 rounded-full border-2 transition-transform',
                    form.color === c ? 'scale-110 border-text-primary' : 'border-transparent',
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-text-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={form.pinned}
              onChange={(e) => setForm((f) => ({ ...f, pinned: e.target.checked }))}
              className="accent-[var(--accent)]"
            />
            Pin as featured countdown
          </label>
        </div>
      </Modal>
    </PageTransition>
  )
}
