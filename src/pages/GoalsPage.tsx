import { useMemo, useState } from 'react'
import {
  Check,
  Download,
  Edit3,
  GitBranch,
  Plus,
  Target,
  Trash2,
} from 'lucide-react'
import { newUuid } from '../db/supabaseRepository'
import { usePlannerData } from '../context/DataContext'
import { exportGoalsCSV } from '../db/exportImport'
import { useApp } from '../context/AppContext'
import type { Goal, GoalPeriod, GoalStatus, Milestone, Priority } from '../types/models'
import { formatDateDisplay } from '../utils/dates'
import { triggerCelebration } from '../utils/stats'
import {
  CircularProgress,
  EmptyState,
  PageTransition,
  PriorityBadge,
  ProgressBar,
} from '../components/ui/MotionPrimitives'
import { Modal } from '../components/ui/Modal'
import { DatePicker } from '../components/ui/DatePicker'
import { cn } from '../utils/cn'

const GOAL_CATEGORIES = [
  'Career',
  'Education',
  'Health',
  'Finance',
  'Personal development',
  'Relationships',
  'Lifestyle',
]
const GOAL_COLORS = ['#2563EB', '#0284C7', '#10B981', '#059669', '#0D9488', '#F59E0B', '#EC4899', '#EF4444']

export function GoalsPage() {
  const { settings, toast, confirm } = useApp()
  const data = usePlannerData()
  const [periodFilter, setPeriodFilter] = useState<'all' | 'breakdown' | GoalPeriod>('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Goal | null>(null)
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('')

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Career',
    period: 'yearly' as GoalPeriod,
    parentGoalId: '',
    startDate: '2027-01-01',
    targetDate: '2027-12-31',
    priority: 'high' as Priority,
    status: 'in_progress' as GoalStatus,
    progress: 0,
    color: '#2563EB',
    notes: '',
    milestones: [] as Milestone[],
  })

  const goals = data.goals

  const filtered = useMemo(() => {
    return goals.filter((g) => {
      if (categoryFilter !== 'all' && g.category !== categoryFilter) return false
      if (periodFilter !== 'all' && periodFilter !== 'breakdown' && g.period !== periodFilter) {
        return false
      }
      return true
    })
  }, [goals, periodFilter, categoryFilter])

  const stats = useMemo(() => {
    const total = goals.length
    const completed = goals.filter((g) => g.status === 'completed' || g.progress === 100).length
    const inProgress = goals.filter((g) => g.status === 'in_progress' && g.progress < 100).length
    const avg = total === 0 ? 0 : Math.round(goals.reduce((s, g) => s + g.progress, 0) / total)
    return { total, completed, inProgress, avg }
  }, [goals])

  function openNew(presetPeriod: GoalPeriod = 'yearly', parentGoalId = '') {
    setEditing(null)
    setNewMilestoneTitle('')
    setForm({
      title: '',
      description: '',
      category: 'Career',
      period: presetPeriod,
      parentGoalId,
      startDate: '2027-01-01',
      targetDate:
        presetPeriod === 'yearly'
          ? '2027-12-31'
          : presetPeriod === 'quarterly'
            ? '2027-03-31'
            : presetPeriod === 'monthly'
              ? '2027-01-31'
              : '2027-01-07',
      priority: 'high',
      status: 'in_progress',
      progress: 0,
      color: '#2563EB',
      notes: '',
      milestones: [],
    })
    setModalOpen(true)
  }

  function openEdit(g: Goal) {
    setEditing(g)
    setNewMilestoneTitle('')
    setForm({
      title: g.title,
      description: g.description,
      category: g.category,
      period: g.period,
      parentGoalId: g.parentGoalId ?? '',
      startDate: g.startDate,
      targetDate: g.targetDate,
      priority: g.priority,
      status: g.status,
      progress: g.progress,
      color: g.color,
      notes: g.notes,
      milestones: g.milestones,
    })
    setModalOpen(true)
  }

  function addMilestoneToForm() {
    if (!newMilestoneTitle.trim()) return
    const next = [
      ...form.milestones,
      { id: newUuid(), title: newMilestoneTitle.trim(), completed: false },
    ]
    const pct = Math.round((next.filter((m) => m.completed).length / next.length) * 100)
    setForm((f) => ({ ...f, milestones: next, progress: pct }))
    setNewMilestoneTitle('')
  }

  async function saveGoal() {
    if (!form.title.trim()) return
    const nowIso = new Date().toISOString()
    const computedProgress =
      form.milestones.length > 0
        ? Math.round(
            (form.milestones.filter((m) => m.completed).length / form.milestones.length) * 100,
          )
        : form.progress
    const status: GoalStatus =
      computedProgress === 100
        ? 'completed'
        : computedProgress > 0
          ? 'in_progress'
          : form.status

    try {
      await data.saveGoal({
        id: editing?.id ?? newUuid(),
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        period: form.period,
        parentGoalId: form.parentGoalId || undefined,
        startDate: form.startDate,
        targetDate: form.targetDate,
        priority: form.priority,
        progress: computedProgress,
        status,
        milestones: form.milestones,
        notes: form.notes.trim(),
        color: form.color,
        createdAt: editing?.createdAt ?? nowIso,
        updatedAt: nowIso,
      })
      setModalOpen(false)
      if (computedProgress === 100 && editing?.progress !== 100 && settings.soundEffects) {
        triggerCelebration('big')
        toast(`🏆 Goal achieved: "${form.title.trim()}"!`)
      } else {
        toast(editing ? 'Goal updated' : 'Goal created')
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save goal', 'error')
    }
  }

  async function toggleMilestone(goal: Goal, milestoneId: string) {
    const nextMilestones = goal.milestones.map((m) =>
      m.id === milestoneId ? { ...m, completed: !m.completed } : m,
    )
    const pct =
      nextMilestones.length === 0
        ? goal.progress
        : Math.round((nextMilestones.filter((m) => m.completed).length / nextMilestones.length) * 100)
    const status: GoalStatus = pct === 100 ? 'completed' : pct > 0 ? 'in_progress' : 'not_started'
    try {
      await data.saveGoal({ ...goal, milestones: nextMilestones, progress: pct, status })
      if (pct === 100 && settings.soundEffects) {
        triggerCelebration('big')
        toast(`🎉 All milestones complete for "${goal.title}"!`)
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to update milestone', 'error')
    }
  }

  async function deleteGoal(g: Goal) {
    const ok = await confirm({
      title: 'Delete goal?',
      description: `Permanently delete "${g.title}" and its milestones?`,
      confirmLabel: 'Delete Goal',
      destructive: true,
    })
    if (!ok) return
    try {
      await data.deleteGoal(g.id)
      toast('Goal deleted', 'info')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete goal', 'error')
    }
  }

  const renderGoalCard = (g: Goal, compact = false) => {
    const children = goals.filter((child) => child.parentGoalId === g.id)
    return (
      <div
        key={g.id}
        className={cn(
          'card card-interactive p-5 flex flex-col gap-4',
          compact && 'bg-surface-muted/35 shadow-none',
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
              <span
                className="text-[10.5px] font-bold uppercase px-2 py-0.5 rounded-full text-white"
                style={{ backgroundColor: g.color }}
              >
                {g.period}
              </span>
              <span className="text-[10.5px] font-medium px-2 py-0.5 rounded-full bg-surface-muted text-text-secondary">
                {g.category}
              </span>
              <PriorityBadge priority={g.priority} />
            </div>
            <h3 className="font-bold text-text-primary leading-snug">{g.title}</h3>
            {g.description && (
              <p className="text-xs text-text-secondary mt-1 leading-relaxed">{g.description}</p>
            )}
          </div>
          <CircularProgress value={g.progress} size={56} strokeWidth={5.5} color={g.color}>
            <span className="text-[11px] font-bold font-mono">{g.progress}%</span>
          </CircularProgress>
        </div>

        <div className="space-y-2">
          <ProgressBar value={g.progress} color={g.color} height={6} />
          <div className="flex items-center justify-between text-[11px] font-mono text-text-muted">
            <span>Target: {formatDateDisplay(g.targetDate, settings.dateFormat)}</span>
            <span className="capitalize font-semibold text-text-secondary">
              {g.status.replace('_', ' ')}
            </span>
          </div>
        </div>

        {g.milestones.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-border-subtle">
            <div className="text-[11px] font-bold uppercase text-text-muted mb-1">
              Milestones ({g.milestones.filter((m) => m.completed).length}/{g.milestones.length})
            </div>
            {g.milestones.map((m) => (
              <button
                key={m.id}
                onClick={() => void toggleMilestone(g, m.id)}
                className="w-full flex items-center gap-2.5 text-left py-1 rounded-lg hover:bg-surface-muted/60 px-1.5 transition-colors"
              >
                <span
                  className={cn(
                    'w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors',
                    m.completed
                      ? 'bg-emerald-500 border-emerald-500 text-white'
                      : 'border-border-strong',
                  )}
                >
                  {m.completed && <Check className="w-3 h-3 stroke-[2.5]" />}
                </span>
                <span
                  className={cn(
                    'text-xs flex-1',
                    m.completed ? 'line-through text-text-muted' : 'text-text-primary',
                  )}
                >
                  {m.title}
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-border-subtle mt-auto">
          <button
            onClick={() => {
              const nextPeriod: GoalPeriod =
                g.period === 'yearly'
                  ? 'quarterly'
                  : g.period === 'quarterly'
                    ? 'monthly'
                    : 'weekly'
              openNew(nextPeriod, g.id)
            }}
            className="text-xs font-semibold text-accent hover:underline flex items-center gap-1"
          >
            <GitBranch className="w-3.5 h-3.5" /> Add Sub-Goal
          </button>
          <div className="flex items-center gap-1">
            <button
              onClick={() => openEdit(g)}
              className="p-1.5 rounded-lg hover:bg-surface-muted text-text-secondary"
              aria-label="Edit goal"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => void deleteGoal(g)}
              className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-500"
              aria-label="Delete goal"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {periodFilter === 'breakdown' && children.length > 0 && (
          <div className="pl-4 border-l-2 border-accent/30 space-y-3 mt-2">
            {children.map((ch) => renderGoalCard(ch, true))}
          </div>
        )}
      </div>
    )
  }

  return (
    <PageTransition>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-text-primary">
            Goals &amp; Personal Development
          </h1>
          <p className="text-xs sm:text-sm text-text-secondary">
            Break big 2027 visions into quarterly, monthly, and weekly milestones.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              exportGoalsCSV(goals)
              toast('Exported goals as CSV')
            }}
            className="btn-secondary text-xs"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button onClick={() => openNew('yearly')} className="btn-primary">
            <Plus className="w-4 h-4" /> New Goal
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-5">
          <div className="text-[11px] font-bold uppercase text-text-muted">Total Goals</div>
          <div className="text-2xl font-extrabold font-mono text-text-primary mt-1">{stats.total}</div>
        </div>
        <div className="card p-5">
          <div className="text-[11px] font-bold uppercase text-text-muted">In Progress</div>
          <div className="text-2xl font-extrabold font-mono text-accent mt-1">{stats.inProgress}</div>
        </div>
        <div className="card p-5">
          <div className="text-[11px] font-bold uppercase text-text-muted">Completed</div>
          <div className="text-2xl font-extrabold font-mono text-emerald-500 mt-1">{stats.completed}</div>
        </div>
        <div className="card p-5 flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase text-text-muted">Avg Progress</div>
            <div className="text-2xl font-extrabold font-mono text-text-primary mt-1">{stats.avg}%</div>
          </div>
          <CircularProgress value={stats.avg} size={48} strokeWidth={5} color="#10B981" />
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'breakdown', label: 'Breakdown Tree' },
              { id: 'yearly', label: 'Yearly' },
              { id: 'quarterly', label: 'Quarterly' },
              { id: 'monthly', label: 'Monthly' },
              { id: 'weekly', label: 'Weekly' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setPeriodFilter(tab.id)}
              className={cn(
                'px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors',
                periodFilter === tab.id
                  ? 'bg-accent text-white border-accent'
                  : 'bg-surface border-border-subtle text-text-secondary hover:border-border-strong',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="field-input w-auto py-1.5 text-xs"
        >
          <option value="all">All Categories</option>
          {GOAL_CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>

      {/* Goal Grid / Tree */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Target className="w-6 h-6" />}
          title="No goals match this filter"
          description="Set your first yearly goal and break it down into actionable milestones."
          action={
            <button onClick={() => openNew('yearly')} className="btn-primary">
              <Plus className="w-4 h-4" /> Create Goal
            </button>
          }
        />
      ) : periodFilter === 'breakdown' ? (
        <div className="space-y-5">
          {filtered
            .filter((g) => !g.parentGoalId || !goals.some((p) => p.id === g.parentGoalId))
            .map((g) => renderGoalCard(g))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((g) => renderGoalCard(g))}
        </div>
      )}

      {/* Goal Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Goal' : 'Create Goal'}
        subtitle="Milestones automatically calculate your progress percentage."
        maxWidth="max-w-2xl"
        footer={
          <>
            <button onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button onClick={() => void saveGoal()} className="btn-primary">
              {editing ? 'Update Goal' : 'Save Goal'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="field-label">Goal Title</label>
            <input
              autoFocus
              className="field-input"
              placeholder="e.g., Master Frontend Engineering & System Design"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            />
          </div>
          <div>
            <label className="field-label">Description</label>
            <textarea
              className="field-input min-h-[68px]"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="field-label">Period</label>
              <select
                className="field-input"
                value={form.period}
                onChange={(e) => setForm((f) => ({ ...f, period: e.target.value as GoalPeriod }))}
              >
                <option value="yearly">Yearly</option>
                <option value="quarterly">Quarterly</option>
                <option value="monthly">Monthly</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>
            <div>
              <label className="field-label">Category</label>
              <select
                className="field-input"
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              >
                {GOAL_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Priority</label>
              <select
                className="field-input"
                value={form.priority}
                onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value as Priority }))}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="field-label">Start Date</label>
              <DatePicker
                value={form.startDate}
                onChange={(iso) =>
                  setForm((f) => ({
                    ...f,
                    startDate: iso,
                    targetDate: f.targetDate < iso ? iso : f.targetDate,
                  }))
                }
              />
            </div>
            <div>
              <label className="field-label">Target Date</label>
              <DatePicker
                value={form.targetDate}
                onChange={(iso) => setForm((f) => ({ ...f, targetDate: iso }))}
              />
            </div>
            <div>
              <label className="field-label">Parent Goal (optional)</label>
              <select
                className="field-input"
                value={form.parentGoalId}
                onChange={(e) => setForm((f) => ({ ...f, parentGoalId: e.target.value }))}
              >
                <option value="">None (Top-level)</option>
                {goals
                  .filter((g) => g.id !== editing?.id)
                  .map((g) => (
                    <option key={g.id} value={g.id}>
                      [{g.period}] {g.title}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          {/* Milestones Builder */}
          <div className="space-y-2 p-3.5 rounded-xl bg-surface-muted/50 border border-border-subtle">
            <label className="field-label mb-1">Milestones</label>
            <div className="flex gap-2">
              <input
                className="field-input bg-surface"
                placeholder="Add a concrete milestone..."
                value={newMilestoneTitle}
                onChange={(e) => setNewMilestoneTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addMilestoneToForm()
                  }
                }}
              />
              <button type="button" onClick={addMilestoneToForm} className="btn-secondary shrink-0">
                <Plus className="w-4 h-4" /> Add
              </button>
            </div>
            {form.milestones.length > 0 && (
              <div className="space-y-1.5 pt-2">
                {form.milestones.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-surface border border-border-subtle text-xs"
                  >
                    <label className="flex items-center gap-2 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={m.completed}
                        onChange={() =>
                          setForm((f) => {
                            const next = f.milestones.map((x) =>
                              x.id === m.id ? { ...x, completed: !x.completed } : x,
                            )
                            const pct = Math.round(
                              (next.filter((x) => x.completed).length / next.length) * 100,
                            )
                            return { ...f, milestones: next, progress: pct }
                          })
                        }
                        className="accent-[var(--accent)]"
                      />
                      <span className={m.completed ? 'line-through text-text-muted' : ''}>
                        {m.title}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          milestones: f.milestones.filter((x) => x.id !== m.id),
                        }))
                      }
                      className="text-rose-500 p-0.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {form.milestones.length === 0 && (
            <div>
              <label className="field-label">Manual Progress: {form.progress}%</label>
              <input
                type="range"
                min={0}
                max={100}
                value={form.progress}
                onChange={(e) => setForm((f) => ({ ...f, progress: Number(e.target.value) }))}
                className="w-full accent-[var(--accent)]"
              />
            </div>
          )}

          <div>
            <label className="field-label">Color</label>
            <div className="flex flex-wrap gap-2">
              {GOAL_COLORS.map((c) => (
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
        </div>
      </Modal>
    </PageTransition>
  )
}
