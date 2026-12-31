import React from 'react'
import { motion } from 'framer-motion'
import { Moon, ShieldCheck, Sun } from 'lucide-react'
import { useApp } from '../../context/AppContext'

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
  const { resolvedTheme, toggleTheme } = useApp()

  return (
    <div className="min-h-screen bg-canvas text-text-primary flex flex-col subtle-grain">
      {/* Minimal Top Bar */}
      <div className="flex items-center justify-between px-5 sm:px-8 h-16">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl accent-gradient flex items-center justify-center text-white font-display font-extrabold text-xs tracking-tight shadow-sm">
            27
          </div>
          <div className="leading-tight">
            <div className="font-display font-bold text-[15px] tracking-tight text-text-primary">
              My 2027
            </div>
            <div className="text-[10px] font-medium text-text-muted tracking-wide uppercase">
              Personal Cloud Planner
            </div>
          </div>
        </div>

        <button
          onClick={() => void toggleTheme()}
          className="p-2 rounded-xl bg-surface border border-border-subtle text-text-secondary hover:text-text-primary hover:bg-surface-muted transition-all"
          aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
        >
          {resolvedTheme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Centered Card */}
      <div className="flex-1 flex items-center justify-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-[440px]"
        >
          <div className="card p-7 sm:p-8 space-y-6 shadow-md">
            <div className="space-y-1.5">
              <h1 className="text-2xl font-extrabold tracking-tight text-text-primary">{title}</h1>
              <p className="text-sm text-text-secondary leading-relaxed">{subtitle}</p>
            </div>

            {children}

            {footer && (
              <div className="pt-4 border-t border-border-subtle text-center text-xs text-text-secondary">
                {footer}
              </div>
            )}
          </div>

          <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-text-muted">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>Protected by Supabase Auth &amp; PostgreSQL Row Level Security</span>
          </div>
        </motion.div>
      </div>
    </div>
  )
}
