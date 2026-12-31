import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Award, CheckCircle2, Lock, Sparkles, Trophy } from 'lucide-react'
import { usePlannerData } from '../context/DataContext'
import { useApp } from '../context/AppContext'
import { computeAchievements, type BadgeCategory } from '../utils/achievements'
import { formatDateDisplay } from '../utils/dates'
import { triggerCelebration } from '../utils/stats'
import {
  CircularProgress,
  IconByName,
  PageTransition,
  ProgressBar,
} from '../components/ui/MotionPrimitives'
import { cn } from '../utils/cn'

const TIER_STYLES: Record<
  'bronze' | 'silver' | 'gold' | 'emerald',
  { bg: string; ring: string; label: string; iconBg: string }
> = {
  bronze: {
    bg: 'from-[#8C5E3C]/15 to-[#8C5E3C]/5',
    ring: 'border-[#B8845C]/35',
    label: 'text-[#8C5E3C] dark:text-[#DEB08B]',
    iconBg: 'bg-gradient-to-br from-[#A6744C] to-[#744827]',
  },
  silver: {
    bg: 'from-[#64748B]/15 to-[#64748B]/5',
    ring: 'border-[#94A3B8]/40',
    label: 'text-[#475569] dark:text-[#CBD5E1]',
    iconBg: 'bg-gradient-to-br from-[#94A3B8] to-[#475569]',
  },
  gold: {
    bg: 'from-[#D9A441]/18 to-[#D9A441]/5',
    ring: 'border-[#D9A441]/45',
    label: 'text-[#9A6F18] dark:text-[#F0CA7A]',
    iconBg: 'bg-gradient-to-br from-[#E5B85B] to-[#B58122]',
  },
  emerald: {
    bg: 'from-[#163832]/16 to-[#235347]/8 dark:from-[#8EB69B]/18 dark:to-[#163832]/15',
    ring: 'border-[#235347]/40 dark:border-[#8EB69B]/45',
    label: 'text-[#163832] dark:text-[#DAF1DE]',
    iconBg: 'bg-gradient-to-br from-[#235347] to-[#051F20]',
  },
}

export function AchievementsPage() {
  const { settings, todayISO, toast } = useApp()
  const {
    habits,
    habitLogs,
    tasks,
    goals,
    notes,
    visionItems,
    countdowns,
    weeklyReflections,
    achievements,
    unlockAchievement,
    phase3Ready,
  } = usePlannerData()

  const [filter, setFilter] = useState<'All' | 'Unlocked' | 'Locked' | BadgeCategory>('All')

  const badges = useMemo(
    () =>
      computeAchievements({
        habits,
        habitLogs,
        tasks,
        goals,
        notes,
        visionItems,
        countdowns,
        weeklyReflections,
        storedUnlocks: achievements,
        todayISO,
      }),
    [habits, habitLogs, tasks, goals, notes, visionItems, countdowns, weeklyReflections, achievements, todayISO],
  )

  // Persist newly earned unlocks silently to Supabase if Migration 3 is live
  useEffect(() => {
    if (!phase3Ready) return
    const newlyEarned = badges.filter(
      (b) => b.current >= b.definition.target && !achievements.some((u) => u.badgeKey === b.definition.key),
    )
    if (newlyEarned.length === 0) return
    for (const b of newlyEarned) {
      void unlockAchievement(b.definition.key).catch(() => {})
    }
    if (settings.soundEffects && newlyEarned.length > 0) {
      triggerCelebration('big')
      toast(`🏆 Unlocked badge: ${newlyEarned[0].definition.title}!`)
    }
  }, [badges, phase3Ready, achievements.length])

  const unlockedCount = badges.filter((b) => b.unlocked).length
  const pct = Math.round((unlockedCount / Math.max(1, badges.length)) * 100)

  const filtered = badges.filter((b) => {
    if (filter === 'Unlocked') return b.unlocked
    if (filter === 'Locked') return !b.unlocked
    if (filter !== 'All' && b.definition.category !== filter) return false
    return true
  })

  return (
    <PageTransition>
      {/* Hero Summary */}
      <section className="card-forest-hero p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="relative z-10 space-y-2 max-w-xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#DAF1DE]/80">
            <Trophy className="w-3.5 h-3.5 text-[#D9A441]" />
            Consistency Rewards
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Achievements &amp; Badges
          </h1>
          <p className="text-sm text-[#DAF1DE]/80 leading-relaxed">
            Every badge below unlocks automatically from your real streaks, check-ins, goals, tasks,
            and reflections across 2027.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-5 shrink-0">
          <div className="text-right hidden sm:block">
            <div className="text-3xl font-extrabold font-mono text-white tabular-nums">
              {unlockedCount} / {badges.length}
            </div>
            <div className="text-xs text-[#DAF1DE]/75 font-medium">Badges Unlocked</div>
          </div>
          <CircularProgress
            value={pct}
            size={84}
            strokeWidth={7}
            color="#D9A441"
            trackColor="rgba(218, 241, 222, 0.16)"
          >
            <span className="text-sm font-extrabold font-mono text-white">{pct}%</span>
          </CircularProgress>
        </div>
      </section>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {(['All', 'Unlocked', 'Locked', 'Streaks', 'Habits', 'Tasks', 'Goals', 'Mindset', 'Planning'] as const).map(
          (f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                'px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all',
                filter === f
                  ? 'bg-[#163832] dark:bg-[#8EB69B] text-white dark:text-[#051F20] border-transparent'
                  : 'bg-surface border-border-subtle text-text-secondary hover:border-border-strong',
              )}
            >
              {f}
            </button>
          ),
        )}
      </div>

      {/* Badge Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((b) => {
          const tier = TIER_STYLES[b.definition.tier]
          return (
            <motion.div
              key={b.definition.key}
              whileHover={{ y: -2 }}
              className={cn(
                'rounded-2xl p-5 border transition-all flex flex-col gap-4',
                b.unlocked
                  ? `bg-gradient-to-br ${tier.bg} ${tier.ring} shadow-sm`
                  : 'bg-surface border-border-subtle opacity-80',
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div
                  className={cn(
                    'w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-sm shrink-0',
                    b.unlocked ? tier.iconBg : 'bg-surface-muted text-text-muted',
                  )}
                >
                  {b.unlocked ? (
                    <IconByName name={b.definition.icon} className="w-6 h-6" />
                  ) : (
                    <Lock className="w-5 h-5" />
                  )}
                </div>
                <span
                  className={cn(
                    'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold uppercase tracking-wider border',
                    b.unlocked
                      ? `${tier.label} border-current/25 bg-surface/60`
                      : 'text-text-muted border-border-subtle bg-surface-muted',
                  )}
                >
                  {b.unlocked ? (
                    <>
                      <CheckCircle2 className="w-3 h-3" /> {b.definition.tier}
                    </>
                  ) : (
                    b.definition.category
                  )}
                </span>
              </div>

              <div className="space-y-1">
                <h3 className="font-bold text-base text-text-primary flex items-center gap-1.5">
                  {b.definition.title}
                  {b.unlocked && <Sparkles className="w-3.5 h-3.5 text-[#D9A441]" />}
                </h3>
                <p className="text-xs text-text-secondary leading-relaxed">
                  {b.definition.description}
                </p>
              </div>

              <div className="space-y-1.5 mt-auto pt-2">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-text-secondary font-semibold">
                    {Math.min(b.current, b.definition.target)} / {b.definition.target}{' '}
                    {b.definition.unit}
                  </span>
                  <span className="font-bold text-text-primary">{b.progressPct}%</span>
                </div>
                <ProgressBar
                  value={b.progressPct}
                  color={
                    b.unlocked
                      ? b.definition.tier === 'gold'
                        ? '#D9A441'
                        : '#163832'
                      : 'var(--text-muted)'
                  }
                  height={6}
                />
                {b.unlocked && b.unlockedAt && (
                  <div className="text-[10.5px] text-text-muted pt-1 flex items-center gap-1">
                    <Award className="w-3 h-3 text-[#D9A441]" />
                    Unlocked {formatDateDisplay(b.unlockedAt.slice(0, 10), settings.dateFormat)}
                  </div>
                )}
              </div>
            </motion.div>
          )
        })}
      </div>
    </PageTransition>
  )
}
