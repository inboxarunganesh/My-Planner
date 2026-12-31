import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

interface AuthResult {
  error: string | null
  needsEmailVerification?: boolean
}

interface AuthContextValue {
  user: User | null
  session: Session | null
  loading: boolean
  isConfigured: boolean
  isPasswordRecovery: boolean
  clearPasswordRecovery: () => void
  signIn: (email: string, password: string) => Promise<AuthResult>
  signUp: (email: string, password: string, displayName: string) => Promise<AuthResult>
  resendVerification: (email: string) => Promise<AuthResult>
  resetPasswordForEmail: (email: string) => Promise<AuthResult>
  updatePassword: (newPassword: string) => Promise<AuthResult>
  signOut: () => Promise<AuthResult>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function mapAuthError(message: string): string {
  const lower = message.toLowerCase()
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please check your credentials and try again.'
  }
  if (lower.includes('email not confirmed')) {
    return 'Please verify your email address before signing in. You can resend the confirmation email below.'
  }
  if (lower.includes('user already registered')) {
    return 'An account with this email already exists. Try signing in instead.'
  }
  if (lower.includes('password should be at least')) {
    return 'Password must be at least 6 characters long.'
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Too many attempts. Please wait a moment and try again.'
  }
  return message
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false)

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false)
      return
    }

    let active = true

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return
        if (error) {
          console.error('Failed to restore auth session:', error.message)
        }
        setSession(data.session ?? null)
        setUser(data.session?.user ?? null)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    const { data: subscription } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return
      setSession(nextSession ?? null)
      setUser(nextSession?.user ?? null)
      setLoading(false)
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true)
      }
      if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false)
      }
    })

    return () => {
      active = false
      subscription.subscription.unsubscribe()
    }
  }, [])

  const signIn = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase environment variables are not configured.' }
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (error) {
      const needsEmailVerification = error.message.toLowerCase().includes('email not confirmed')
      return { error: mapAuthError(error.message), needsEmailVerification }
    }
    return { error: null }
  }, [])

  const signUp = useCallback(
    async (email: string, password: string, displayName: string): Promise<AuthResult> => {
      if (!isSupabaseConfigured) {
        return { error: 'Supabase environment variables are not configured.' }
      }
      const redirectTo = `${window.location.origin}/login`
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: redirectTo,
          data: {
            display_name: displayName.trim() || undefined,
          },
        },
      })
      if (error) {
        return { error: mapAuthError(error.message) }
      }
      // When email confirmation is enabled, session is null until verified
      const needsEmailVerification = !data.session
      return { error: null, needsEmailVerification }
    },
    [],
  )

  const resendVerification = useCallback(async (email: string): Promise<AuthResult> => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase environment variables are not configured.' }
    }
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: {
        emailRedirectTo: `${window.location.origin}/login`,
      },
    })
    if (error) return { error: mapAuthError(error.message) }
    return { error: null }
  }, [])

  const resetPasswordForEmail = useCallback(async (email: string): Promise<AuthResult> => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase environment variables are not configured.' }
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (error) return { error: mapAuthError(error.message) }
    return { error: null }
  }, [])

  const updatePassword = useCallback(async (newPassword: string): Promise<AuthResult> => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase environment variables are not configured.' }
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) return { error: mapAuthError(error.message) }
    setIsPasswordRecovery(false)
    return { error: null }
  }, [])

  const signOut = useCallback(async (): Promise<AuthResult> => {
    if (!isSupabaseConfigured) return { error: null }
    const { error } = await supabase.auth.signOut()
    if (error) return { error: mapAuthError(error.message) }
    setIsPasswordRecovery(false)
    return { error: null }
  }, [])

  const clearPasswordRecovery = useCallback(() => setIsPasswordRecovery(false), [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      loading,
      isConfigured: isSupabaseConfigured,
      isPasswordRecovery,
      clearPasswordRecovery,
      signIn,
      signUp,
      resendVerification,
      resetPasswordForEmail,
      updatePassword,
      signOut,
    }),
    [
      user,
      session,
      loading,
      isPasswordRecovery,
      clearPasswordRecovery,
      signIn,
      signUp,
      resendVerification,
      resetPasswordForEmail,
      updatePassword,
      signOut,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
