'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'

function VerifyEmailContent() {
  const { user, loading, resendVerificationEmail, reloadUser, logout } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const returnUrl = searchParams.get('returnUrl')
  const nextPath = returnUrl ? `/welcome?next=${encodeURIComponent(returnUrl)}` : '/welcome'
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [resending, setResending] = useState(false)

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login')
    }
  }, [loading, user, router])

  useEffect(() => {
    if (!loading && user?.emailVerified) {
      router.replace(nextPath)
    }
  }, [loading, user?.emailVerified, router, nextPath])

  useEffect(() => {
    if (!user || user.emailVerified) return

    const interval = setInterval(async () => {
      const verified = await reloadUser()
      if (verified) {
        router.replace(nextPath)
      }
    }, 4000)

    return () => clearInterval(interval)
  }, [user, user?.emailVerified, reloadUser, router, nextPath])

  const handleResend = async () => {
    setError('')
    setStatus('')
    setResending(true)
    try {
      await resendVerificationEmail()
      setStatus('Verification email sent. Check your inbox and spam folder.')
    } catch (err: any) {
      if (err?.code === 'auth/too-many-requests') {
        setError('Too many emails sent. Please wait a few minutes and try again.')
      } else {
        setError(err?.message || 'Could not resend verification email.')
      }
    } finally {
      setResending(false)
    }
  }

  const handleRefresh = async () => {
    setError('')
    const verified = await reloadUser()
    if (verified) {
      router.replace(nextPath)
    } else {
      setStatus('Email is not verified yet. Click the link in your inbox, then try again.')
    }
  }

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mb-4 inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-slate-900 border-r-transparent" />
          <p className="text-slate-600">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Link href="/" className="inline-block mb-4">
            <img
              src="/images/logo.png"
              alt="Transform Zimbabwe Logo"
              className="mx-auto h-24 w-24 rounded-md object-contain"
            />
          </Link>
          <h1 className="mb-2 text-3xl font-bold">Verify your email</h1>
          <p className="text-slate-600">Confirm your address before using your account.</p>
        </div>

        <div className="rounded-2xl border bg-white p-8 shadow-sm">
          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
              {error}
            </div>
          )}
          {status && (
            <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              {status}
            </div>
          )}

          <p className="text-sm text-slate-700 leading-relaxed">
            We sent a verification link to{' '}
            <strong className="text-slate-900">{user.email}</strong>. Open that email and click
            the link, then return here.
          </p>

          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={handleRefresh}
              className="w-full rounded-lg bg-slate-900 px-6 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
            >
              I&apos;ve verified my email
            </button>
            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className="w-full rounded-lg border-2 border-slate-300 px-6 py-3 text-sm font-semibold hover:bg-slate-50 transition-colors disabled:opacity-50"
            >
              {resending ? 'Sending...' : 'Resend verification email'}
            </button>
          </div>
        </div>

        <p className="mt-6 text-center text-sm text-slate-600">
          Wrong account?{' '}
          <button
            type="button"
            onClick={() => logout().then(() => router.push('/login'))}
            className="font-semibold text-slate-900 hover:underline"
          >
            Sign out
          </button>
        </p>
      </div>
    </div>
  )
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50">
          <div className="text-center">
            <div className="mb-4 inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-slate-900 border-r-transparent" />
            <p className="text-slate-600">Loading...</p>
          </div>
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  )
}
