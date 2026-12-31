import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, Mail } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { AuthLayout } from './AuthLayout'

export function ForgotPasswordPage() {
  const { resetPasswordForEmail } = useAuth()
  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!email.trim()) {
      setError('Please enter your email address.')
      return
    }
    setSubmitting(true)
    const res = await resetPasswordForEmail(email)
    setSubmitting(false)
    if (res.error) {
      setError(res.error)
      return
    }
    setSent(true)
  }

  return (
    <AuthLayout
      title={sent ? 'Reset link sent' : 'Reset your password'}
      subtitle={
        sent
          ? `If an account exists for ${email}, we sent a password reset link. Check your inbox and spam folder.`
          : 'Enter the email address linked to your account and we’ll send you a secure recovery link.'
      }
      footer={
        <Link to="/login" className="inline-flex items-center gap-1 font-semibold text-accent hover:underline">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
        </Link>
      }
    >
      {sent ? (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2.5">
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Open the link from your email to choose a new password. The link will bring you right
            back to this app.
          </p>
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
            <label className="field-label" htmlFor="forgot-email">
              Email address
            </label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              required
              className="field-input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Sending link…
              </>
            ) : (
              <>
                <Mail className="w-4 h-4" /> Send Reset Link
              </>
            )}
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
