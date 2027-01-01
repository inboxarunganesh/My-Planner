import React, { useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Activity,
  BarChart3,
  BookOpenText,
  CalendarDays,
  CheckSquare,
  Clock,
  Flame,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Sun,
  Target,
  Trophy,
  Utensils,
  Wallet,
  X,
} from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { useAuth } from '../../context/AuthContext'
import { get2027Progress, getClockString } from '../../utils/dates'
import { cn } from '../../utils/cn'
import photogravicLogo from '../../assets/photogravic-logo.png'
import photogravicIcon from '../../assets/photogravic-icon.png'

import type { LucideIcon } from 'lucide-react'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
  matchSearch?: string
}

const MENU_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/habits', label: 'Habits', icon: Flame },
  { to: '/notes?tab=nutrition', label: 'Nutrition Log', icon: Utensils, matchSearch: '?tab=nutrition' },
  { to: '/notes?tab=progress', label: 'Daily Progress', icon: Activity, matchSearch: '?tab=progress' },
  { to: '/goals', label: 'Goals', icon: Target },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare },
  { to: '/notes', label: 'Notes & Journal', icon: BookOpenText },
  { to: '/finance', label: 'Finance', icon: Wallet },
  { to: '/analytics', label: 'Analytics & Reviews', icon: BarChart3 },
]

const GROWTH_ITEMS: NavItem[] = [
  { to: '/vision-board', label: 'Vision Board', icon: ImageIcon },
  { to: '/countdowns', label: 'Countdowns', icon: Clock },
  { to: '/achievements', label: 'Achievements', icon: Trophy },
  { to: '/settings', label: 'Settings', icon: Settings },
]

const ALL_NAV_ITEMS: NavItem[] = [...MENU_ITEMS, ...GROWTH_ITEMS]

function isNavItemActive(item: NavItem, pathname: string, search: string): boolean {
  if (item.matchSearch) {
    const basePath = item.to.split('?')[0]
    return pathname === basePath && search === item.matchSearch
  }
  if (item.to === '/notes') {
    return pathname === '/notes' && search !== '?tab=nutrition' && search !== '?tab=progress'
  }
  return item.end ? pathname === item.to : pathname.startsWith(item.to)
}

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
  }, [location.pathname, location.search])

  const annual = get2027Progress(todayISO)
  const clockStr = getClockString(now, settings.timezone, settings.timeFormat)
  const activeItem =
    ALL_NAV_ITEMS.find((n) => isNavItemActive(n, location.pathname, location.search)) ??
    MENU_ITEMS[0]

  const renderGroup = (
    label: string,
    items: typeof MENU_ITEMS,
    isCollapsed: boolean,
    isMobile: boolean,
  ) => (
    <div className="space-y-1">
      {!isCollapsed && (
        <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#8EB69B]/70">
          {label}
        </div>
      )}
      {items.map((item) => {
        const Icon = item.icon
        const isActive = isNavItemActive(item, location.pathname, location.search)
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
                ? 'text-[#051F20] font-bold'
                : 'text-[#DAF1DE]/78 hover:text-white hover:bg-white/8',
            )}
          >
            {isActive && (
              <motion.div
                layoutId={isMobile ? 'mobile-nav-pill' : 'desktop-nav-pill'}
                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                className="absolute inset-0 rounded-xl bg-[#DAF1DE] shadow-sm"
              />
            )}
            <Icon
              className={cn(
                'w-[18px] h-[18px] relative z-10 shrink-0 transition-transform group-hover:scale-105',
                isActive ? 'text-[#0B2B26]' : 'text-[#8EB69B] group-hover:text-[#DAF1DE]',
              )}
            />
            {!isCollapsed && <span className="relative z-10 truncate">{item.label}</span>}
          </NavLink>
        )
      })}
    </div>
  )

  const sidebarContent = (isMobile = false) => {
    const isCollapsed = collapsed && !isMobile
    return (
      <div className="flex flex-col h-full select-none text-[#ECF5EE]">
        {/* Brand Header */}
        <div
          className={cn(
            'h-[80px] flex items-center border-b border-white/10 shrink-0',
            isCollapsed ? 'justify-center px-2' : 'justify-between gap-1.5 pl-3.5 pr-2.5',
          )}
        >
          <button
            onClick={() => navigate('/')}
            className={cn(
              'flex items-center text-left group min-w-0 focus:outline-none',
              !isCollapsed && 'flex-1',
            )}
            aria-label="Go to dashboard"
            title={isCollapsed ? 'Photogravic' : undefined}
          >
            {isCollapsed ? (
              <img
                src={photogravicIcon}
                alt="Photogravic"
                className="w-11 h-11 object-contain select-none rounded-[11px] shadow-md transition-transform duration-150 group-hover:scale-105"
              />
            ) : (
              <img
                src={photogravicLogo}
                alt="Photogravic.com"
                className={cn(
                  'h-auto w-full object-contain object-left select-none transition-transform duration-150 group-hover:scale-[1.02]',
                  isMobile ? 'max-w-[216px]' : 'max-w-[210px]',
                )}
              />
            )}
          </button>

          {!isMobile && !isCollapsed && (
            <button
              onClick={() => setCollapsed(true)}
              className="p-1.5 rounded-lg text-[#8EB69B] hover:text-white hover:bg-white/10 transition-colors shrink-0"
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
          {isMobile && (
            <button
              onClick={() => setMobileOpen(false)}
              className="p-1.5 rounded-lg text-[#8EB69B] hover:text-white hover:bg-white/10 shrink-0"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Grouped Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Main navigation">
          {renderGroup('Menu', MENU_ITEMS, isCollapsed, isMobile)}
          {renderGroup('Growth & Tools', GROWTH_ITEMS, isCollapsed, isMobile)}
        </nav>

        {/* Bottom 2027 Progress Card & Profile */}
        <div className="p-3 border-t border-white/10 space-y-2.5 shrink-0">
          {!isCollapsed && (
            <div className="rounded-2xl p-3.5 bg-white/6 border border-white/10">
              <div className="flex items-center justify-between text-[11px] font-semibold mb-1.5">
                <span className="text-[#DAF1DE]/80">
                  {annual.status === 'upcoming' ? '2027 Countdown' : '2027 Progress'}
                </span>
                <span className="font-mono text-[#D9A441] tabular-nums font-bold">
                  {annual.status === 'upcoming' ? `${annual.daysUntilStart}d` : `${annual.percent}%`}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/12 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#8EB69B] to-[#D9A441] transition-all duration-700"
                  style={{
                    width: annual.status === 'upcoming' ? '6%' : `${Math.max(3, annual.percent)}%`,
                  }}
                />
              </div>
              <div className="text-[10.5px] text-[#8EB69B] mt-1.5">
                {annual.status === 'upcoming'
                  ? `Starts Jan 1, 2027 (${annual.daysUntilStart}d)`
                  : `Day ${annual.daysElapsed} of ${annual.totalDays}`}
              </div>
            </div>
          )}

          {isCollapsed && !isMobile ? (
            <div className="flex flex-col items-center gap-1.5">
              <button
                onClick={() => void handleSignOut()}
                className="w-full flex items-center justify-center p-2 rounded-xl text-[#8EB69B] hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
              <button
                onClick={() => setCollapsed(false)}
                className="w-full flex items-center justify-center p-2 rounded-xl text-[#8EB69B] hover:text-white hover:bg-white/10 transition-colors"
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
                className="flex-1 min-w-0 flex items-center gap-2.5 p-2 rounded-xl hover:bg-white/8 transition-colors text-left"
              >
                {settings.profileImage ? (
                  <img
                    src={settings.profileImage}
                    alt={settings.profileName}
                    className="w-8 h-8 rounded-full object-cover border border-white/20 shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[#8EB69B]/25 text-[#DAF1DE] font-bold text-xs flex items-center justify-center shrink-0">
                    {(settings.profileName || user?.email || 'U').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-white truncate">
                    {settings.profileName || 'Personal'}
                  </div>
                  <div className="text-[10.5px] text-[#8EB69B] truncate">
                    {user?.email || settings.timezone}
                  </div>
                </div>
              </button>
              <button
                onClick={() => void handleSignOut()}
                className="p-2 rounded-xl text-[#8EB69B] hover:text-rose-300 hover:bg-rose-500/15 transition-colors shrink-0"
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
      {/* Desktop Deep Forest Sidebar */}
      <aside
        className={cn(
          'hidden lg:block sticky top-0 h-screen shrink-0 transition-[width] duration-200 ease-out z-30 shadow-xl',
          collapsed ? 'w-[76px]' : 'w-[272px]',
        )}
        style={{
          background: 'linear-gradient(180deg, var(--bg-sidebar) 0%, var(--bg-sidebar-deep) 100%)',
        }}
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
              className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative z-10 w-[280px] h-full shadow-2xl"
              style={{
                background: 'linear-gradient(180deg, var(--bg-sidebar) 0%, var(--bg-sidebar-deep) 100%)',
              }}
            >
              {sidebarContent(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Glass Header */}
        <header className="sticky top-0 z-20 h-[72px] glass-header flex items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl text-text-secondary hover:text-text-primary hover:bg-surface-muted transition-colors"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="font-display font-bold text-base sm:text-lg text-text-primary truncate tracking-tight">
                {activeItem.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div
              className="hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface border border-border-subtle font-mono text-xs font-semibold text-text-secondary tabular-nums shadow-xs"
              title={`Current time in ${settings.timezone}`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {clockStr}
            </div>

            <button
              onClick={() => void toggleTheme()}
              className="p-2.5 rounded-full bg-surface border border-border-subtle text-text-secondary hover:text-text-primary hover:bg-surface-muted transition-all active:scale-95 shadow-xs"
              title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
              aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-4 h-4 text-[#E5B85B]" />
              ) : (
                <Moon className="w-4 h-4 text-[#163832]" />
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
