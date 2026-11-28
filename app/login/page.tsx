'use client'

import { Suspense } from 'react'
import LoginForm from '@/app/components/LoginForm'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'

function LoginContent() {
  const searchParams = useSearchParams()
  const returnUrl = searchParams.get('returnUrl')
  const signupHref = returnUrl ? `/signup?returnUrl=${encodeURIComponent(returnUrl)}` : '/signup'

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Link href="/" className="inline-block mb-4">
            <span className="font-display text-lg font-bold uppercase tracking-[0.14em] text-[#0b2f6b]">
              Transform Zimbabwe
            </span>
          </Link>
          <h1 className="mt-4 mb-2 font-display text-3xl font-bold tracking-tight text-[#0a1628]">
            Welcome back
          </h1>
          <p className="text-slate-600">Sign in with your email and password</p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-8 shadow-[0_20px_50px_rgba(10,22,40,0.06)]">
          <LoginForm />
        </div>

        <p className="mt-6 text-center text-sm text-slate-600">
          Don&apos;t have an account?{' '}
          <Link href={signupHref} className="font-semibold text-[#0b2f6b] hover:underline">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mb-4 inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-[#0b2f6b] border-r-transparent"></div>
          <p className="text-slate-600">Loading...</p>
        </div>
      </div>
    }>
      <LoginContent />
    </Suspense>
  )
}
