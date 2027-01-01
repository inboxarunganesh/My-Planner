import { useEffect, useMemo, useState } from 'react'
import { addDays, format, parseISO, subDays } from 'date-fns'
import {
  Bar,
  BarChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Activity,
  AlertTriangle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Footprints,
  Moon,
  Save,
  Sun,
  Timer,
  Trash2,
} from 'lucide-react'
import { newUuid } from '../../db/supabaseRepository'
import { usePlannerData } from '../../context/DataContext'
import { useApp } from '../../context/AppContext'
import type { DailyProgressLog, ElasticLevel } from '../../types/models'
import { formatDateDisplay, formatTimeDisplay } from '../../utils/dates'
import { DatePicker } from '../ui/DatePicker'
import { TimePicker } from '../ui/TimePicker'
import { cn } from '../../utils/cn'

const ELASTIC_LEVELS: Array<{ id: ElasticLevel; label: string; dot: string; pill: string }> = [
  { id: 'none', label: 'Missed / None', dot: 'bg-[#E35252]', pill: 'bg-[#E35252]/12 border-[#E35252]/40 text-[#E35252]' },
  { id: 'mini', label: 'Mini', dot: 'bg-[#C4A4DA]', pill: 'bg-[#C4A4DA]/25 border-[#9E7EB5] text-[#4C2365] dark:text-[#DAF1DE]' },
  { id: 'plus', label: 'Plus', dot: 'bg-[#7F5D99]', pill: 'bg-[#7F5D99]/20 border-[#7F5D99] text-[#4C2365] dark:text-[#DAF1DE]' },
  { id: 'elite', label: 'Elite', dot: 'bg-[#4C2365]', pill: 'bg-[#4C2365] border-[#4C2365] text-white' },
]

const ELASTIC_PILLARS: Array<{
  key: 'elasticStudy' | 'elasticActivity' | 'elasticDiet' | 'elasticSleep'
  label: string
}> = [
  { key: 'elasticStudy', label: 'Study' },
  { key: 'elasticActivity', label: 'Physical Activity' },
  { key: 'elasticDiet', label: 'Diet' },
  { key: 'elasticSleep', label: 'Sleep' },
]

const STUDY_QUICK_PICKS = [
  { label: '30m', value: '0.5' },
  { label: '45m', value: '0.75' },
  { label: '1h', value: '1' },
  { label: '1.5h', value: '1.5' },
  { label: '2h', value: '2' },
]

function emptyForm() {
  return {
    wakeUpTime: '',
    bedTime: '',
    sleepHours: '',
    deepworkSessions: '',
    studyHours: '',
    trackDistanceKm: '',
    proteinIntakeG: '',
    steps: '',
    elasticStudy: '' as '' | ElasticLevel,
    elasticActivity: '' as '' | ElasticLevel,
    elasticDiet: '' as '' | ElasticLevel,
    elasticSleep: '' as '' | ElasticLevel,
    notes: '',
  }
}

export function DailyProgressTab() {
  const { settings, todayISO, toast, confirm } = useApp()
  const {
    phase4Ready,
    dailyProgressLogs,
    saveDailyProgressLog,
    deleteDailyProgressLog,
  } = usePlannerData()

  const [selectedDate, setSelectedDate] = useState(todayISO)
  const [summaryWindow, setSummaryWindow] = useState<'week' | 'month'>('week')
  const [chartMetric, setChartMetric] = useState<'steps' | 'proteinIntakeG' | 'sleepHours' | 'trackDistanceKm' | 'studyHours'>('steps')
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  const currentRecord = useMemo(
    () => dailyProgressLogs.find((d) => d.logDate === selectedDate) ?? null,
    [dailyProgressLogs, selectedDate],
  )

  useEffect(() => {
    if (currentRecord) {
      setForm({
        wakeUpTime: currentRecord.wakeUpTime ?? '',
        bedTime: currentRecord.bedTime ?? '',
        sleepHours: currentRecord.sleepHours !== undefined ? String(currentRecord.sleepHours) : '',
        deepworkSessions:
          currentRecord.deepworkSessions !== undefined ? String(currentRecord.deepworkSessions) : '',
        studyHours: currentRecord.studyHours !== undefined ? String(currentRecord.studyHours) : '',
        trackDistanceKm:
          currentRecord.trackDistanceKm !== undefined ? String(currentRecord.trackDistanceKm) : '',
        proteinIntakeG:
          currentRecord.proteinIntakeG !== undefined ? String(currentRecord.proteinIntakeG) : '',
        steps: currentRecord.steps !== undefined ? String(currentRecord.steps) : '',
        elasticStudy: currentRecord.elasticStudy ?? '',
        elasticActivity: currentRecord.elasticActivity ?? '',
        elasticDiet: currentRecord.elasticDiet ?? '',
        elasticSleep: currentRecord.elasticSleep ?? '',
        notes: currentRecord.notes ?? '',
      })
    } else {
      setForm(emptyForm())
    }
  }, [currentRecord?.id, selectedDate])

  const summaryStats = useMemo(() => {
    const base = parseISO(selectedDate)
    const daysCount = summaryWindow === 'week' ? 7 : 30
    const dates: string[] = []
    for (let i = daysCount - 1; i >= 0; i--) {
      dates.push(format(subDays(base, i), 'yyyy-MM-dd'))
    }
    const byDate = new Map(dailyProgressLogs.map((r) => [r.logDate, r]))
    const rows = dates.map((d) => byDate.get(d)).filter((r): r is DailyProgressLog => Boolean(r))

    const avg = (vals: number[]) =>
      vals.length === 0 ? null : Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10

    const avgSleep = avg(rows.map((r) => r.sleepHours).filter((v): v is number => v !== undefined))
    const avgProtein = avg(rows.map((r) => r.proteinIntakeG).filter((v): v is number => v !== undefined))
    const avgSteps = avg(rows.map((r) => r.steps).filter((v): v is number => v !== undefined))
    const totalDist = Math.round(
      rows.reduce((sum, r) => sum + (r.trackDistanceKm ?? 0), 0) * 10,
    ) / 10
    const totalStudy = Math.round(
      rows.reduce((sum, r) => sum + (r.studyHours ?? 0), 0) * 10,
    ) / 10

    const chartData = dates.map((d) => {
      const r = byDate.get(d)
      return {
        label: summaryWindow === 'week' ? format(parseISO(d), 'EEE') : format(parseISO(d), 'd'),
        fullDate: d,
        steps: r?.steps ?? 0,
        proteinIntakeG: r?.proteinIntakeG ?? 0,
        sleepHours: r?.sleepHours ?? 0,
        trackDistanceKm: r?.trackDistanceKm ?? 0,
        studyHours: r?.studyHours ?? 0,
      }
    })

    return { avgSleep, avgProtein, avgSteps, totalDist, totalStudy, loggedDays: rows.length, daysCount, chartData }
  }, [dailyProgressLogs, selectedDate, summaryWindow])

  function parseOptNum(val: string): number | undefined {
    const trimmed = val.trim()
    if (!trimmed) return undefined
    const n = Number(trimmed)
    return Number.isFinite(n) ? n : undefined
  }

  async function handleSave() {
    if (!phase4Ready) {
      toast('Run Migration #4 in Supabase SQL Editor first to save progress logs.', 'error')
      return
    }
    const sleep = parseOptNum(form.sleepHours)
    const study = parseOptNum(form.studyHours)
    const deep = parseOptNum(form.deepworkSessions)
    const dist = parseOptNum(form.trackDistanceKm)
    const protein = parseOptNum(form.proteinIntakeG)
    const steps = parseOptNum(form.steps)

    if (sleep !== undefined && (sleep < 0 || sleep > 24)) {
      toast('Sleep hours must be between 0 and 24', 'error')
      return
    }
    if (study !== undefined && (study < 0 || study > 24)) {
      toast('Study hours must be between 0 and 24', 'error')
      return
    }

    setSaving(true)
    try {
      const nowIso = new Date().toISOString()
      await saveDailyProgressLog({
        id: currentRecord?.id ?? newUuid(),
        logDate: selectedDate,
        wakeUpTime: form.wakeUpTime || undefined,
        bedTime: form.bedTime || undefined,
        sleepHours: sleep,
        deepworkSessions: deep !== undefined ? Math.round(deep) : undefined,
        studyHours: study,
        trackDistanceKm: dist,
        proteinIntakeG: protein,
        steps: steps !== undefined ? Math.round(steps) : undefined,
        elasticStudy: form.elasticStudy || undefined,
        elasticActivity: form.elasticActivity || undefined,
        elasticDiet: form.elasticDiet || undefined,
        elasticSleep: form.elasticSleep || undefined,
        notes: form.notes.trim(),
        createdAt: currentRecord?.createdAt ?? nowIso,
        updatedAt: nowIso,
      })
      toast(`Saved progress for ${formatDateDisplay(selectedDate, settings.dateFormat)}`)
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save progress log', 'error')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!currentRecord) return
    const ok = await confirm({
      title: 'Delete daily progress log?',
      description: `Permanently delete recorded metrics for ${formatDateDisplay(selectedDate, settings.dateFormat)}?`,
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!ok) return
    try {
      await deleteDailyProgressLog(currentRecord.id)
      toast('Daily progress log deleted', 'info')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete log', 'error')
    }
  }

  const metricMeta: Record<typeof chartMetric, { label: string; unit: string; color: string }> = {
    steps: { label: 'Steps', unit: 'steps', color: '#4C2365' },
    proteinIntakeG: { label: 'Protein Intake', unit: 'g', color: '#7F5D99' },
    sleepHours: { label: 'Sleep Hours', unit: 'hrs', color: '#9E7EB5' },
    trackDistanceKm: { label: 'Track Distance', unit: 'km', color: '#235347' },
    studyHours: { label: 'Study Hours', unit: 'hrs', color: '#D9A441' },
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
              your Supabase SQL Editor to enable saving Mind–Body Progress entries.
            </p>
          </div>
        </div>
      )}

      {/* Date Navigation */}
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

        <div className="flex items-center gap-2">
          {currentRecord && (
            <button
              type="button"
              onClick={() => void handleDelete()}
              className="btn-secondary text-xs text-rose-500 border-rose-500/30 hover:bg-rose-500/10"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="btn-primary text-xs"
          >
            <Save className="w-3.5 h-3.5" /> {saving ? 'Saving…' : 'Save Day'}
          </button>
        </div>
      </div>

      {/* Mind-Body 8-Field Entry Form + 4 Elastic Habit Pillars */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-8 card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-text-primary">Mind–Body Progress Tracker</h2>
              <p className="text-xs text-text-secondary">
                {currentRecord ? 'Editing saved entry' : 'New daily log'} ·{' '}
                {formatDateDisplay(selectedDate, settings.dateFormat)}
              </p>
            </div>
            {currentRecord && (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-accent-soft text-accent">
                Recorded
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="field-label flex items-center gap-1">
                <Sun className="w-3 h-3 text-accent" /> Wake-Up Time
              </label>
              <TimePicker
                value={form.wakeUpTime}
                onChange={(v) => setForm((f) => ({ ...f, wakeUpTime: v }))}
                placeholder="Skipped / —"
              />
            </div>

            <div>
              <label className="field-label flex items-center gap-1">
                <Moon className="w-3 h-3 text-accent" /> Bed Time
              </label>
              <TimePicker
                value={form.bedTime}
                onChange={(v) => setForm((f) => ({ ...f, bedTime: v }))}
                placeholder="Skipped / —"
              />
            </div>

            <div>
              <label className="field-label">Sleep Hours</label>
              <input
                type="number"
                min="0"
                max="24"
                step="0.5"
                className="field-input font-mono"
                placeholder="e.g., 7.5"
                value={form.sleepHours}
                onChange={(e) => setForm((f) => ({ ...f, sleepHours: e.target.value }))}
              />
            </div>

            <div>
              <label className="field-label flex items-center gap-1">
                <Timer className="w-3 h-3 text-accent" /> Deepwork Sessions
              </label>
              <input
                type="number"
                min="0"
                step="1"
                className="field-input font-mono"
                placeholder="e.g., 2"
                value={form.deepworkSessions}
                onChange={(e) => setForm((f) => ({ ...f, deepworkSessions: e.target.value }))}
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-2">
              <label className="field-label flex items-center gap-1">
                <BookOpen className="w-3 h-3 text-accent" /> Study Hours
              </label>
              <div className="flex items-center gap-2 flex-wrap">
                <input
                  type="number"
                  min="0"
                  max="24"
                  step="0.25"
                  className="field-input font-mono flex-1 min-w-[100px]"
                  placeholder="e.g., 0.75 (45m)"
                  value={form.studyHours}
                  onChange={(e) => setForm((f) => ({ ...f, studyHours: e.target.value }))}
                />
                <div className="flex items-center gap-1">
                  {STUDY_QUICK_PICKS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, studyHours: p.value }))}
                      className={cn(
                        'px-2 py-1.5 rounded-lg text-[10.5px] font-mono font-semibold border transition-colors',
                        form.studyHours === p.value
                          ? 'bg-accent text-white dark:text-[#051F20] border-transparent'
                          : 'border-border-subtle text-text-secondary hover:bg-surface-muted',
                      )}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="field-label flex items-center gap-1">
                <Activity className="w-3 h-3 text-accent" /> Track Distance (km)
              </label>
              <input
                type="number"
                min="0"
                step="0.1"
                className="field-input font-mono"
                placeholder="e.g., 2.5"
                value={form.trackDistanceKm}
                onChange={(e) => setForm((f) => ({ ...f, trackDistanceKm: e.target.value }))}
              />
            </div>

            <div>
              <label className="field-label">Protein Intake (g)</label>
              <input
                type="number"
                min="0"
                step="1"
                className="field-input font-mono"
                placeholder="e.g., 45"
                value={form.proteinIntakeG}
                onChange={(e) => setForm((f) => ({ ...f, proteinIntakeG: e.target.value }))}
              />
            </div>

            <div>
              <label className="field-label flex items-center gap-1">
                <Footprints className="w-3 h-3 text-accent" /> Steps
              </label>
              <input
                type="number"
                min="0"
                step="100"
                className="field-input font-mono"
                placeholder="e.g., 5000"
                value={form.steps}
                onChange={(e) => setForm((f) => ({ ...f, steps: e.target.value }))}
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="field-label">Notes (optional)</label>
              <input
                className="field-input"
                placeholder="Energy level, workout note, sleep quality…"
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              />
            </div>
          </div>
        </section>

        {/* Elastic Habit Pillars (from Journal Page 1) */}
        <section className="xl:col-span-4 card p-5 space-y-3.5">
          <div>
            <h2 className="text-base font-bold text-text-primary">Elastic Habit Pillars</h2>
            <p className="text-xs text-text-secondary">
              Rate your 4 core pillars for the day (optional)
            </p>
          </div>

          <div className="space-y-3">
            {ELASTIC_PILLARS.map((pillar) => {
              const current = form[pillar.key]
              return (
                <div key={pillar.key} className="space-y-1.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-text-secondary">
                    {pillar.label}
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {ELASTIC_LEVELS.map((lvl) => {
                      const active = current === lvl.id
                      return (
                        <button
                          key={lvl.id}
                          type="button"
                          onClick={() =>
                            setForm((f) => ({
                              ...f,
                              [pillar.key]: active ? '' : lvl.id,
                            }))
                          }
                          className={cn(
                            'flex items-center justify-center gap-1 py-1.5 px-1 rounded-lg text-[10.5px] font-semibold border transition-all',
                            active
                              ? lvl.pill
                              : 'border-border-subtle text-text-muted hover:bg-surface-muted',
                          )}
                        >
                          <span
                            className={cn('w-2 h-2 rounded-full shrink-0', active && lvl.id === 'elite' ? 'bg-[#DAF1DE]' : lvl.dot)}
                          />
                          <span className="truncate">{lvl.id === 'none' ? 'Miss' : lvl.label}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      </div>

      {/* Period Summary Stats & Chart */}
      <section className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-text-primary">Progress Trends</h2>
            <p className="text-xs text-text-secondary">
              {summaryStats.loggedDays} of {summaryStats.daysCount} days recorded
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="field-input py-1.5 text-xs w-auto"
              value={chartMetric}
              onChange={(e) => setChartMetric(e.target.value as typeof chartMetric)}
            >
              {Object.entries(metricMeta).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label} ({v.unit})
                </option>
              ))}
            </select>
            <div className="inline-flex p-0.5 rounded-lg bg-surface-muted border border-border-subtle">
              {(['week', 'month'] as const).map((win) => (
                <button
                  key={win}
                  type="button"
                  onClick={() => setSummaryWindow(win)}
                  className={cn(
                    'px-3 py-1 rounded-md text-xs font-semibold transition-colors',
                    summaryWindow === win ? 'bg-surface text-text-primary shadow-xs' : 'text-text-secondary',
                  )}
                >
                  {win === 'week' ? '7 Days' : '30 Days'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <div className="p-3 rounded-xl bg-surface-muted/60">
            <div className="text-[10px] font-bold uppercase text-text-muted">Avg Sleep</div>
            <div className="text-lg font-extrabold font-mono text-text-primary mt-0.5">
              {summaryStats.avgSleep !== null ? `${summaryStats.avgSleep}h` : '—'}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-surface-muted/60">
            <div className="text-[10px] font-bold uppercase text-text-muted">Avg Protein</div>
            <div className="text-lg font-extrabold font-mono text-text-primary mt-0.5">
              {summaryStats.avgProtein !== null ? `${summaryStats.avgProtein}g` : '—'}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-surface-muted/60">
            <div className="text-[10px] font-bold uppercase text-text-muted">Avg Steps</div>
            <div className="text-lg font-extrabold font-mono text-text-primary mt-0.5">
              {summaryStats.avgSteps !== null ? Math.round(summaryStats.avgSteps).toLocaleString() : '—'}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-surface-muted/60">
            <div className="text-[10px] font-bold uppercase text-text-muted">Total Distance</div>
            <div className="text-lg font-extrabold font-mono text-text-primary mt-0.5">
              {summaryStats.totalDist > 0 ? `${summaryStats.totalDist} km` : '—'}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-surface-muted/60 col-span-2 sm:col-span-1">
            <div className="text-[10px] font-bold uppercase text-text-muted">Total Study</div>
            <div className="text-lg font-extrabold font-mono text-text-primary mt-0.5">
              {summaryStats.totalStudy > 0 ? `${summaryStats.totalStudy}h` : '—'}
            </div>
          </div>
        </div>

        <div className="h-[220px]">
          <ResponsiveContainer width="100%" height="100%">
            {chartMetric === 'sleepHours' || chartMetric === 'studyHours' ? (
              <LineChart data={summaryStats.chartData} margin={{ top: 6, right: 8, left: -20, bottom: 0 }}>
                <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10.5, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v) => [`${v} ${metricMeta[chartMetric].unit}`, metricMeta[chartMetric].label]}
                  labelFormatter={(_, payload) => {
                    const p = payload?.[0]?.payload as { fullDate?: string } | undefined
                    return p?.fullDate ? formatDateDisplay(p.fullDate, settings.dateFormat) : ''
                  }}
                />
                <Line
                  type="monotone"
                  dataKey={chartMetric}
                  stroke={metricMeta[chartMetric].color}
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            ) : (
              <BarChart data={summaryStats.chartData} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
                <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10.5, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v) => [`${v} ${metricMeta[chartMetric].unit}`, metricMeta[chartMetric].label]}
                  labelFormatter={(_, payload) => {
                    const p = payload?.[0]?.payload as { fullDate?: string } | undefined
                    return p?.fullDate ? formatDateDisplay(p.fullDate, settings.dateFormat) : ''
                  }}
                />
                <Bar dataKey={chartMetric} fill={metricMeta[chartMetric].color} radius={[6, 6, 0, 0]} maxBarSize={28} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </section>

      {/* Historical Records Table */}
      <section className="card p-5 space-y-3">
        <h2 className="text-base font-bold text-text-primary">Historical Entries</h2>
        {dailyProgressLogs.length === 0 ? (
          <p className="text-xs text-text-muted py-4 text-center">
            No daily progress records yet. Save your first entry above!
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[680px]">
              <thead>
                <tr className="border-b border-border-subtle text-[10.5px] uppercase text-text-muted">
                  <th className="py-2 pr-3 font-bold">Date</th>
                  <th className="py-2 px-2 font-bold">Wake</th>
                  <th className="py-2 px-2 font-bold">Bed</th>
                  <th className="py-2 px-2 font-bold">Sleep</th>
                  <th className="py-2 px-2 font-bold">Study</th>
                  <th className="py-2 px-2 font-bold">Deepwork</th>
                  <th className="py-2 px-2 font-bold">Distance</th>
                  <th className="py-2 px-2 font-bold">Protein</th>
                  <th className="py-2 pl-2 font-bold text-right">Steps</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle font-mono">
                {dailyProgressLogs.slice(0, 31).map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => setSelectedDate(r.logDate)}
                    className={cn(
                      'cursor-pointer hover:bg-surface-muted/60 transition-colors',
                      r.logDate === selectedDate && 'bg-accent-soft/60',
                    )}
                  >
                    <td className="py-2 pr-3 font-sans font-semibold text-text-primary whitespace-nowrap">
                      {formatDateDisplay(r.logDate, settings.dateFormat)}
                    </td>
                    <td className="py-2 px-2 text-text-secondary">
                      {r.wakeUpTime ? formatTimeDisplay(r.wakeUpTime, settings.timeFormat) : '—'}
                    </td>
                    <td className="py-2 px-2 text-text-secondary">
                      {r.bedTime ? formatTimeDisplay(r.bedTime, settings.timeFormat) : '—'}
                    </td>
                    <td className="py-2 px-2">{r.sleepHours !== undefined ? `${r.sleepHours}h` : '—'}</td>
                    <td className="py-2 px-2">{r.studyHours !== undefined ? `${r.studyHours}h` : '—'}</td>
                    <td className="py-2 px-2">{r.deepworkSessions ?? '—'}</td>
                    <td className="py-2 px-2">{r.trackDistanceKm !== undefined ? `${r.trackDistanceKm} km` : '—'}</td>
                    <td className="py-2 px-2">{r.proteinIntakeG !== undefined ? `${r.proteinIntakeG}g` : '—'}</td>
                    <td className="py-2 pl-2 text-right">{r.steps !== undefined ? r.steps.toLocaleString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
