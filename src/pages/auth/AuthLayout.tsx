import React from 'react'
import { motion } from 'framer-motion'
import { CheckCircle2, ShieldCheck } from 'lucide-react'
import botanicalBg from '../../assets/auth-botanical.jpg'

const HIGHLIGHTS = [
  'Plan your entire 2027 calendar, birthdays & smart reminders',
  'Build consistent habits with streaks, heatmaps & badges',
  'Curate your Vision Board, Countdowns & Sunday reflections',
  'Encrypted sessions backed by Supabase Row Level Security',
]

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string
  subtitle: string
  children: React.ReactNode
  footer?: React.ReactNode
}) {
  return (
    <div className="min-h-screen relative overflow-hidden flex flex-col bg-[#051F20] text-[#ECF5EE]">
      {/* Full-bleed generated botanical leaf backdrop */}
      <img
        src={botanicalBg}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center scale-[1.02]"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(125deg, rgba(5, 31, 32, 0.84) 0%, rgba(11, 43, 38, 0.68) 48%, rgba(5, 31, 32, 0.82) 100%)',
        }}
      />

      {/* Minimal Top Brand Bar */}
      <header className="relative z-10 flex items-center justify-between px-6 sm:px-10 h-20">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#DAF1DE] flex items-center justify-center text-[#051F20] font-display font-extrabold text-sm tracking-tight shadow-md">
            27
          </div>
          <div className="leading-tight">
            <div className="font-display font-bold text-base tracking-tight text-white">
              My 2027
            </div>
            <div className="text-[10px] font-semibold text-[#8EB69B] tracking-[0.14em] uppercase">
              Personal Life Planner
            </div>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-medium text-[#DAF1DE]/80 px-3 py-1.5 rounded-full bg-white/8 border border-white/15 backdrop-blur-md">
          <ShieldCheck className="w-3.5 h-3.5 text-[#8EB69B]" />
          <span>Supabase Secured</span>
        </div>
      </header>

      {/* Split Editorial Hero + Frosted Glass Auth Card */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-6 sm:px-10 py-8 flex flex-col lg:flex-row items-center justify-between gap-12">
        {/* Left Editorial Intro */}
        <motion.div
          initial={{ opacity: 0, x: -18 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="hidden lg:block max-w-lg space-y-6"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#DAF1DE]/12 border border-[#DAF1DE]/20 text-[11px] font-bold uppercase tracking-[0.12em] text-[#DAF1DE]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#D9A441]" />
            Your 2027 Command Center
          </div>
          <h2 className="text-4xl xl:text-[46px] font-display font-extrabold tracking-tight text-white leading-[1.08]">
            Your calm space for an intentional year.
          </h2>
          <p className="text-[15px] text-[#DAF1DE]/80 leading-relaxed max-w-md">
            Design your days, track meaningful progress, reflect every Sunday, and keep every goal
            and milestone quietly in sync across devices.
          </p>
          <ul className="space-y-3 pt-2">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm text-[#ECF5EE]/90">
                <CheckCircle2 className="w-4 h-4 text-[#8EB69B] shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </motion.div>

        {/* Right Frosted Glass Form Card */}
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-[430px]"
        >
          <div className="rounded-3xl p-7 sm:p-8 space-y-6 bg-[#F8FBF9]/95 dark:bg-[#0B211E]/92 backdrop-blur-xl border border-white/40 dark:border-[#DAF1DE]/18 shadow-2xl text-text-primary">
            <div className="space-y-1.5">
              <h1 className="text-2xl font-extrabold tracking-tight text-[#0B201D] dark:text-white">
                {title}
              </h1>
              <p className="text-sm text-[#435C56] dark:text-[#9BB8AD] leading-relaxed">
                {subtitle}
              </p>
            </div>

            {children}

            {footer && (
              <div className="pt-4 border-t border-border-subtle text-center text-xs text-[#435C56] dark:text-[#9BB8AD]">
                {footer}
              </div>
            )}
          </div>

          <div className="mt-4 flex lg:hidden items-center justify-center gap-1.5 text-[11px] text-[#DAF1DE]/80">
            <ShieldCheck className="w-3.5 h-3.5 text-[#8EB69B]" />
            <span>Protected by Supabase Auth &amp; Row Level Security</span>
          </div>
        </motion.div>
      </main>
    </div>
  )
}
