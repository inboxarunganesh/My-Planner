import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { AppProvider, useApp } from './context/AppContext'
import { AppLayout } from './components/layout/AppLayout'
import { ConfirmDialog, ToastContainer } from './components/ui/Feedback'
import { DashboardPage } from './pages/DashboardPage'
import { CalendarPage } from './pages/CalendarPage'
import { HabitsPage } from './pages/HabitsPage'
import { GoalsPage } from './pages/GoalsPage'
import { TasksPage } from './pages/TasksPage'
import { NotesPage } from './pages/NotesPage'
import { FinancePage } from './pages/FinancePage'
import { AnalyticsPage } from './pages/AnalyticsPage'
import { SettingsPage } from './pages/SettingsPage'

function AnimatedRoutes() {
  const location = useLocation()
  const { isReady } = useApp()

  if (!isReady) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-text-secondary">
        <div className="w-10 h-10 rounded-2xl accent-gradient flex items-center justify-center text-white font-display font-extrabold text-sm animate-pulse shadow-md">
          27
        </div>
        <p className="text-sm font-medium">Loading your 2027 planner…</p>
      </div>
    )
  }

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/habits" element={<HabitsPage />} />
        <Route path="/goals" element={<GoalsPage />} />
        <Route path="/tasks" element={<TasksPage />} />
        <Route path="/notes" element={<NotesPage />} />
        <Route path="/finance" element={<FinancePage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppLayout>
          <AnimatedRoutes />
        </AppLayout>
        <ToastContainer />
        <ConfirmDialog />
      </AppProvider>
    </BrowserRouter>
  )
}
