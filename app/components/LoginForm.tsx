'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/contexts/AuthContext'
import { useRouter, useSearchParams } from 'next/navigation'

export default function LoginForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const { signIn, signInWithGoogle } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const returnUrl = searchParams.get('returnUrl') || '/dashboard'

  const mapAuthError = (err: any, fallback: string) => {
    if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password' || err.code === 'auth/user-not-found') {
      return 'Invalid email or password.'
    }
    if (err.code === 'auth/too-many-requests') {
      return 'Too many attempts. Please try again later.'
    }
    if (err.code === 'auth/invalid-email') {
      return 'Please enter a valid email address.'
    }
    if (err.code === 'auth/configuration-not-found' || err.message?.includes('configuration-not-found')) {
      return 'Firebase is not configured. Please check your environment variables in .env.local'
    }
    if (err.code === 'auth/popup-closed-by-user') {
      return 'Sign in was cancelled. Please try again.'
    }
    if (err.code === 'auth/popup-blocked') {
      return 'Popup was blocked. Please allow popups and try again.'
    }
    if (err.code === 'auth/unauthorized-domain') {
      return 'This domain is not authorized for Google sign-in. Add it in Firebase Authentication → Settings → Authorized domains.'
    }
    return err.message || fallback
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await signIn(email.trim(), password)
      router.push(returnUrl)
    } catch (err: any) {
      setError(mapAuthError(err, 'Failed to sign in'))
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleSignin = async () => {
    setError('')
    setGoogleLoading(true)
    try {
      await signInWithGoogle()
      router.push(returnUrl)
    } catch (err: any) {
      setError(mapAuthError(err, 'Failed to sign in with Google'))
    } finally {
      setGoogleLoading(false)
    }
  }

  const fieldClass =
    'w-full rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-sm text-[#0a1628] outline-none transition placeholder:text-slate-400 focus:border-[#1456c4] focus:bg-white focus:ring-2 focus:ring-[#1456c4]/20'

  return (
    <div className="space-y-5">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
            Email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@email.com"
            className={fieldClass}
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="login-password" className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Password
            </label>
            <Link href="/forgot-password" className="text-xs font-medium text-[#1456c4] hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className={`${fieldClass} pr-12`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading || googleLoading}
          className="inline-flex w-full items-center justify-center rounded-full bg-[#0b2f6b] px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-[#0a285c] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <div className="relative py-1">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-slate-200" />
        </div>
        <div className="relative flex justify-center text-xs uppercase tracking-wider">
          <span className="bg-white px-3 text-slate-400">Or</span>
        </div>
      </div>

      <button
        type="button"
        onClick={handleGoogleSignin}
        disabled={loading || googleLoading}
        className="flex w-full items-center justify-center gap-3 rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
          />
          <path
            fill="#EA4335"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
          />
        </svg>
        {googleLoading ? 'Signing in…' : 'Continue with Google'}
      </button>
    </div>
  )
}
