import { useMemo, useState } from 'react'
import {
  addDays,
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import {
  AlertCircle,
  Calendar as CalendarIcon,
  Check,
  CheckSquare,
  Download,
  Edit3,
  Kanban,
  Plus,
  Repeat,
  Search,
  Tag,
  Trash2,
} from 'lucide-react'
import { newUuid } from '../db/supabaseRepository'
import { usePlannerData } from '../context/DataContext'
import { exportTasksCSV } from '../db/exportImport'
import { useApp } from '../context/AppContext'
import type { Subtask, Task, TaskPriority, TaskRecurrence, TaskStatus } from '../types/models'
import { formatDateDisplay, formatTimeDisplay } from '../utils/dates'
import { triggerCelebration } from '../utils/stats'
import { EmptyState, PageTransition, PriorityBadge } from '../components/ui/MotionPrimitives'
import { Modal } from '../components/ui/Modal'
import { cn } from '../utils/cn'

type TaskView = 'kanban' | 'today' | 'upcoming' | 'all' | 'completed' | 'priority' | 'calendar'

const COLUMNS: Array<{ id: TaskStatus; title: string; color: string }> = [
  { id: 'todo', title: 'To Do', color: '#64748B' },
  { id: 'in_progress', title: 'In Progress', color: '#2563EB' },
  { id: 'completed', title: 'Completed', color: '#10B981' },
]

export function TasksPage() {
  const { settings, todayISO, toast, confirm } = useApp()
  const data = usePlannerData()
  const [view, setView] = useState<TaskView>('kanban')
  const [search, setSearch] = useState('')
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all')
  const [dragTaskId, setDragTaskId] = useState<string | null>(null)
  const [dragOverCol, setDragOverCol] = useState<TaskStatus | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Task | null>(null)
  const [newSubtask, setNewSubtask] = useState('')
  const [form, setForm] = useState({
    title: '',
    description: '',
    dueDate: todayISO,
    dueTime: '',
    priority: 'medium' as TaskPriority,
    categoryId: '',
    tagsText: '',
    status: 'todo' as TaskStatus,
    recurrence: 'none' as TaskRecurrence,
    subtasks: [] as Subtask[],
  })

  const tasks = data.tasks
  const categories = data.categories

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return tasks.filter((t) => {
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false
      if (
        q &&
        !t.title.toLowerCase().includes(q) &&
        !t.description.toLowerCase().includes(q) &&
        !t.tags.some((tg) => tg.toLowerCase().includes(q))
      ) {
        return false
      }
      if (view === 'today') return t.dueDate === todayISO || (!t.dueDate && t.status !== 'completed')
      if (view === 'upcoming') return t.dueDate && t.dueDate > todayISO && t.status !== 'completed'
      if (view === 'completed') return t.status === 'completed'
      return true
    })
  }, [tasks, search, priorityFilter, view, todayISO])

  const overdueCount = useMemo(
    () => tasks.filter((t) => t.status !== 'completed' && t.dueDate && t.dueDate < todayISO).length,
    [tasks, todayISO],
  )

  function openNew(presetStatus: TaskStatus = 'todo', presetDate = todayISO) {
    setEditing(null)
    setNewSubtask('')
    setForm({
      title: '',
      description: '',
      dueDate: presetDate,
      dueTime: '',
      priority: 'medium',
      categoryId: categories[0]?.id ?? '',
      tagsText: '',
      status: presetStatus,
      recurrence: 'none',
      subtasks: [],
    })
    setModalOpen(true)
  }

  function openEdit(t: Task) {
    setEditing(t)
    setNewSubtask('')
    setForm({
      title: t.title,
      description: t.description,
      dueDate: t.dueDate ?? '',
      dueTime: t.dueTime ?? '',
      priority: t.priority,
      categoryId: t.categoryId ?? '',
      tagsText: t.tags.join(', '),
      status: t.status,
      recurrence: t.recurrence,
      subtasks: t.subtasks,
    })
    setModalOpen(true)
  }

  async function saveTask() {
    if (!form.title.trim()) return
    const nowIso = new Date().toISOString()
    const tags = form.tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    try {
      await data.saveTask({
        id: editing?.id ?? newUuid(),
        title: form.title.trim(),
        description: form.description.trim(),
        dueDate: form.dueDate || undefined,
        dueTime: form.dueTime || undefined,
        priority: form.priority,
        categoryId: form.categoryId || undefined,
        tags,
        subtasks: form.subtasks,
        status: form.status,
        recurrence: form.recurrence,
        completedAt:
          form.status === 'completed' ? editing?.completedAt ?? nowIso : undefined,
        order: editing?.order ?? tasks.length,
        createdAt: editing?.createdAt ?? nowIso,
        updatedAt: nowIso,
      })
      setModalOpen(false)
      toast(editing ? 'Task updated' : 'Task added')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save task', 'error')
    }
  }

  async function moveTaskStatus(task: Task, newStatus: TaskStatus) {
    if (task.status === newStatus) return
    try {
      await data.saveTask({
        ...task,
        status: newStatus,
        completedAt: newStatus === 'completed' ? new Date().toISOString() : undefined,
      })
      if (newStatus === 'completed' && settings.soundEffects) {
        triggerCelebration('subtle')
        toast(`Completed "${task.title}"`)
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to move task', 'error')
    }
  }

  async function toggleSubtask(task: Task, subtaskId: string) {
    const subtasks = task.subtasks.map((s) =>
      s.id === subtaskId ? { ...s, completed: !s.completed } : s,
    )
    try {
      await data.saveTask({ ...task, subtasks })
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to update subtask', 'error')
    }
  }

  async function deleteTask(t: Task) {
    const ok = await confirm({
      title: 'Delete task?',
      description: `Permanently delete "${t.title}"?`,
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!ok) return
    try {
      await data.deleteTask(t.id)
      setModalOpen(false)
      toast('Task deleted', 'info')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete task', 'error')
    }
  }

  const renderTaskCard = (t: Task, draggable = false) => {
    const isOverdue = t.status !== 'completed' && Boolean(t.dueDate && t.dueDate < todayISO)
    const doneSubs = t.subtasks.filter((s) => s.completed).length
    const cat = categories.find((c) => c.id === t.categoryId)

    return (
      <div
        key={t.id}
        draggable={draggable}
        onDragStart={() => draggable && setDragTaskId(t.id)}
        onDragEnd={() => {
          setDragTaskId(null)
          setDragOverCol(null)
        }}
        className={cn(
          'p-3.5 rounded-xl bg-surface border border-border-subtle hover:border-border-strong transition-all shadow-xs space-y-2.5',
          draggable && 'cursor-grab active:cursor-grabbing',
          isOverdue && 'border-rose-500/35 bg-rose-500/[0.03]',
        )}
      >
        <div className="flex items-start gap-2.5">
          <button
            onClick={() =>
              void moveTaskStatus(t, t.status === 'completed' ? 'todo' : 'completed')
            }
            className={cn(
              'w-5 h-5 mt-0.5 rounded-md border flex items-center justify-center shrink-0 transition-colors',
              t.status === 'completed'
                ? 'bg-emerald-500 border-emerald-500 text-white'
                : 'border-border-strong hover:border-accent',
            )}
            aria-label={`Toggle completion for ${t.title}`}
          >
            {t.status === 'completed' && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
          </button>
          <div className="min-w-0 flex-1">
            <button
              onClick={() => openEdit(t)}
              className={cn(
                'text-left font-semibold text-[13.5px] leading-snug hover:text-accent transition-colors block w-full',
                t.status === 'completed' ? 'line-through text-text-muted' : 'text-text-primary',
              )}
            >
              {t.title}
            </button>
            {t.description && (
              <p className="text-xs text-text-secondary mt-0.5 line-clamp-2">{t.description}</p>
            )}
          </div>
        </div>

        {/* Interactive subtasks preview */}
        {t.subtasks.length > 0 && (
          <div className="space-y-1 pl-7">
            {t.subtasks.map((s) => (
              <button
                key={s.id}
                onClick={() => void toggleSubtask(t, s.id)}
                className="flex items-center gap-2 text-xs text-left w-full hover:text-text-primary"
              >
                <span
                  className={cn(
                    'w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0',
                    s.completed ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-border-strong',
                  )}
                >
                  {s.completed && <Check className="w-2.5 h-2.5" />}
                </span>
                <span className={s.completed ? 'line-through text-text-muted' : 'text-text-secondary'}>
                  {s.title}
                </span>
              </button>
            ))}
            <div className="text-[10.5px] font-mono text-text-muted pt-0.5">
              {doneSubs}/{t.subtasks.length} subtasks done
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pl-7 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <PriorityBadge priority={t.priority} />
            {cat && (
              <span
                className="text-[10.5px] font-medium px-2 py-0.5 rounded-full text-white"
                style={{ backgroundColor: cat.color }}
              >
                {cat.name}
              </span>
            )}
            {t.tags.map((tg) => (
              <span
                key={tg}
                className="inline-flex items-center gap-0.5 text-[10.5px] px-1.5 py-0.5 rounded bg-surface-muted text-text-muted"
              >
                <Tag className="w-2.5 h-2.5" /> {tg}
              </span>
            ))}
            {t.recurrence !== 'none' && (
              <span className="inline-flex items-center gap-0.5 text-[10.5px] text-text-muted capitalize">
                <Repeat className="w-3 h-3" /> {t.recurrence}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {t.dueDate && (
              <span
                className={cn(
                  'text-[11px] font-mono flex items-center gap-1',
                  isOverdue ? 'text-rose-600 dark:text-rose-400 font-bold' : 'text-text-muted',
                )}
              >
                {isOverdue && <AlertCircle className="w-3 h-3" />}
                {formatDateDisplay(t.dueDate, settings.dateFormat)}
                {t.dueTime ? ` · ${formatTimeDisplay(t.dueTime, settings.timeFormat)}` : ''}
              </span>
            )}
            <button
              onClick={() => openEdit(t)}
              className="p-1 rounded hover:bg-surface-muted text-text-muted hover:text-text-primary"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    )
  }

  // Mini month calendar view for tasks
  const calFocus = todayISO < '2027-01-01' ? parseISO('2027-01-01') : parseISO(todayISO)
  const calDays = useMemo(() => {
    const s = startOfWeek(startOfMonth(calFocus), { weekStartsOn: settings.weekStartsOn })
    const e = endOfWeek(endOfMonth(calFocus), { weekStartsOn: settings.weekStartsOn })
    const out: Date[] = []
    let cur = s
    while (cur <= e) {
      out.push(cur)
      cur = addDays(cur, 1)
    }
    return out
  }, [settings.weekStartsOn, todayISO])

  return (
    <PageTransition>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-text-primary">
            Task &amp; To-Do Manager
          </h1>
          <p className="text-xs sm:text-sm text-text-secondary">
            {tasks.filter((t) => t.status === 'completed').length} completed ·{' '}
            {tasks.filter((t) => t.status !== 'completed').length} active
            {overdueCount > 0 && (
              <span className="text-rose-600 dark:text-rose-400 font-semibold">
                {' '}· {overdueCount} overdue
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              exportTasksCSV(tasks)
              toast('Exported tasks as CSV')
            }}
            className="btn-secondary text-xs"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button onClick={() => openNew('todo')} className="btn-primary">
            <Plus className="w-4 h-4" /> Add Task
          </button>
        </div>
      </div>

      {/* View Switcher & Filters */}
      <div className="card p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap gap-1">
          {(
            [
              { id: 'kanban', label: 'Kanban', icon: Kanban },
              { id: 'today', label: 'Today' },
              { id: 'upcoming', label: 'Upcoming' },
              { id: 'all', label: 'All' },
              { id: 'priority', label: 'Priority' },
              { id: 'calendar', label: 'Calendar', icon: CalendarIcon },
              { id: 'completed', label: 'Completed' },
            ] as Array<{ id: TaskView; label: string; icon?: typeof Kanban }>
          ).map((v) => (
            <button
              key={v.id}
              onClick={() => setView(v.id)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors',
                view === v.id
                  ? 'bg-accent text-white shadow-xs'
                  : 'text-text-secondary hover:bg-surface-muted hover:text-text-primary',
              )}
            >
              {v.icon && <v.icon className="w-3.5 h-3.5" />}
              {v.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-48">
            <Search className="w-3.5 h-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks or tags..."
              className="field-input pl-8 py-1.5 text-xs"
            />
          </div>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
            className="field-input w-auto py-1.5 text-xs"
          >
            <option value="all">All Priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
      </div>

      {/* KANBAN BOARD (drag-and-drop) */}
      {view === 'kanban' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          {COLUMNS.map((col) => {
            const colTasks = filtered.filter((t) => t.status === col.id)
            return (
              <div
                key={col.id}
                onDragOver={(e) => {
                  e.preventDefault()
                  setDragOverCol(col.id)
                }}
                onDragLeave={() => setDragOverCol(null)}
                onDrop={() => {
                  if (dragTaskId) {
                    const task = tasks.find((t) => t.id === dragTaskId)
                    if (task) void moveTaskStatus(task, col.id)
                  }
                  setDragTaskId(null)
                  setDragOverCol(null)
                }}
                className={cn(
                  'rounded-2xl p-3.5 bg-surface-muted/60 border transition-all min-h-[340px] flex flex-col gap-3',
                  dragOverCol === col.id ? 'border-accent bg-accent-soft/40' : 'border-border-subtle',
                )}
              >
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: col.color }} />
                    <h3 className="text-sm font-bold text-text-primary">{col.title}</h3>
                    <span className="text-xs font-mono font-semibold text-text-muted px-1.5 py-0.5 rounded bg-surface">
                      {colTasks.length}
                    </span>
                  </div>
                  <button
                    onClick={() => openNew(col.id)}
                    className="p-1 rounded-lg hover:bg-surface text-text-muted hover:text-text-primary"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-2.5 flex-1">
                  {colTasks.map((t) => renderTaskCard(t, true))}
                  {colTasks.length === 0 && (
                    <div className="text-xs text-text-muted text-center py-8 border border-dashed border-border-strong rounded-xl">
                      Drop tasks here
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* PRIORITY VIEW */}
      {view === 'priority' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(['urgent', 'high', 'medium', 'low'] as TaskPriority[]).map((p) => {
            const pTasks = filtered.filter((t) => t.priority === p)
            return (
              <div key={p} className="card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <PriorityBadge priority={p} />
                  <span className="text-xs font-mono text-text-muted">{pTasks.length} tasks</span>
                </div>
                <div className="space-y-2">
                  {pTasks.length === 0 ? (
                    <p className="text-xs text-text-muted py-4 text-center">No {p} tasks</p>
                  ) : (
                    pTasks.map((t) => renderTaskCard(t))
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* CALENDAR VIEW */}
      {view === 'calendar' && (
        <div className="card overflow-hidden">
          <div className="px-4 py-3 border-b border-border-subtle flex items-center justify-between">
            <h3 className="text-sm font-bold">{format(calFocus, 'MMMM yyyy')} Task Schedule</h3>
          </div>
          <div className="grid grid-cols-7">
            {calDays.map((d) => {
              const iso = format(d, 'yyyy-MM-dd')
              const dTasks = filtered.filter((t) => t.dueDate === iso)
              return (
                <div
                  key={iso}
                  onClick={() => openNew('todo', iso)}
                  className={cn(
                    'min-h-[96px] p-1.5 border-r border-b border-border-subtle hover:bg-surface-muted/40 cursor-pointer',
                    d.getMonth() !== calFocus.getMonth() && 'opacity-40',
                  )}
                >
                  <div className="text-xs font-mono font-semibold mb-1">{d.getDate()}</div>
                  <div className="space-y-1">
                    {dTasks.map((t) => (
                      <div
                        key={t.id}
                        onClick={(e) => {
                          e.stopPropagation()
                          openEdit(t)
                        }}
                        className={cn(
                          'text-[10.5px] px-1.5 py-0.5 rounded font-medium truncate',
                          t.status === 'completed'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 line-through'
                            : 'bg-accent-soft text-accent',
                        )}
                      >
                        {t.title}
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* LIST VIEWS (today, upcoming, all, completed) */}
      {['today', 'upcoming', 'all', 'completed'].includes(view) && (
        <div className="space-y-2.5">
          {filtered.length === 0 ? (
            <EmptyState
              icon={<CheckSquare className="w-6 h-6" />}
              title="No tasks in this view"
              description="Add a task with priority, subtasks, and due date to stay on top of your day."
              action={
                <button onClick={() => openNew('todo')} className="btn-primary">
                  <Plus className="w-4 h-4" /> New Task
                </button>
              }
            />
          ) : (
            filtered.map((t) => renderTaskCard(t))
          )}
        </div>
      )}

      {/* Task Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Task' : 'Create Task'}
        footer={
          <div className="flex items-center justify-between w-full">
            <div>
              {editing && (
                <button
                  onClick={() => void deleteTask(editing)}
                  className="btn-ghost text-rose-600 hover:bg-rose-500/10"
                >
                  <Trash2 className="w-4 h-4" /> Delete
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setModalOpen(false)} className="btn-secondary">
                Cancel
              </button>
              <button onClick={() => void saveTask()} className="btn-primary">
                {editing ? 'Update Task' : 'Save Task'}
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="field-label">Task Title</label>
            <input
              autoFocus
              className="field-input"
              placeholder="e.g., Solve 2 Sliding Window DSA problems"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            />
          </div>
          <div>
            <label className="field-label">Description</label>
            <textarea
              className="field-input min-h-[70px]"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="col-span-2 sm:col-span-2">
              <label className="field-label">Due Date</label>
              <input
                type="date"
                className="field-input"
                value={form.dueDate}
                onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
              />
            </div>
            <div className="col-span-2 sm:col-span-2">
              <label className="field-label">Time (optional)</label>
              <input
                type="time"
                className="field-input"
                value={form.dueTime}
                onChange={(e) => setForm((f) => ({ ...f, dueTime: e.target.value }))}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="field-label">Status</label>
              <select
                className="field-input"
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as TaskStatus }))}
              >
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
              </select>
            </div>
            <div>
              <label className="field-label">Priority</label>
              <select
                className="field-input"
                value={form.priority}
                onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value as TaskPriority }))}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className="field-label">Recurrence</label>
              <select
                className="field-input"
                value={form.recurrence}
                onChange={(e) =>
                  setForm((f) => ({ ...f, recurrence: e.target.value as TaskRecurrence }))
                }
              >
                <option value="none">None</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="field-label">Category</label>
              <select
                className="field-input"
                value={form.categoryId}
                onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Tags (comma separated)</label>
              <input
                className="field-input"
                placeholder="DSA, Morning, Deep Work"
                value={form.tagsText}
                onChange={(e) => setForm((f) => ({ ...f, tagsText: e.target.value }))}
              />
            </div>
          </div>

          {/* Subtasks editor */}
          <div className="p-3.5 rounded-xl bg-surface-muted/50 border border-border-subtle space-y-2">
            <label className="field-label mb-1">Subtasks</label>
            <div className="flex gap-2">
              <input
                className="field-input bg-surface"
                placeholder="Add subtask..."
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    if (!newSubtask.trim()) return
                    setForm((f) => ({
                      ...f,
                      subtasks: [
                        ...f.subtasks,
                        { id: newUuid(), title: newSubtask.trim(), completed: false },
                      ],
                    }))
                    setNewSubtask('')
                  }
                }}
              />
              <button
                type="button"
                onClick={() => {
                  if (!newSubtask.trim()) return
                  setForm((f) => ({
                    ...f,
                    subtasks: [
                      ...f.subtasks,
                      { id: newUuid(), title: newSubtask.trim(), completed: false },
                    ],
                  }))
                  setNewSubtask('')
                }}
                className="btn-secondary shrink-0"
              >
                <Plus className="w-4 h-4" /> Add
              </button>
            </div>
            {form.subtasks.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-surface border border-border-subtle text-xs"
              >
                <label className="flex items-center gap-2 cursor-pointer flex-1">
                  <input
                    type="checkbox"
                    checked={s.completed}
                    onChange={() =>
                      setForm((f) => ({
                        ...f,
                        subtasks: f.subtasks.map((x) =>
                          x.id === s.id ? { ...x, completed: !x.completed } : x,
                        ),
                      }))
                    }
                    className="accent-[var(--accent)]"
                  />
                  <span className={s.completed ? 'line-through text-text-muted' : ''}>{s.title}</span>
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setForm((f) => ({ ...f, subtasks: f.subtasks.filter((x) => x.id !== s.id) }))
                  }
                  className="text-rose-500 p-0.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </Modal>
    </PageTransition>
  )
}
