import { useMemo, useState } from 'react'
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { ChevronLeft, ChevronRight, Info } from 'lucide-react'
import type { DateFormatOption, Habit, HabitLog } from '../../types/models'
import { formatDateDisplay } from '../../utils/dates'
import { cn } from '../../utils/cn'

export const HEATMAP_COLORS = {
  empty: 'var(--bg-surface-muted)',
  veryPoor: '#E35252',
  lowest: '#C4A4DA',
  low: '#9E7EB5',
  medium: '#7F5D99',
  high: '#4C2365',
} as const

type IntensityKey = 'outside' | 'empty' | 'veryPoor' | 'lowest' | 'low' | 'medium' | 'high'

interface DayCell {
  date: string
  inWindow: boolean
  completed: number
  missed: number
  skipped: number
  totalHabits: number
  loggedCount: number
  ratio: number
  tier: IntensityKey
}

const TIER_META: Record<
  Exclude<IntensityKey, 'outside'>,
  { label: string; color: string; rule: string }
> = {
  empty: { label: 'No Data', color: HEATMAP_COLORS.empty, rule: 'No habit logs recorded' },
  veryPoor: {
    label: 'Very Poor',
    color: HEATMAP_COLORS.veryPoor,
    rule: 'Logged missed with 0% completed',
  },
  lowest: { label: 'Lowest', color: HEATMAP_COLORS.lowest, rule: '1% – 25% completed' },
  low: { label: 'Low', color: HEATMAP_COLORS.low, rule: '26% – 50% completed' },
  medium: { label: 'Medium', color: HEATMAP_COLORS.medium, rule: '51% – 75% completed' },
  high: { label: 'High', color: HEATMAP_COLORS.high, rule: '76% – 100% completed' },
}

const WEEKDAYS_SUN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const WEEKDAYS_MON = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

// Rolling 6-month windows across 2026-01 .. 2027-12 (start offset 0..18 months from Jan 2026)
const BASE_YEAR = 2026
const BASE_MONTH = 0 // January 2026
const MAX_OFFSET = 18 // 18 -> Jul 2027 .. Dec 2027

function getDefaultOffset(dateISO: string): number {
  const d = parseISO(dateISO)
  const diffMonths = (d.getFullYear() - BASE_YEAR) * 12 + d.getMonth()
  if (diffMonths < 6) return 0
  if (diffMonths < 12) return 6
  if (diffMonths < 18) return 12
  return 18
}

function classifyDay(
  completed: number,
  missed: number,
  skipped: number,
  totalHabits: number,
): { tier: IntensityKey; ratio: number } {
  const logged = completed + missed + skipped
  // Empty / unrecorded (or only skipped) stays neutral — never treated as Very Poor
  if (logged === 0 || (completed === 0 && missed === 0)) {
    return { tier: 'empty', ratio: 0 }
  }
  if (completed === 0 && missed > 0) {
    return { tier: 'veryPoor', ratio: 0 }
  }
  const denom = Math.max(totalHabits, completed + missed)
  const ratio = denom === 0 ? 0 : completed / denom
  if (ratio <= 0.25) return { tier: 'lowest', ratio }
  if (ratio <= 0.5) return { tier: 'low', ratio }
  if (ratio <= 0.75) return { tier: 'medium', ratio }
  return { tier: 'high', ratio }
}

export function ConsistencyHeatmap({
  habits,
  logs,
  selectedDate,
  todayISO,
  weekStartsOn,
  dateFormat,
  onSelectDate,
  onWindowYearChange,
}: {
  habits: Habit[]
  logs: HabitLog[]
  selectedDate: string
  todayISO: string
  weekStartsOn: 0 | 1
  dateFormat: DateFormatOption
  onSelectDate: (iso: string) => void
  onWindowYearChange?: (year: number) => void
}) {
  const [offset, setOffset] = useState<number>(() => getDefaultOffset(todayISO))
  const [hovered, setHovered] = useState<{ cell: DayCell; x: number; y: number } | null>(null)
  const [showRules, setShowRules] = useState(false)

  const windowStart = useMemo(() => addMonths(new Date(BASE_YEAR, BASE_MONTH, 1), offset), [offset])
  const windowEnd = useMemo(() => endOfMonth(addMonths(windowStart, 5)), [windowStart])

  const windowLabel = useMemo(() => {
    const startStr = format(windowStart, 'MMM yyyy')
    const endStr = format(windowEnd, 'MMM yyyy')
    return `${startStr} – ${endStr}`
  }, [windowStart, windowEnd])

  // Fast lookup map: date -> counts
  const dailySummary = useMemo(() => {
    const activeIds = new Set(habits.map((h) => h.id))
    const map = new Map<string, { completed: number; missed: number; skipped: number }>()
    for (const l of logs) {
      if (!activeIds.has(l.habitId)) continue
      const cur = map.get(l.date) ?? { completed: 0, missed: 0, skipped: 0 }
      if (l.status === 'completed') cur.completed += 1
      else if (l.status === 'missed') cur.missed += 1
      else if (l.status === 'skipped') cur.skipped += 1
      map.set(l.date, cur)
    }
    return map
  }, [habits, logs])

  const { weeks, monthLabels, stats } = useMemo(() => {
    const gridStart = startOfWeek(startOfMonth(windowStart), { weekStartsOn })
    const gridEnd = endOfWeek(windowEnd, { weekStartsOn })

    const ws: DayCell[][] = []
    const mLabels: Array<{ col: number; label: string }> = []
    let prevMonthKey = ''
    let cur = gridStart
    let col = 0
    let activeDays = 0
    let veryPoorDays = 0
    let highDays = 0

    while (cur <= gridEnd) {
      const week: DayCell[] = []
      let weekFirstInWindowMonth: Date | null = null

      for (let i = 0; i < 7; i++) {
        const iso = format(cur, 'yyyy-MM-dd')
        const inWindow = cur >= windowStart && cur <= windowEnd
        const rec = dailySummary.get(iso) ?? { completed: 0, missed: 0, skipped: 0 }
        const totalHabits = habits.length
        const { tier, ratio } = inWindow
          ? classifyDay(rec.completed, rec.missed, rec.skipped, totalHabits)
          : { tier: 'outside' as IntensityKey, ratio: 0 }

        if (inWindow) {
          if (cur.getDate() === 1 || (!prevMonthKey && !weekFirstInWindowMonth)) {
            weekFirstInWindowMonth = cur
          }
          if (tier !== 'empty') activeDays += 1
          if (tier === 'veryPoor') veryPoorDays += 1
          if (tier === 'high') highDays += 1
        }

        week.push({
          date: iso,
          inWindow,
          completed: rec.completed,
          missed: rec.missed,
          skipped: rec.skipped,
          totalHabits,
          loggedCount: rec.completed + rec.missed + rec.skipped,
          ratio,
          tier,
        })
        cur = addDays(cur, 1)
      }

      if (weekFirstInWindowMonth) {
        const key = format(weekFirstInWindowMonth, 'yyyy-MM')
        if (key !== prevMonthKey) {
          mLabels.push({ col, label: format(weekFirstInWindowMonth, 'MMM yyyy') })
          prevMonthKey = key
        }
      }

      ws.push(week)
      col += 1
    }

    return { weeks: ws, monthLabels: mLabels, stats: { activeDays, veryPoorDays, highDays } }
  }, [windowStart, windowEnd, weekStartsOn, dailySummary, habits.length])

  function applyOffset(next: number) {
    const clamped = Math.max(0, Math.min(MAX_OFFSET, next))
    setOffset(clamped)
    const nextStart = addMonths(new Date(BASE_YEAR, BASE_MONTH, 1), clamped)
    onWindowYearChange?.(nextStart.getFullYear())
  }

  const weekdayLabels = weekStartsOn === 1 ? WEEKDAYS_MON : WEEKDAYS_SUN

  const quickPresets = [
    { label: 'H1 2026', offset: 0 },
    { label: 'H2 2026', offset: 6 },
    { label: 'H1 2027', offset: 12 },
    { label: 'H2 2027', offset: 18 },
  ]

  return (
    <section className="card p-5 sm:p-6 space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base font-bold text-text-primary">
              Consistency Heatmap
            </h2>
            <span className="text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-full bg-surface-muted text-text-secondary border border-border-subtle">
              {windowLabel}
            </span>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            6-month view · {stats.activeDays} tracked days · {stats.highDays} high-consistency ·{' '}
            <span className={stats.veryPoorDays > 0 ? 'text-[#E35252] font-semibold' : ''}>
              {stats.veryPoorDays} very poor
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 rounded-lg bg-surface-muted border border-border-subtle">
            {quickPresets.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyOffset(p.offset)}
                className={cn(
                  'px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold transition-colors',
                  offset === p.offset
                    ? 'bg-surface text-text-primary shadow-xs'
                    : 'text-text-secondary hover:text-text-primary',
                )}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={offset <= 0}
              onClick={() => applyOffset(offset - 1)}
              className="p-1.5 rounded-lg border border-border-subtle hover:bg-surface-muted disabled:opacity-35 transition-colors"
              aria-label="Previous month"
              title="Shift 1 month earlier"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={offset >= MAX_OFFSET}
              onClick={() => applyOffset(offset + 1)}
              className="p-1.5 rounded-lg border border-border-subtle hover:bg-surface-muted disabled:opacity-35 transition-colors"
              aria-label="Next month"
              title="Shift 1 month later"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 6-Month Heatmap Grid with Larger Day Boxes */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex flex-col min-w-max">
          {/* Month / Year Labels aligned over week columns */}
          <div className="flex items-end mb-2 pl-9">
            <div className="relative flex gap-1.5" style={{ width: `${weeks.length * 28 - 6}px`, height: 16 }}>
              {monthLabels.map((m) => (
                <span
                  key={`${m.label}-${m.col}`}
                  className="absolute text-[10.5px] font-mono font-bold text-text-secondary whitespace-nowrap"
                  style={{ left: `${m.col * 28}px` }}
                >
                  {m.label}
                </span>
              ))}
            </div>
          </div>

          {/* Weekday Labels + Columns */}
          <div className="flex gap-2">
            <div className="flex flex-col gap-1.5 w-7 shrink-0 pt-[1px]">
              {weekdayLabels.map((d) => (
                <div
                  key={d}
                  className="h-[22px] flex items-center text-[10px] font-mono font-semibold text-text-muted"
                >
                  {d}
                </div>
              ))}
            </div>

            <div className="flex gap-1.5">
              {weeks.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-1.5">
                  {week.map((cell) => {
                    const isSelected = cell.inWindow && cell.date === selectedDate
                    const isToday = cell.inWindow && cell.date === todayISO
                    const meta = cell.tier === 'outside' ? null : TIER_META[cell.tier]

                    return (
                      <button
                        key={cell.date}
                        type="button"
                        disabled={!cell.inWindow}
                        onClick={() => cell.inWindow && onSelectDate(cell.date)}
                        onMouseEnter={(e) => {
                          if (!cell.inWindow) return
                          const rect = e.currentTarget.getBoundingClientRect()
                          setHovered({
                            cell,
                            x: rect.left + rect.width / 2,
                            y: rect.top,
                          })
                        }}
                        onMouseLeave={() => setHovered(null)}
                        aria-label={
                          cell.inWindow && meta
                            ? `${formatDateDisplay(cell.date, dateFormat)} — ${meta.label} (${cell.completed}/${cell.totalHabits})`
                            : undefined
                        }
                        className={cn(
                          'w-[22px] h-[22px] rounded-[5px] transition-all duration-150 shrink-0',
                          cell.inWindow
                            ? 'hover:scale-115 hover:z-10 relative border border-black/5 dark:border-white/5 cursor-pointer'
                            : 'pointer-events-none opacity-0',
                          isSelected && 'ring-2 ring-offset-2 ring-offset-surface ring-[#4C2365] dark:ring-[#C4A4DA]',
                          isToday && !isSelected && 'ring-1.5 ring-offset-1 ring-offset-surface ring-[#D9A441]',
                        )}
                        style={{
                          backgroundColor: meta ? meta.color : 'transparent',
                        }}
                      />
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Smooth 6-Month Timeline Slider */}
      <div className="flex items-center gap-3 pt-1">
        <span className="text-[10.5px] font-mono text-text-muted shrink-0">Jan 2026</span>
        <input
          type="range"
          min={0}
          max={MAX_OFFSET}
          step={1}
          value={offset}
          onChange={(e) => applyOffset(Number(e.target.value))}
          aria-label="Scroll 6-month heatmap window"
          className="flex-1 h-1.5 rounded-full appearance-none bg-surface-muted accent-[#7F5D99] cursor-pointer"
        />
        <span className="text-[10.5px] font-mono text-text-muted shrink-0">Dec 2027</span>
      </div>

      {/* Legend & Intensity Classification */}
      <div className="pt-2 border-t border-border-subtle flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-text-secondary">
          {(['empty', 'veryPoor', 'lowest', 'low', 'medium', 'high'] as const).map((key) => (
            <span key={key} className="inline-flex items-center gap-1.5" title={TIER_META[key].rule}>
              <span
                className="w-3.5 h-3.5 rounded-[4px] border border-black/10 dark:border-white/10 shrink-0"
                style={{ backgroundColor: TIER_META[key].color }}
              />
              <span className="font-medium">{TIER_META[key].label}</span>
            </span>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowRules((v) => !v)}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-text-muted hover:text-text-primary transition-colors"
        >
          <Info className="w-3.5 h-3.5" />
          <span>{showRules ? 'Hide rules' : 'Scale rules'}</span>
        </button>
      </div>

      {showRules && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
          {(['empty', 'veryPoor', 'lowest', 'low', 'medium', 'high'] as const).map((key) => (
            <div
              key={key}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-surface-muted/70 text-[11px]"
            >
              <span
                className="w-3 h-3 rounded-[3px] shrink-0 border border-black/10 dark:border-white/10"
                style={{ backgroundColor: TIER_META[key].color }}
              />
              <span className="font-bold text-text-primary">{TIER_META[key].label}:</span>
              <span className="text-text-secondary truncate">{TIER_META[key].rule}</span>
            </div>
          ))}
        </div>
      )}

      {/* Floating Fixed Hover Tooltip (never clipped by overflow-x-auto) */}
      {hovered && hovered.cell.tier !== 'outside' && (
        <div
          className="fixed z-[130] pointer-events-none px-3 py-2 rounded-xl bg-[#0B2B26] border border-[#DAF1DE]/20 text-[#ECF5EE] shadow-xl text-[11px] -translate-x-1/2 -translate-y-full"
          style={{
            left: Math.max(110, Math.min(window.innerWidth - 110, hovered.x)),
            top: Math.max(12, hovered.y - 8),
          }}
        >
          <div className="font-mono font-bold text-[#DAF1DE] mb-0.5">
            {formatDateDisplay(hovered.cell.date, dateFormat)}
          </div>
          <div className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-[3px] shrink-0 border border-white/25"
              style={{ backgroundColor: TIER_META[hovered.cell.tier].color }}
            />
            <span className="font-semibold">{TIER_META[hovered.cell.tier].label}</span>
            {hovered.cell.tier !== 'empty' && (
              <span className="font-mono text-[#8EB69B]">
                · {Math.round(hovered.cell.ratio * 100)}%
              </span>
            )}
          </div>
          <div className="text-[#9BB8AD] mt-0.5 font-mono">
            {hovered.cell.loggedCount === 0
              ? 'No habits recorded'
              : `${hovered.cell.completed}/${hovered.cell.totalHabits} done${hovered.cell.missed > 0 ? ` · ${hovered.cell.missed} missed` : ''}${hovered.cell.skipped > 0 ? ` · ${hovered.cell.skipped} skipped` : ''}`}
          </div>
        </div>
      )}
    </section>
  )
}
