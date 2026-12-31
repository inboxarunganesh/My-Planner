import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isValid,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns'
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { formatDateDisplay } from '../../utils/dates'
import { cn } from '../../utils/cn'

const WEEKDAYS_MON = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const WEEKDAYS_SUN = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

export function DatePicker({
  value,
  onChange,
  placeholder = 'Select date',
  allowClear = false,
  className,
  id,
  minYear = 1930,
  maxYear = 2040,
}: {
  value?: string
  onChange: (iso: string) => void
  placeholder?: string
  allowClear?: boolean
  className?: string
  id?: string
  minYear?: number
  maxYear?: number
}) {
  const { settings, todayISO } = useApp()
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const [coords, setCoords] = useState<{ top: number; left: number; openAbove: boolean }>({
    top: 0,
    left: 0,
    openAbove: false,
  })

  const parsedValue = useMemo(() => {
    if (!value) return null
    const d = parseISO(value)
    return isValid(d) ? d : null
  }, [value])

  const [viewMonth, setViewMonth] = useState<Date>(() => parsedValue ?? parseISO(todayISO))

  const updatePosition = useCallback(() => {
    const el = triggerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const popoverWidth = 288
    const popoverHeight = 356
    const spaceBelow = window.innerHeight - rect.bottom
    const openAbove = spaceBelow < popoverHeight && rect.top > spaceBelow
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - popoverWidth - 12))
    const top = openAbove
      ? Math.max(12, rect.top - 8)
      : Math.min(rect.bottom + 8, window.innerHeight - 12)
    setCoords({ top, left, openAbove })
  }, [])

  useLayoutEffect(() => {
    if (open) updatePosition()
  }, [open, updatePosition])

  useEffect(() => {
    if (open) {
      setViewMonth(parsedValue ?? parseISO(todayISO))
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) return
      setOpen(false)
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
      }
    }
    const handleReposition = () => updatePosition()
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKey, true)
    window.addEventListener('resize', handleReposition)
    window.addEventListener('scroll', handleReposition, true)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKey, true)
      window.removeEventListener('resize', handleReposition)
      window.removeEventListener('scroll', handleReposition, true)
    }
  }, [open, updatePosition])

  const weekStartsOn = settings.weekStartsOn
  const weekdayLabels = weekStartsOn === 1 ? WEEKDAYS_MON : WEEKDAYS_SUN

  const gridDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(viewMonth), { weekStartsOn })
    const end = endOfWeek(endOfMonth(viewMonth), { weekStartsOn })
    const list: Date[] = []
    let cur = start
    while (cur <= end) {
      list.push(cur)
      cur = addDays(cur, 1)
    }
    return list
  }, [viewMonth, weekStartsOn])

  const years = useMemo(() => {
    const out: number[] = []
    for (let y = minYear; y <= maxYear; y++) out.push(y)
    return out
  }, [minYear, maxYear])

  return (
    <div className={cn('relative', className)}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'field-input flex items-center justify-between gap-2 text-left cursor-pointer',
          open && 'bg-surface border-accent ring-3 ring-accent-soft',
          !value && 'text-text-muted',
        )}
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          <CalendarIcon className="w-4 h-4 text-accent shrink-0" />
          <span className="truncate font-medium">
            {value ? formatDateDisplay(value, settings.dateFormat) : placeholder}
          </span>
        </span>
        {allowClear && value ? (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation()
              onChange('')
            }}
            className="p-0.5 rounded hover:bg-surface-muted text-text-muted hover:text-text-primary"
            aria-label="Clear date"
          >
            <X className="w-3.5 h-3.5" />
          </span>
        ) : null}
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                ref={popoverRef}
                initial={{ opacity: 0, y: coords.openAbove ? -6 : 6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: coords.openAbove ? -4 : 4, scale: 0.97 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  left: coords.left,
                  transformOrigin: coords.openAbove ? 'bottom left' : 'top left',
                  translate: coords.openAbove ? '0 -100%' : '0 0',
                }}
                className="z-[120] w-[288px] rounded-2xl bg-surface-elevated border border-border-strong shadow-2xl p-3.5"
              >
                {/* Month / Year Navigation */}
                <div className="flex items-center justify-between gap-1.5 mb-3">
                  <button
                    type="button"
                    onClick={() => setViewMonth((m) => subMonths(m, 1))}
                    className="p-1.5 rounded-lg hover:bg-surface-muted text-text-secondary transition-colors"
                    aria-label="Previous month"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

              <div className="flex items-center gap-1 flex-1 justify-center">
                <select
                  value={viewMonth.getMonth()}
                  onChange={(e) =>
                    setViewMonth(new Date(viewMonth.getFullYear(), Number(e.target.value), 1))
                  }
                  className="bg-surface-muted hover:bg-surface-muted/80 text-text-primary text-xs font-bold rounded-lg px-2 py-1 border border-border-subtle cursor-pointer"
                >
                  {MONTHS.map((m, i) => (
                    <option key={m} value={i}>
                      {m}
                    </option>
                  ))}
                </select>
                <select
                  value={viewMonth.getFullYear()}
                  onChange={(e) =>
                    setViewMonth(new Date(Number(e.target.value), viewMonth.getMonth(), 1))
                  }
                  className="bg-surface-muted hover:bg-surface-muted/80 text-text-primary text-xs font-mono font-bold rounded-lg px-2 py-1 border border-border-subtle cursor-pointer"
                >
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => setViewMonth((m) => addMonths(m, 1))}
                className="p-1.5 rounded-lg hover:bg-surface-muted text-text-secondary transition-colors"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Weekday Header */}
            <div className="grid grid-cols-7 gap-0.5 mb-1">
              {weekdayLabels.map((d) => (
                <div
                  key={d}
                  className="text-center text-[10.5px] font-bold uppercase text-text-muted py-1"
                >
                  {d}
                </div>
              ))}
            </div>

            {/* Day Grid */}
            <div className="grid grid-cols-7 gap-0.5">
              {gridDays.map((d) => {
                const iso = format(d, 'yyyy-MM-dd')
                const inMonth = d.getMonth() === viewMonth.getMonth()
                const isSelected = iso === value
                const isToday = iso === todayISO
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => {
                      onChange(iso)
                      setOpen(false)
                    }}
                    className={cn(
                      'h-9 w-full rounded-xl text-xs font-semibold tabular-nums transition-all flex items-center justify-center',
                      !inMonth && 'opacity-30',
                      isSelected
                        ? 'bg-[#163832] dark:bg-[#8EB69B] text-white dark:text-[#051F20] shadow-sm font-bold scale-[1.03]'
                        : isToday
                          ? 'ring-1.5 ring-accent text-accent font-bold hover:bg-accent-soft'
                          : 'text-text-primary hover:bg-surface-muted',
                    )}
                  >
                    {d.getDate()}
                  </button>
                )
              })}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between pt-3 mt-2 border-t border-border-subtle">
              <button
                type="button"
                onClick={() => {
                  onChange(todayISO)
                  setOpen(false)
                }}
                className="text-xs font-bold text-accent hover:underline"
              >
                Today
              </button>
              <div className="flex items-center gap-2">
                {allowClear && value && (
                  <button
                    type="button"
                    onClick={() => {
                      onChange('')
                      setOpen(false)
                    }}
                    className="text-xs font-medium text-text-muted hover:text-rose-500"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="text-xs font-medium text-text-secondary hover:text-text-primary"
                >
                  Done
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>,
          document.body,
        )}
    </div>
  )
}
