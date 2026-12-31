import React from 'react'
import { motion } from 'framer-motion'
import {
  Activity,
  Award,
  BookOpen,
  Brain,
  Briefcase,
  Coffee,
  Code2,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  Heart,
  HeartPulse,
  Laptop,
  Leaf,
  Mic,
  Moon,
  Music,
  PenTool,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Sunrise,
  Target,
  Timer,
  User,
  Users,
  Wallet,
  Zap,
} from 'lucide-react'
import { cn } from '../../utils/cn'

export const ICON_MAP: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  Sunrise,
  Code2,
  Laptop,
  BookOpen,
  Dumbbell,
  Footprints,
  Mic,
  ShieldCheck,
  Moon,
  Droplets,
  Flame,
  Target,
  Heart,
  HeartPulse,
  Brain,
  Coffee,
  Music,
  PenTool,
  Sun,
  Timer,
  Zap,
  Leaf,
  Activity,
  Award,
  Sparkles,
  User,
  Briefcase,
  Users,
  Wallet,
  Star,
}

export const HABIT_ICON_NAMES = [
  'Sunrise',
  'Code2',
  'Laptop',
  'BookOpen',
  'Dumbbell',
  'Footprints',
  'Mic',
  'ShieldCheck',
  'Moon',
  'Droplets',
  'Flame',
  'Brain',
  'HeartPulse',
  'PenTool',
  'Timer',
  'Coffee',
  'Music',
  'Leaf',
  'Target',
  'Zap',
]

export function IconByName({
  name,
  className,
  style,
}: {
  name?: string
  className?: string
  style?: React.CSSProperties
}) {
  const Icon = (name && ICON_MAP[name]) || Sparkles
  return <Icon className={className} style={style} />
}

export function PageTransition({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className={cn('space-y-6', className)}
    >
      {children}
    </motion.div>
  )
}

export function CircularProgress({
  value,
  size = 88,
  strokeWidth = 7,
  color = 'var(--accent)',
  trackColor = 'var(--bg-surface-muted)',
  children,
  className,
}: {
  value: number
  size?: number
  strokeWidth?: number
  color?: string
  trackColor?: string
  children?: React.ReactNode
  className?: string
}) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0))
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - clamped / 100)

  return (
    <div
      className={cn('relative inline-flex items-center justify-center shrink-0', className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      {children && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          {children}
        </div>
      )}
    </div>
  )
}

export function ProgressBar({
  value,
  color = 'var(--accent)',
  height = 7,
  className,
}: {
  value: number
  color?: string
  height?: number
  className?: string
}) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0))
  return (
    <div
      className={cn('w-full rounded-full overflow-hidden bg-surface-muted', className)}
      style={{ height }}
    >
      <motion.div
        className="h-full rounded-full"
        style={{ backgroundColor: color }}
        initial={{ width: 0 }}
        animate={{ width: `${clamped}%` }}
        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode
  title: string
  description: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-2xl border border-dashed border-border-strong bg-surface/60">
      <div className="w-12 h-12 rounded-2xl bg-surface-muted text-text-secondary flex items-center justify-center mb-4">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-text-primary mb-1">{title}</h3>
      <p className="text-sm text-text-secondary max-w-sm mb-5">{description}</p>
      {action}
    </div>
  )
}

export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div className={cn('card p-5 animate-pulse space-y-3', className)}>
      <div className="h-4 w-1/3 rounded bg-surface-muted" />
      <div className="h-7 w-1/2 rounded bg-surface-muted" />
      <div className="h-3 w-full rounded bg-surface-muted" />
    </div>
  )
}

export function PriorityBadge({ priority }: { priority: 'low' | 'medium' | 'high' | 'urgent' }) {
  const styles: Record<string, string> = {
    urgent: 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/20',
    high: 'bg-amber-500/12 text-amber-700 dark:text-amber-400 border-amber-500/20',
    medium: 'bg-[#8EB69B]/20 text-[#163832] dark:text-[#DAF1DE] border-[#8EB69B]/40',
    low: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/18',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize border',
        styles[priority] ?? styles.medium,
      )}
    >
      {priority}
    </span>
  )
}
