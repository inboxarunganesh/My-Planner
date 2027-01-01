import { useMemo, useState } from 'react'
import { addDays, format, parseISO, subDays } from 'date-fns'
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Plus,
  Sparkles,
  Trash2,
  Utensils,
} from 'lucide-react'
import { newUuid } from '../../db/supabaseRepository'
import { usePlannerData } from '../../context/DataContext'
import { useApp } from '../../context/AppContext'
import type {
  NutritionItem,
  NutritionItemCategory,
  NutritionLog,
  NutritionMealType,
} from '../../types/models'
import { formatDateDisplay } from '../../utils/dates'
import { DatePicker } from '../ui/DatePicker'
import { Modal } from '../ui/Modal'
import { EmptyState, ProgressBar } from '../ui/MotionPrimitives'
import { cn } from '../../utils/cn'

const JOURNAL_NUTRITION_STARTERS: Array<{
  name: string
  category: NutritionItemCategory
  defaultQuantity: string
}> = [
  { name: 'Overnight Oats', category: 'Breakfast', defaultQuantity: '1 bowl' },
  { name: 'Egg', category: 'Whole Food', defaultQuantity: '2 eggs' },
  { name: 'ABC Juice', category: 'Drink', defaultQuantity: '1 glass' },
  { name: 'Fermented Water', category: 'Drink', defaultQuantity: '1 glass' },
  { name: 'Chicken', category: 'Lunch', defaultQuantity: '1 serving' },
  { name: 'Fruit Intake', category: 'Snacks', defaultQuantity: '1 bowl' },
  { name: 'Vitamin B12 & D3', category: 'Supplement', defaultQuantity: '1 dose' },
  { name: 'Omega-3', category: 'Supplement', defaultQuantity: '1 capsule' },
  { name: 'Magnesium', category: 'Supplement', defaultQuantity: '1 capsule' },
]

const ITEM_CATEGORIES: NutritionItemCategory[] = [
  'Breakfast',
  'Lunch',
  'Snacks',
  'Dinner',
  'Whole Food',
  'Drink',
  'Supplement',
]

const MEAL_TYPES: NutritionMealType[] = [
  'Breakfast',
  'Lunch',
  'Snacks',
  'Dinner',
  'Supplement',
  'General',
]

function itemCatToMealType(cat: NutritionItemCategory): NutritionMealType {
  if (cat === 'Breakfast' || cat === 'Lunch' || cat === 'Snacks' || cat === 'Dinner' || cat === 'Supplement') {
    return cat
  }
  return 'General'
}

export function NutritionLogTab() {
  const { settings, todayISO, toast, confirm } = useApp()
  const {
    phase4Ready,
    nutritionItems,
    nutritionLogs,
    saveNutritionItem,
    deleteNutritionItem,
    saveNutritionLog,
    deleteNutritionLog,
  } = usePlannerData()

  const [selectedDate, setSelectedDate] = useState(todayISO)
  const [summaryWindow, setSummaryWindow] = useState<'week' | 'month'>('week')
  const [busy, setBusy] = useState(false)

  // Checklist item add/edit modal
  const [itemModalOpen, setItemModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<NutritionItem | null>(null)
  const [itemForm, setItemForm] = useState({
    name: '',
    category: 'Whole Food' as NutritionItemCategory,
    defaultQuantity: '',
  })

  // Meal/food entry add/edit modal
  const [entryModalOpen, setEntryModalOpen] = useState(false)
  const [editingEntry, setEditingEntry] = useState<NutritionLog | null>(null)
  const [entryForm, setEntryForm] = useState({
    mealType: 'Breakfast' as NutritionMealType,
    foodName: '',
    quantity: '',
    proteinGrams: '',
    notes: '',
  })

  const activeItems = useMemo(
    () => nutritionItems.filter((i) => i.active).sort((a, b) => a.sortOrder - b.sortOrder),
    [nutritionItems],
  )

  const logsForDate = useMemo(
    () => nutritionLogs.filter((l) => l.logDate === selectedDate),
    [nutritionLogs, selectedDate],
  )

  const checklistLogByItem = useMemo(() => {
    const map = new Map<string, NutritionLog>()
    for (const l of logsForDate) {
      if (l.itemId) map.set(l.itemId, l)
    }
    return map
  }, [logsForDate])

  const mealEntriesForDate = useMemo(
    () => logsForDate.filter((l) => !l.itemId),
    [logsForDate],
  )

  const dailySummary = useMemo(() => {
    const totalChecklist = activeItems.length
    const checkedCount = activeItems.filter((item) => checklistLogByItem.get(item.id)?.completed).length
    const pct = totalChecklist === 0 ? 0 : Math.round((checkedCount / totalChecklist) * 100)
    const manualProtein = logsForDate.reduce(
      (sum, l) => sum + (l.completed && l.proteinGrams ? l.proteinGrams : 0),
      0,
    )
    return {
      totalChecklist,
      checkedCount,
      pct,
      mealCount: mealEntriesForDate.length,
      manualProtein: Math.round(manualProtein * 10) / 10,
    }
  }, [activeItems, checklistLogByItem, logsForDate, mealEntriesForDate])

  // Weekly / Monthly summary chart & item-wise adherence
  const periodStats = useMemo(() => {
    const base = parseISO(selectedDate)
    const daysCount = summaryWindow === 'week' ? 7 : 30
    const dates: string[] = []
    for (let i = daysCount - 1; i >= 0; i--) {
      dates.push(format(subDays(base, i), 'yyyy-MM-dd'))
    }
    const dateSet = new Set(dates)
    const periodLogs = nutritionLogs.filter((l) => dateSet.has(l.logDate))

    const chartData = dates.map((d) => {
      const dLogs = periodLogs.filter((l) => l.logDate === d && l.itemId && l.completed)
      return {
        label: summaryWindow === 'week' ? format(parseISO(d), 'EEE') : format(parseISO(d), 'd'),
        fullDate: d,
        count: dLogs.length,
      }
    })

    const itemBreakdown = activeItems.map((item) => {
      const done = periodLogs.filter((l) => l.itemId === item.id && l.completed).length
      const pct = Math.round((done / daysCount) * 100)
      return { item, done, total: daysCount, pct }
    })

    const totalPossible = activeItems.length * daysCount
    const totalDone = periodLogs.filter((l) => l.itemId && l.completed).length
    const adherencePct = totalPossible === 0 ? 0 : Math.round((totalDone / totalPossible) * 100)

    return { chartData, itemBreakdown, adherencePct, totalDone, daysCount }
  }, [selectedDate, summaryWindow, nutritionLogs, activeItems])

  async function loadJournalStarters() {
    if (!phase4Ready) return
    setBusy(true)
    try {
      const nowIso = new Date().toISOString()
      for (let idx = 0; idx < JOURNAL_NUTRITION_STARTERS.length; idx++) {
        const s = JOURNAL_NUTRITION_STARTERS[idx]
        await saveNutritionItem({
          id: newUuid(),
          name: s.name,
          category: s.category,
          defaultQuantity: s.defaultQuantity,
          sortOrder: idx,
          active: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        })
      }
      toast('Loaded your 9 journal nutrition items')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to load starter items', 'error')
    } finally {
      setBusy(false)
    }
  }

  async function toggleChecklistItem(item: NutritionItem) {
    if (!phase4Ready) {
      toast('Run Migration #4 in Supabase SQL Editor first to save nutrition logs.', 'error')
      return
    }
    const existing = checklistLogByItem.get(item.id)
    try {
      if (existing && existing.completed) {
        await deleteNutritionLog(existing.id)
      } else {
        const nowIso = new Date().toISOString()
        await saveNutritionLog({
          id: existing?.id ?? newUuid(),
          itemId: item.id,
          logDate: selectedDate,
          mealType: itemCatToMealType(item.category),
          foodName: item.name,
          quantity: existing?.quantity || item.defaultQuantity,
          proteinGrams: existing?.proteinGrams,
          completed: true,
          notes: existing?.notes ?? '',
          createdAt: existing?.createdAt ?? nowIso,
          updatedAt: nowIso,
        })
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to update entry', 'error')
    }
  }

  function openNewItem() {
    setEditingItem(null)
    setItemForm({ name: '', category: 'Whole Food', defaultQuantity: '' })
    setItemModalOpen(true)
  }

  function openEditItem(item: NutritionItem) {
    setEditingItem(item)
    setItemForm({
      name: item.name,
      category: item.category,
      defaultQuantity: item.defaultQuantity,
    })
    setItemModalOpen(true)
  }

  async function submitItem() {
    if (!itemForm.name.trim()) {
      toast('Please enter an item name', 'error')
      return
    }
    try {
      const nowIso = new Date().toISOString()
      await saveNutritionItem({
        id: editingItem?.id ?? newUuid(),
        name: itemForm.name.trim(),
        category: itemForm.category,
        defaultQuantity: itemForm.defaultQuantity.trim(),
        sortOrder: editingItem?.sortOrder ?? nutritionItems.length,
        active: true,
        createdAt: editingItem?.createdAt ?? nowIso,
        updatedAt: nowIso,
      })
      setItemModalOpen(false)
      toast(editingItem ? 'Nutrition item updated' : 'Nutrition item added')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save item', 'error')
    }
  }

  async function handleDeleteItem(item: NutritionItem) {
    const ok = await confirm({
      title: 'Delete nutrition item?',
      description: `Remove "${item.name}" and its checklist history from your Nutrition Log?`,
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!ok) return
    try {
      await deleteNutritionItem(item.id)
      toast('Nutrition item removed', 'info')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete item', 'error')
    }
  }

  function openNewEntry(defaultMeal: NutritionMealType = 'Breakfast') {
    setEditingEntry(null)
    setEntryForm({ mealType: defaultMeal, foodName: '', quantity: '', proteinGrams: '', notes: '' })
    setEntryModalOpen(true)
  }

  function openEditEntry(log: NutritionLog) {
    setEditingEntry(log)
    setEntryForm({
      mealType: log.mealType,
      foodName: log.foodName,
      quantity: log.quantity,
      proteinGrams: log.proteinGrams !== undefined ? String(log.proteinGrams) : '',
      notes: log.notes,
    })
    setEntryModalOpen(true)
  }

  async function submitEntry() {
    if (!entryForm.foodName.trim()) {
      toast('Please enter a food or meal name', 'error')
      return
    }
    const proteinVal = entryForm.proteinGrams.trim() ? Number(entryForm.proteinGrams) : undefined
    if (proteinVal !== undefined && (!Number.isFinite(proteinVal) || proteinVal < 0)) {
      toast('Protein grams must be 0 or higher', 'error')
      return
    }
    try {
      const nowIso = new Date().toISOString()
      await saveNutritionLog({
        id: editingEntry?.id ?? newUuid(),
        itemId: undefined,
        logDate: selectedDate,
        mealType: entryForm.mealType,
        foodName: entryForm.foodName.trim(),
        quantity: entryForm.quantity.trim(),
        proteinGrams: proteinVal,
        completed: true,
        notes: entryForm.notes.trim(),
        createdAt: editingEntry?.createdAt ?? nowIso,
        updatedAt: nowIso,
      })
      setEntryModalOpen(false)
      toast(editingEntry ? 'Meal entry updated' : 'Meal entry added')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save entry', 'error')
    }
  }

  async function handleDeleteEntry(log: NutritionLog) {
    const ok = await confirm({
      title: 'Delete meal entry?',
      description: `Remove "${log.foodName}" from ${formatDateDisplay(log.logDate, settings.dateFormat)}?`,
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!ok) return
    try {
      await deleteNutritionLog(log.id)
      toast('Entry deleted', 'info')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete entry', 'error')
    }
  }

  return (
    <div className="space-y-5">
      {!phase4Ready && (
        <div className="p-4 rounded-2xl bg-amber-500/12 border border-amber-500/30 flex items-start gap-3 text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Database migration required</p>
            <p className="mt-0.5 opacity-90">
              Run <code className="font-mono px-1 rounded bg-amber-500/15">supabase/migrations/20270101000004_phase4_nutrition_and_daily_progress.sql</code> in
              your Supabase SQL Editor to enable saving Nutrition Log and Daily Progress entries.
            </p>
          </div>
        </div>
      )}

      {/* Date Navigation & Actions */}
      <div className="card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedDate(format(subDays(parseISO(selectedDate), 1), 'yyyy-MM-dd'))}
            className="p-1.5 rounded-lg border border-border-subtle hover:bg-surface-muted"
            aria-label="Previous day"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <DatePicker value={selectedDate} onChange={setSelectedDate} className="w-[162px]" />
          <button
            type="button"
            onClick={() => setSelectedDate(format(addDays(parseISO(selectedDate), 1), 'yyyy-MM-dd'))}
            className="p-1.5 rounded-lg border border-border-subtle hover:bg-surface-muted"
            aria-label="Next day"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          {selectedDate !== todayISO && (
            <button
              type="button"
              onClick={() => setSelectedDate(todayISO)}
              className="btn-secondary text-xs py-1.5"
            >
              Today
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={openNewItem} className="btn-secondary text-xs">
            <Plus className="w-3.5 h-3.5" /> Add Checklist Item
          </button>
          <button type="button" onClick={() => openNewEntry('Breakfast')} className="btn-primary text-xs">
            <Utensils className="w-3.5 h-3.5" /> Log Meal Entry
          </button>
        </div>
      </div>

      {/* Daily Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="card p-4">
          <p className="text-[10.5px] font-bold uppercase text-text-muted">Checklist Done</p>
          <p className="text-2xl font-extrabold font-mono text-text-primary mt-1 tabular-nums">
            {dailySummary.checkedCount}/{dailySummary.totalChecklist}
          </p>
          <p className="text-xs text-accent font-medium mt-0.5">{dailySummary.pct}% today</p>
        </div>
        <div className="card p-4">
          <p className="text-[10.5px] font-bold uppercase text-text-muted">Meal Entries</p>
          <p className="text-2xl font-extrabold font-mono text-text-primary mt-1 tabular-nums">
            {dailySummary.mealCount}
          </p>
          <p className="text-xs text-text-secondary mt-0.5">Logged on date</p>
        </div>
        <div className="card p-4">
          <p className="text-[10.5px] font-bold uppercase text-text-muted">Entered Protein</p>
          <p className="text-2xl font-extrabold font-mono text-text-primary mt-1 tabular-nums">
            {dailySummary.manualProtein > 0 ? `${dailySummary.manualProtein}g` : '—'}
          </p>
          <p className="text-[11px] text-text-muted mt-0.5">Manually logged only</p>
        </div>
        <div className="card p-4">
          <p className="text-[10.5px] font-bold uppercase text-text-muted">
            {summaryWindow === 'week' ? '7-Day Adherence' : '30-Day Adherence'}
          </p>
          <p className="text-2xl font-extrabold font-mono text-text-primary mt-1 tabular-nums">
            {periodStats.adherencePct}%
          </p>
          <p className="text-xs text-text-secondary mt-0.5">{periodStats.totalDone} check-ins</p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Daily Nutrition & Supplements Checklist */}
        <section className="xl:col-span-7 card p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-text-primary">Daily Nutrition Checklist</h2>
              <p className="text-xs text-text-secondary">
                Core daily foods, drinks &amp; supplements for {formatDateDisplay(selectedDate, settings.dateFormat)}
              </p>
            </div>
            {activeItems.length > 0 && (
              <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-full bg-accent-soft text-accent">
                {dailySummary.checkedCount}/{dailySummary.totalChecklist}
              </span>
            )}
          </div>

          {activeItems.length === 0 ? (
            <EmptyState
              icon={<Utensils className="w-6 h-6" />}
              title="No nutrition checklist items yet"
              description="Load the 9 items from your handwritten journal (Overnight Oats, Egg, ABC Juice, Fermented Water, Chicken, Fruit Intake, Vitamin B12 & D3, Omega-3, Magnesium) or create your own."
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={busy || !phase4Ready}
                    onClick={() => void loadJournalStarters()}
                    className="btn-primary text-xs"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Load My Journal Items
                  </button>
                  <button type="button" onClick={openNewItem} className="btn-secondary text-xs">
                    <Plus className="w-3.5 h-3.5" /> Add Custom Item
                  </button>
                </div>
              }
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {activeItems.map((item) => {
                const entry = checklistLogByItem.get(item.id)
                const done = Boolean(entry?.completed)
                return (
                  <div
                    key={item.id}
                    className={cn(
                      'group flex items-center gap-2.5 px-3 py-2 rounded-xl border transition-all',
                      done
                        ? 'bg-[#DAF1DE]/45 dark:bg-[#235347]/35 border-[#235347]/35'
                        : 'bg-surface border-border-subtle hover:border-border-strong',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => void toggleChecklistItem(item)}
                      className={cn(
                        'w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-all',
                        done
                          ? 'bg-[#163832] dark:bg-[#8EB69B] border-transparent text-white dark:text-[#051F20]'
                          : 'bg-surface-muted border-border-strong hover:border-accent',
                      )}
                      aria-label={`Toggle ${item.name}`}
                    >
                      {done && <Check className="w-3.5 h-3.5 stroke-[2.6]" />}
                    </button>

                    <div
                      onClick={() => void toggleChecklistItem(item)}
                      className="min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="text-[13px] font-semibold text-text-primary truncate leading-tight">
                        {item.name}
                      </div>
                      <div className="text-[10.5px] text-text-muted truncate leading-tight mt-0.5">
                        {item.category}
                        {item.defaultQuantity ? ` · ${item.defaultQuantity}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditItem(item)}
                        className="p-1 rounded hover:bg-surface-muted text-text-muted hover:text-text-primary"
                        title="Edit item"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteItem(item)}
                        className="p-1 rounded hover:bg-rose-500/10 text-text-muted hover:text-rose-500"
                        title="Delete item"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* Ad-hoc Meal Entries (Breakfast / Lunch / Snacks / Dinner) */}
        <section className="xl:col-span-5 card p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-text-primary">Meals &amp; Extra Entries</h2>
              <p className="text-xs text-text-secondary">
                Optional breakfast, lunch, snacks &amp; dinner notes
              </p>
            </div>
            <button
              type="button"
              onClick={() => openNewEntry('Lunch')}
              className="btn-secondary text-xs py-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>

          {mealEntriesForDate.length === 0 ? (
            <div className="py-8 text-center text-xs text-text-muted space-y-2 border border-dashed border-border-subtle rounded-xl">
              <p>No additional meal entries logged for this date.</p>
              <p className="text-[11px] opacity-80">
                Add meals with quantities and optional manual protein grams.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {mealEntriesForDate.map((entry) => (
                <div
                  key={entry.id}
                  className="p-3 rounded-xl bg-surface-muted/50 border border-border-subtle flex items-start justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-accent-soft text-accent">
                        {entry.mealType}
                      </span>
                      <span className="text-[13px] font-semibold text-text-primary truncate">
                        {entry.foodName}
                      </span>
                    </div>
                    <div className="text-[11px] text-text-secondary mt-1 flex items-center gap-2 flex-wrap">
                      {entry.quantity && <span>{entry.quantity}</span>}
                      {entry.proteinGrams !== undefined && (
                        <span className="font-mono font-semibold text-text-primary">
                          {entry.proteinGrams}g protein (manual)
                        </span>
                      )}
                    </div>
                    {entry.notes && <p className="text-[11px] text-text-muted mt-1">{entry.notes}</p>}
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditEntry(entry)}
                      className="p-1.5 rounded-lg hover:bg-surface text-text-muted hover:text-text-primary"
                      aria-label="Edit meal entry"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteEntry(entry)}
                      className="p-1.5 rounded-lg hover:bg-rose-500/10 text-text-muted hover:text-rose-500"
                      aria-label="Delete meal entry"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Weekly / Monthly Adherence Summary */}
      <section className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-text-primary">Nutrition Consistency Summary</h2>
            <p className="text-xs text-text-secondary">
              Calculated strictly from your recorded daily check-ins
            </p>
          </div>
          <div className="inline-flex p-0.5 rounded-lg bg-surface-muted border border-border-subtle">
            {(['week', 'month'] as const).map((win) => (
              <button
                key={win}
                type="button"
                onClick={() => setSummaryWindow(win)}
                className={cn(
                  'px-3 py-1 rounded-md text-xs font-semibold capitalize transition-colors',
                  summaryWindow === win ? 'bg-surface text-text-primary shadow-xs' : 'text-text-secondary',
                )}
              >
                {win === 'week' ? '7 Days' : '30 Days'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={periodStats.chartData} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
                <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10.5, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v) => [`${v} items`, 'Completed']}
                  labelFormatter={(_, payload) => {
                    const p = payload?.[0]?.payload as { fullDate?: string } | undefined
                    return p?.fullDate ? formatDateDisplay(p.fullDate, settings.dateFormat) : ''
                  }}
                />
                <Bar dataKey="count" fill="#7F5D99" radius={[6, 6, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="lg:col-span-5 space-y-2 max-h-[220px] overflow-y-auto pr-1">
            {periodStats.itemBreakdown.length === 0 ? (
              <p className="text-xs text-text-muted py-6 text-center">Add checklist items to see adherence breakdown.</p>
            ) : (
              periodStats.itemBreakdown.map(({ item, done, total, pct }) => (
                <div key={item.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-text-primary truncate">{item.name}</span>
                    <span className="font-mono text-[11px] text-text-secondary shrink-0">
                      {done}/{total} ({pct}%)
                    </span>
                  </div>
                  <ProgressBar value={pct} color="#7F5D99" height={5} />
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Add/Edit Checklist Item Modal */}
      <Modal
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        title={editingItem ? 'Edit Nutrition Item' : 'Add Nutrition Checklist Item'}
        footer={
          <>
            <button type="button" onClick={() => setItemModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="button" onClick={() => void submitItem()} className="btn-primary">
              Save Item
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="field-label">Item Name</label>
            <input
              className="field-input"
              placeholder="e.g., Overnight Oats, ABC Juice, Creatine…"
              value={itemForm.name}
              onChange={(e) => setItemForm((f) => ({ ...f, name: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Category</label>
              <select
                className="field-input"
                value={itemForm.category}
                onChange={(e) =>
                  setItemForm((f) => ({ ...f, category: e.target.value as NutritionItemCategory }))
                }
              >
                {ITEM_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Default Quantity</label>
              <input
                className="field-input"
                placeholder="e.g., 2 eggs, 1 bowl"
                value={itemForm.defaultQuantity}
                onChange={(e) => setItemForm((f) => ({ ...f, defaultQuantity: e.target.value }))}
              />
            </div>
          </div>
        </div>
      </Modal>

      {/* Add/Edit Meal Entry Modal */}
      <Modal
        open={entryModalOpen}
        onClose={() => setEntryModalOpen(false)}
        title={editingEntry ? 'Edit Meal Entry' : 'Log Meal Entry'}
        subtitle={`For ${formatDateDisplay(selectedDate, settings.dateFormat)}`}
        footer={
          <>
            <button type="button" onClick={() => setEntryModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="button" onClick={() => void submitEntry()} className="btn-primary">
              Save Entry
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Meal Type</label>
              <select
                className="field-input"
                value={entryForm.mealType}
                onChange={(e) =>
                  setEntryForm((f) => ({ ...f, mealType: e.target.value as NutritionMealType }))
                }
              >
                {MEAL_TYPES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Quantity (optional)</label>
              <input
                className="field-input"
                placeholder="e.g., 150g, 2 slices"
                value={entryForm.quantity}
                onChange={(e) => setEntryForm((f) => ({ ...f, quantity: e.target.value }))}
              />
            </div>
          </div>

          <div>
            <label className="field-label">Food / Meal Name</label>
            <input
              className="field-input"
              placeholder="e.g., Grilled chicken breast & rice"
              value={entryForm.foodName}
              onChange={(e) => setEntryForm((f) => ({ ...f, foodName: e.target.value }))}
            />
          </div>

          <div>
            <label className="field-label">Protein (grams, optional — manually entered)</label>
            <input
              type="number"
              min="0"
              step="0.5"
              className="field-input font-mono"
              placeholder="Leave blank if unknown"
              value={entryForm.proteinGrams}
              onChange={(e) => setEntryForm((f) => ({ ...f, proteinGrams: e.target.value }))}
            />
          </div>

          <div>
            <label className="field-label">Notes (optional)</label>
            <textarea
              rows={2}
              className="field-input"
              placeholder="How did it feel, prep notes, timing…"
              value={entryForm.notes}
              onChange={(e) => setEntryForm((f) => ({ ...f, notes: e.target.value }))}
            />
          </div>
        </div>
      </Modal>
    </div>
  )
}
