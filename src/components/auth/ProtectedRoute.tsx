import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { AlertTriangle } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading, isConfigured, isPasswordRecovery } = useAuth()
  const location = useLocation()

  if (!isConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-canvas text-text-primary">
        <div className="card max-w-md w-full p-7 space-y-4 text-center">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">Supabase Not Configured</h1>
          <p className="text-sm text-text-secondary leading-relaxed">
            Set <code className="font-mono text-xs px-1 py-0.5 rounded bg-surface-muted">VITE_SUPABASE_URL</code>{' '}
            and{' '}
            <code className="font-mono text-xs px-1 py-0.5 rounded bg-surface-muted">
              VITE_SUPABASE_PUBLISHABLE_KEY
            </code>{' '}
            in your <code className="font-mono text-xs">.env.local</code> file (or Vercel Environment
            Variables) and restart the server.
          </p>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-canvas text-text-secondary">
        <div className="w-10 h-10 rounded-2xl accent-gradient flex items-center justify-center text-white font-display font-extrabold text-sm animate-pulse shadow-md">
          27
        </div>
        <p className="text-sm font-medium">Checking your session…</p>
      </div>
    )
  }

  if (isPasswordRecovery && location.pathname !== '/reset-password') {
    return <Navigate to="/reset-password" replace />
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }

  return <>{children}</>
}
