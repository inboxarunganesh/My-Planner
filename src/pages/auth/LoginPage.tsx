import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, LogIn, Mail } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { AuthLayout } from './AuthLayout'

export function LoginPage() {
  const { user, signIn, resendVerification } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from || '/'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [needsVerify, setNeedsVerify] = useState(false)
  const [resendMsg, setResendMsg] = useState<string | null>(null)

  if (user) return <Navigate to={from} replace />

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setResendMsg(null)
    setNeedsVerify(false)
    if (!email.trim() || !password) {
      setError('Please enter both your email and password.')
      return
    }
    setSubmitting(true)
    const res = await signIn(email, password)
    setSubmitting(false)
    if (res.error) {
      setError(res.error)
      setNeedsVerify(Boolean(res.needsEmailVerification))
      return
    }
    navigate(from, { replace: true })
  }

  async function handleResend() {
    if (!email.trim()) return
    setResendMsg(null)
    const res = await resendVerification(email)
    if (res.error) setError(res.error)
    else setResendMsg('Verification email sent! Please check your inbox and spam folder.')
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to access your private 2027 planner synced securely with Supabase."
      footer={
        <>
          Don’t have an account?{' '}
          <Link to="/register" className="font-semibold text-accent hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <p>{error}</p>
              {needsVerify && (
                <button
                  type="button"
                  onClick={() => void handleResend()}
                  className="inline-flex items-center gap-1 font-semibold underline hover:opacity-80"
                >
                  <Mail className="w-3.5 h-3.5" /> Resend verification email
                </button>
              )}
            </div>
          </div>
        )}

        {resendMsg && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <p>{resendMsg}</p>
          </div>
        )}

        <div>
          <label className="field-label" htmlFor="login-email">
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            className="field-input"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="field-label mb-0" htmlFor="login-password">
              Password
            </label>
            <Link to="/forgot-password" className="text-xs font-medium text-accent hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              className="field-input pr-10"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-text-muted hover:text-text-primary"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> Signing in…
            </>
          ) : (
            <>
              <LogIn className="w-4 h-4" /> Sign In
            </>
          )}
        </button>
      </form>
    </AuthLayout>
  )
}
