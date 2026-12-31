import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { AuthLayout } from './AuthLayout'

export function ResetPasswordPage() {
  const { user, loading, updatePassword } = useAuth()
  const navigate = useNavigate()

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    setSubmitting(true)
    const res = await updatePassword(password)
    setSubmitting(false)
    if (res.error) {
      setError(res.error)
      return
    }
    setDone(true)
    window.setTimeout(() => navigate('/', { replace: true }), 1400)
  }

  return (
    <AuthLayout
      title={done ? 'Password updated' : 'Set a new password'}
      subtitle={
        done
          ? 'Your password has been changed securely. Redirecting to your dashboard…'
          : 'Choose a strong new password for your My 2027 account.'
      }
      footer={
        <Link to="/login" className="font-semibold text-accent hover:underline">
          Back to Sign In
        </Link>
      }
    >
      {loading ? (
        <div className="flex items-center justify-center py-8 gap-2 text-sm text-text-secondary">
          <Loader2 className="w-4 h-4 animate-spin" /> Validating recovery link…
        </div>
      ) : !user && !done ? (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-700 dark:text-amber-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              This reset link is invalid or has expired. Please request a new password reset email.
            </p>
          </div>
          <Link to="/forgot-password" className="btn-primary w-full py-2.5">
            Request New Reset Link
          </Link>
        </div>
      ) : done ? (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>Password updated successfully!</span>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>{error}</p>
            </div>
          )}

          <div>
            <label className="field-label" htmlFor="new-password">
              New password
            </label>
            <div className="relative">
              <input
                id="new-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                minLength={6}
                className="field-input pr-10"
                placeholder="At least 6 characters"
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

          <div>
            <label className="field-label" htmlFor="confirm-new-password">
              Confirm new password
            </label>
            <input
              id="confirm-new-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              className="field-input"
              placeholder="Repeat your new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Updating password…
              </>
            ) : (
              <>
                <KeyRound className="w-4 h-4" /> Update Password
              </>
            )}
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
