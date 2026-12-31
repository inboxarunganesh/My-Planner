import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, Mail, UserPlus } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { AuthLayout } from './AuthLayout'

export function RegisterPage() {
  const { user, signUp, resendVerification } = useAuth()
  const navigate = useNavigate()

  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [verificationSent, setVerificationSent] = useState(false)
  const [resendInfo, setResendInfo] = useState<string | null>(null)

  if (user && !verificationSent) return <Navigate to="/" replace />

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!displayName.trim()) {
      setError('Please enter your display name.')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    setSubmitting(true)
    const res = await signUp(email, password, displayName)
    setSubmitting(false)
    if (res.error) {
      setError(res.error)
      return
    }
    if (res.needsEmailVerification) {
      setVerificationSent(true)
    } else {
      navigate('/', { replace: true })
    }
  }

  async function handleResend() {
    setResendInfo(null)
    setError(null)
    const res = await resendVerification(email)
    if (res.error) setError(res.error)
    else setResendInfo('Confirmation email resent. Check your inbox and spam folder.')
  }

  return (
    <AuthLayout
      title={verificationSent ? 'Verify your email' : 'Create your account'}
      subtitle={
        verificationSent
          ? `We sent a verification link to ${email}. Confirm your address to activate your private 2027 planner.`
          : 'Start your personal cloud-synced 2027 planner. Your profile and starter categories are created automatically.'
      }
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-accent hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      {verificationSent ? (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-sm text-emerald-700 dark:text-emerald-300 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">Check your inbox</p>
              <p className="text-xs leading-relaxed opacity-90">
                Click the verification link in your email, then return here to sign in.
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>{error}</p>
            </div>
          )}

          {resendInfo && (
            <p className="text-xs text-emerald-600 dark:text-emerald-400 text-center">{resendInfo}</p>
          )}

          <div className="flex flex-col gap-2">
            <button onClick={() => void handleResend()} className="btn-secondary w-full py-2.5">
              <Mail className="w-4 h-4" /> Resend Verification Email
            </button>
            <Link to="/login" className="btn-primary w-full py-2.5">
              Back to Sign In
            </Link>
          </div>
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
            <label className="field-label" htmlFor="reg-name">
              Display name
            </label>
            <input
              id="reg-name"
              type="text"
              autoComplete="name"
              required
              className="field-input"
              placeholder="e.g., Arun"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>

          <div>
            <label className="field-label" htmlFor="reg-email">
              Email address
            </label>
            <input
              id="reg-email"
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
            <label className="field-label" htmlFor="reg-password">
              Password
            </label>
            <div className="relative">
              <input
                id="reg-password"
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
            <label className="field-label" htmlFor="reg-confirm">
              Confirm password
            </label>
            <input
              id="reg-confirm"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              className="field-input"
              placeholder="Repeat your password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Creating account…
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4" /> Create Account
              </>
            )}
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
