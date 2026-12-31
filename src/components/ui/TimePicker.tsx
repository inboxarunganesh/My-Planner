import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Clock, X } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { formatTimeDisplay } from '../../utils/dates'
import { cn } from '../../utils/cn'

const PRESETS = ['06:00', '09:00', '12:00', '15:00', '18:00', '21:00']
const MINUTE_STEPS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]

function parseHHmm(val?: string): { h24: number; min: number } {
  if (!val || !val.includes(':')) return { h24: 9, min: 0 }
  const [h, m] = val.split(':').map((n) => Number.parseInt(n, 10))
  return {
    h24: Number.isFinite(h) ? Math.max(0, Math.min(23, h)) : 9,
    min: Number.isFinite(m) ? Math.max(0, Math.min(59, m)) : 0,
  }
}

function toHHmm(h24: number, min: number): string {
  return `${String(h24).padStart(2, '0')}:${String(min).padStart(2, '0')}`
}

export function TimePicker({
  value,
  onChange,
  placeholder = 'Select time',
  allowClear = true,
  className,
  id,
}: {
  value?: string
  onChange: (hhmm: string) => void
  placeholder?: string
  allowClear?: boolean
  className?: string
  id?: string
}) {
  const { settings } = useApp()
  const is12h = settings.timeFormat === '12h'
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const [coords, setCoords] = useState<{ top: number; left: number; openAbove: boolean }>({
    top: 0,
    left: 0,
    openAbove: false,
  })

  const parsed = useMemo(() => parseHHmm(value), [value])
  const [h24, setH24] = useState(parsed.h24)
  const [min, setMin] = useState(parsed.min)

  const updatePosition = useCallback(() => {
    const el = triggerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const popoverWidth = 264
    const popoverHeight = 365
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
      setH24(parsed.h24)
      setMin(parsed.min)
    }
  }, [open, parsed.h24, parsed.min])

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
    const handleReposition = (e: Event) => {
      if (popoverRef.current?.contains(e.target as Node)) return
      updatePosition()
    }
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

  const period: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM'
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12

  function commit(nextH: number, nextM: number) {
    setH24(nextH)
    setMin(nextM)
    onChange(toHHmm(nextH, nextM))
  }

  function setPeriod(nextPeriod: 'AM' | 'PM') {
    if (nextPeriod === period) return
    const nextH = nextPeriod === 'PM' ? (h24 % 12) + 12 : h24 % 12
    commit(nextH, min)
  }

  const hourOptions = is12h
    ? Array.from({ length: 12 }, (_, i) => i + 1)
    : Array.from({ length: 24 }, (_, i) => i)

  const minuteOptions = useMemo(() => {
    if (MINUTE_STEPS.includes(min)) return MINUTE_STEPS
    return [...MINUTE_STEPS, min].sort((a, b) => a - b)
  }, [min])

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
          <Clock className="w-4 h-4 text-accent shrink-0" />
          <span className="truncate font-mono font-medium text-[13px] tabular-nums">
            {value ? formatTimeDisplay(value, settings.timeFormat) : placeholder}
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
            aria-label="Clear time"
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
                className="z-[120] w-[264px] rounded-2xl bg-surface-elevated border border-border-strong shadow-2xl p-3.5 space-y-3"
              >
                {/* Preview Header */}
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-surface-muted">
              <span className="font-mono text-lg font-extrabold text-text-primary tabular-nums tracking-tight">
                {formatTimeDisplay(toHHmm(h24, min), settings.timeFormat)}
              </span>
              {is12h && (
                <div className="inline-flex p-0.5 rounded-lg bg-surface border border-border-subtle">
                  {(['AM', 'PM'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPeriod(p)}
                      className={cn(
                        'px-2 py-0.5 rounded-md text-[11px] font-bold transition-all',
                        period === p
                          ? 'bg-[#163832] dark:bg-[#8EB69B] text-white dark:text-[#051F20]'
                          : 'text-text-muted hover:text-text-primary',
                      )}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Quick Presets */}
            <div className="grid grid-cols-3 gap-1.5">
              {PRESETS.map((p) => {
                const active = value === p
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      const next = parseHHmm(p)
                      commit(next.h24, next.min)
                    }}
                    className={cn(
                      'py-1 rounded-lg text-[11px] font-mono font-semibold border transition-colors',
                      active
                        ? 'bg-accent-soft border-accent text-accent'
                        : 'border-border-subtle text-text-secondary hover:bg-surface-muted',
                    )}
                  >
                    {formatTimeDisplay(p, settings.timeFormat)}
                  </button>
                )
              })}
            </div>

            {/* Scrollable Hour & Minute Columns */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="text-[10px] font-bold uppercase text-text-muted text-center mb-1">
                  Hour
                </div>
                <div className="h-[144px] overflow-y-auto space-y-1 pr-1">
                  {hourOptions.map((hr) => {
                    const selected = is12h ? hr === h12 : hr === h24
                    return (
                      <button
                        key={hr}
                        type="button"
                        onClick={() => {
                          const nextH = is12h
                            ? period === 'PM'
                              ? (hr % 12) + 12
                              : hr % 12
                            : hr
                          commit(nextH, min)
                        }}
                        className={cn(
                          'w-full py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors tabular-nums',
                          selected
                            ? 'bg-[#163832] dark:bg-[#8EB69B] text-white dark:text-[#051F20]'
                            : 'text-text-secondary hover:bg-surface-muted',
                        )}
                      >
                        {String(hr).padStart(2, '0')}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <div className="text-[10px] font-bold uppercase text-text-muted text-center mb-1">
                  Minute
                </div>
                <div className="h-[144px] overflow-y-auto space-y-1 pr-1">
                  {minuteOptions.map((m) => {
                    const selected = m === min
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => commit(h24, m)}
                        className={cn(
                          'w-full py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors tabular-nums',
                          selected
                            ? 'bg-[#163832] dark:bg-[#8EB69B] text-white dark:text-[#051F20]'
                            : 'text-text-secondary hover:bg-surface-muted',
                        )}
                      >
                        :{String(m).padStart(2, '0')}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between pt-2 border-t border-border-subtle">
              {allowClear && value ? (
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
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => {
                  if (!value) onChange(toHHmm(h24, min))
                  setOpen(false)
                }}
                className="px-3 py-1 rounded-lg bg-[#163832] dark:bg-[#8EB69B] text-white dark:text-[#051F20] text-xs font-bold"
              >
                Done
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>,
          document.body,
        )}
    </div>
  )
}
