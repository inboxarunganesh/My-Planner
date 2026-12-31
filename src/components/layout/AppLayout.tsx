import React, { useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  BarChart3,
  BookOpenText,
  CalendarDays,
  CheckSquare,
  Flame,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Sun,
  Target,
  Wallet,
  X,
} from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { useAuth } from '../../context/AuthContext'
import { get2027Progress, getClockString } from '../../utils/dates'
import { cn } from '../../utils/cn'

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/habits', label: 'Habits', icon: Flame },
  { to: '/goals', label: 'Goals', icon: Target },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare },
  { to: '/notes', label: 'Notes & Journal', icon: BookOpenText },
  { to: '/finance', label: 'Finance', icon: Wallet },
  { to: '/analytics', label: 'Analytics & Reviews', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { settings, resolvedTheme, toggleTheme, todayISO, toast } = useApp()
  const { user, signOut } = useAuth()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [now, setNow] = useState(() => new Date())
  const location = useLocation()
  const navigate = useNavigate()

  async function handleSignOut() {
    const res = await signOut()
    if (res.error) toast(res.error, 'error')
    else {
      toast('Signed out successfully', 'info')
      navigate('/login', { replace: true })
    }
  }

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    setMobileOpen(false)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [location.pathname])

  const annual = get2027Progress(todayISO)
  const clockStr = getClockString(now, settings.timezone, settings.timeFormat)
  const activeItem =
    NAV_ITEMS.find((n) => (n.end ? location.pathname === n.to : location.pathname.startsWith(n.to))) ??
    NAV_ITEMS[0]

  const sidebarContent = (isMobile = false) => {
    const isCollapsed = collapsed && !isMobile
    return (
      <div className="flex flex-col h-full select-none">
        {/* Brand Header */}
        <div
          className={cn(
            'h-16 flex items-center border-b border-border-subtle px-4 shrink-0',
            isCollapsed ? 'justify-center px-2' : 'justify-between',
          )}
        >
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2.5 text-left group"
          >
            <div className="w-8 h-8 rounded-xl accent-gradient flex items-center justify-center text-white font-display font-extrabold text-xs tracking-tight shadow-sm shrink-0">
              27
            </div>
            {!isCollapsed && (
              <div className="leading-tight">
                <div className="font-display font-bold text-[15px] tracking-tight text-text-primary">
                  My 2027
                </div>
                <div className="text-[10px] font-medium text-text-muted tracking-wide uppercase">
                  Life Planner
                </div>
              </div>
            )}
          </button>

          {!isMobile && !isCollapsed && (
            <button
              onClick={() => setCollapsed(true)}
              className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface-muted transition-colors"
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
          {isMobile && (
            <button
              onClick={() => setMobileOpen(false)}
              className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface-muted"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const isActive = item.end
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to)
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={isCollapsed ? item.label : undefined}
                className={cn(
                  'relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] font-medium transition-colors group',
                  isCollapsed && 'justify-center px-2',
                  isActive
                    ? 'text-accent font-semibold'
                    : 'text-text-secondary hover:text-text-primary hover:bg-surface-muted/80',
                )}
              >
                {isActive && (
                  <motion.div
                    layoutId={isMobile ? 'mobile-nav-pill' : 'desktop-nav-pill'}
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-xl bg-accent-soft border border-accent-border/70"
                  />
                )}
                <Icon
                  className={cn(
                    'w-[18px] h-[18px] relative z-10 shrink-0 transition-transform group-hover:scale-105',
                    isActive ? 'text-accent' : 'text-text-muted group-hover:text-text-primary',
                  )}
                />
                {!isCollapsed && <span className="relative z-10 truncate">{item.label}</span>}
              </NavLink>
            )
          })}
        </nav>

        {/* Bottom 2027 Progress Mini-Card & Profile */}
        <div className="p-3 border-t border-border-subtle space-y-2.5 shrink-0">
          {!isCollapsed && (
            <div className="rounded-xl p-3 bg-surface-muted/70 border border-border-subtle">
              <div className="flex items-center justify-between text-[11px] font-semibold mb-1.5">
                <span className="text-text-secondary">
                  {annual.status === 'upcoming' ? '2027 Countdown' : '2027 Progress'}
                </span>
                <span className="font-mono text-accent tabular-nums">
                  {annual.status === 'upcoming'
                    ? `${annual.daysUntilStart}d`
                    : `${annual.percent}%`}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-border-subtle overflow-hidden">
                <div
                  className="h-full rounded-full bg-accent transition-all duration-700"
                  style={{
                    width:
                      annual.status === 'upcoming'
                        ? '4%'
                        : `${Math.max(2, annual.percent)}%`,
                  }}
                />
              </div>
              <div className="text-[10.5px] text-text-muted mt-1.5">
                {annual.status === 'upcoming'
                  ? `Starts Jan 1, 2027 (${annual.daysUntilStart} ${annual.daysUntilStart === 1 ? 'day' : 'days'})`
                  : `${annual.daysElapsed} of ${annual.totalDays} days elapsed`}
              </div>
            </div>
          )}

          {isCollapsed && !isMobile ? (
            <div className="flex flex-col items-center gap-1.5">
              <button
                onClick={() => void handleSignOut()}
                className="w-full flex items-center justify-center p-2 rounded-xl text-text-muted hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
              <button
                onClick={() => setCollapsed(false)}
                className="w-full flex items-center justify-center p-2 rounded-xl text-text-muted hover:text-text-primary hover:bg-surface-muted transition-colors"
                title="Expand sidebar"
                aria-label="Expand sidebar"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1">
              <button
                onClick={() => navigate('/settings')}
                className="flex-1 min-w-0 flex items-center gap-2.5 p-2 rounded-xl hover:bg-surface-muted transition-colors text-left"
              >
                {settings.profileImage ? (
                  <img
                    src={settings.profileImage}
                    alt={settings.profileName}
                    className="w-8 h-8 rounded-full object-cover border border-border-subtle shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-accent-soft text-accent font-bold text-xs flex items-center justify-center shrink-0">
                    {(settings.profileName || user?.email || 'U').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-text-primary truncate">
                    {settings.profileName || 'Personal'}
                  </div>
                  <div className="text-[10.5px] text-text-muted truncate">
                    {user?.email || settings.timezone}
                  </div>
                </div>
              </button>
              <button
                onClick={() => void handleSignOut()}
                className="p-2 rounded-xl text-text-muted hover:text-rose-500 hover:bg-rose-500/10 transition-colors shrink-0"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex bg-canvas text-text-primary">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={cn(
          'hidden lg:block sticky top-0 h-screen shrink-0 border-r border-border-subtle transition-[width] duration-200 ease-out z-30',
          collapsed ? 'w-[72px]' : 'w-[248px]',
        )}
        style={{ backgroundColor: 'var(--bg-sidebar)' }}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative z-10 w-[264px] h-full border-r border-border-strong shadow-2xl"
              style={{ backgroundColor: 'var(--bg-sidebar)' }}
            >
              {sidebarContent(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Glass Header */}
        <header className="sticky top-0 z-20 h-16 glass-header flex items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl text-text-secondary hover:text-text-primary hover:bg-surface-muted transition-colors"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-display font-bold text-[15px] sm:text-base text-text-primary truncate">
                {activeItem.label}
              </span>
              <span className="hidden sm:inline-block text-[11px] font-mono font-medium px-2 py-0.5 rounded-full bg-surface-muted text-text-muted border border-border-subtle">
                IST
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface border border-border-subtle font-mono text-xs font-medium text-text-secondary tabular-nums shadow-xs"
              title={`Current time in ${settings.timezone}`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {clockStr}
            </div>

            <button
              onClick={() => void toggleTheme()}
              className="p-2 rounded-xl bg-surface border border-border-subtle text-text-secondary hover:text-text-primary hover:bg-surface-muted transition-all active:scale-95"
              title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
              aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  )
}
