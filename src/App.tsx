import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { AlertCircle, RefreshCw } from 'lucide-react'
import { AuthProvider } from './context/AuthContext'
import { DataProvider, usePlannerData } from './context/DataContext'
import { AppProvider } from './context/AppContext'
import { ProtectedRoute } from './components/auth/ProtectedRoute'
import { AppLayout } from './components/layout/AppLayout'
import { ConfirmDialog, ToastContainer } from './components/ui/Feedback'
import { LoginPage } from './pages/auth/LoginPage'
import { RegisterPage } from './pages/auth/RegisterPage'
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage'
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage'
import { DashboardPage } from './pages/DashboardPage'
import { CalendarPage } from './pages/CalendarPage'
import { HabitsPage } from './pages/HabitsPage'
import { GoalsPage } from './pages/GoalsPage'
import { TasksPage } from './pages/TasksPage'
import { NotesPage } from './pages/NotesPage'
import { FinancePage } from './pages/FinancePage'
import { AnalyticsPage } from './pages/AnalyticsPage'
import { VisionBoardPage } from './pages/VisionBoardPage'
import { CountdownsPage } from './pages/CountdownsPage'
import { AchievementsPage } from './pages/AchievementsPage'
import { SettingsPage } from './pages/SettingsPage'

function ProtectedAppShell() {
  const location = useLocation()
  const { loading, error, refresh } = usePlannerData()

  return (
    <AppLayout>
      {error && (
        <div className="mb-5 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="truncate">Sync error: {error}</span>
          </div>
          <button onClick={() => void refresh()} className="btn-secondary text-xs py-1">
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-text-secondary">
          <div className="w-11 h-11 rounded-2xl accent-gradient flex items-center justify-center text-[#DAF1DE] font-display font-extrabold text-sm animate-pulse shadow-md">
            27
          </div>
          <p className="text-sm font-medium">Syncing your 2027 planner…</p>
        </div>
      ) : (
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
            <Route path="/vision-board" element={<VisionBoardPage />} />
            <Route path="/countdowns" element={<CountdownsPage />} />
            <Route path="/achievements" element={<AchievementsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AnimatePresence>
      )}
    </AppLayout>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <DataProvider>
          <AppProvider>
            <Routes>
              {/* Public authentication routes */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />

              {/* Protected application routes */}
              <Route
                path="/*"
                element={
                  <ProtectedRoute>
                    <ProtectedAppShell />
                  </ProtectedRoute>
                }
              />
            </Routes>
            <ToastContainer />
            <ConfirmDialog />
          </AppProvider>
        </DataProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
