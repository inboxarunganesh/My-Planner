import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useAuth } from './AuthContext'
import { usePlannerData } from './DataContext'
import { ACCENT_PRESETS, DEFAULT_SETTINGS, type AppSettings } from '../types/models'
import { getTodayISO } from '../utils/dates'

export type ToastVariant = 'success' | 'error' | 'info'

export interface ToastItem {
  id: string
  message: string
  variant: ToastVariant
}

export interface ConfirmOptions {
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
}

interface ConfirmState extends ConfirmOptions {
  resolve: (value: boolean) => void
}

interface AppContextValue {
  isReady: boolean
  settings: AppSettings
  resolvedTheme: 'light' | 'dark'
  todayISO: string
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>
  toggleTheme: () => Promise<void>
  toast: (message: string, variant?: ToastVariant) => void
  toasts: ToastItem[]
  dismissToast: (id: string) => void
  confirm: (options: ConfirmOptions) => Promise<boolean>
  confirmState: ConfirmState | null
  resolveConfirm: (value: boolean) => void
}

const AppContext = createContext<AppContextValue | null>(null)
const LOCAL_THEME_KEY = 'my2027_ui_theme'

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const data = usePlannerData()

  const [localTheme, setLocalTheme] = useState<'light' | 'dark' | 'system'>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_THEME_KEY)
      if (saved === 'light' || saved === 'dark' || saved === 'system') return saved
    } catch {
      // ignore storage errors
    }
    return 'light'
  })

  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null)
  const [systemPrefersDark, setSystemPrefersDark] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)').matches : false,
  )

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const listener = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches)
    mq.addEventListener('change', listener)
    return () => mq.removeEventListener('change', listener)
  }, [])

  const settings: AppSettings = useMemo(() => {
    const base = user ? data.settings : { ...DEFAULT_SETTINGS, theme: localTheme }
    return base.accentColor === 'cobalt' ? { ...base, accentColor: 'forest' } : base
  }, [user, data.settings, localTheme])

  const resolvedTheme: 'light' | 'dark' =
    settings.theme === 'system' ? (systemPrefersDark ? 'dark' : 'light') : settings.theme

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', resolvedTheme === 'dark')

    const preset = ACCENT_PRESETS.find((p) => p.id === settings.accentColor) ?? ACCENT_PRESETS[0]
    if (resolvedTheme === 'dark') {
      root.style.setProperty('--accent', preset.dark)
      root.style.setProperty('--accent-hover', preset.darkHover)
      root.style.setProperty('--accent-rgb', preset.darkRgb)
    } else {
      root.style.setProperty('--accent', preset.light)
      root.style.setProperty('--accent-hover', preset.lightHover)
      root.style.setProperty('--accent-rgb', preset.lightRgb)
    }
  }, [resolvedTheme, settings.accentColor])

  const todayISO = useMemo(() => getTodayISO(settings.timezone || 'Asia/Kolkata'), [settings.timezone])

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const toast = useCallback((message: string, variant: ToastVariant = 'success') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
    setToasts((prev) => [...prev.slice(-3), { id, message, variant }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3600)
  }, [])

  const updateSettings = useCallback(
    async (patch: Partial<AppSettings>) => {
      if (patch.theme) {
        setLocalTheme(patch.theme)
        try {
          localStorage.setItem(LOCAL_THEME_KEY, patch.theme)
        } catch {
          // ignore
        }
      }
      if (!user) return
      try {
        await data.updateSettings(patch)
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Failed to save preferences', 'error')
      }
    },
    [user, data.updateSettings, toast],
  )

  const toggleTheme = useCallback(async () => {
    const next = resolvedTheme === 'dark' ? 'light' : 'dark'
    await updateSettings({ theme: next })
  }, [resolvedTheme, updateSettings])

  const confirm = useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setConfirmState({ ...options, resolve })
    })
  }, [])

  const resolveConfirm = useCallback(
    (value: boolean) => {
      if (confirmState) {
        confirmState.resolve(value)
        setConfirmState(null)
      }
    },
    [confirmState],
  )

  const value = useMemo<AppContextValue>(
    () => ({
      isReady: !user || !data.loading,
      settings,
      resolvedTheme,
      todayISO,
      updateSettings,
      toggleTheme,
      toast,
      toasts,
      dismissToast,
      confirm,
      confirmState,
      resolveConfirm,
    }),
    [
      user,
      data.loading,
      settings,
      resolvedTheme,
      todayISO,
      updateSettings,
      toggleTheme,
      toast,
      toasts,
      dismissToast,
      confirm,
      confirmState,
      resolveConfirm,
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
