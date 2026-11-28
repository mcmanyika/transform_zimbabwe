'use client'

import { Suspense } from 'react'
import SignupForm from '@/app/components/SignupForm'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'

function SignupContent() {
  const searchParams = useSearchParams()
  const returnUrl = searchParams.get('returnUrl')
  const refCode = searchParams.get('ref') || undefined
  const loginHref = returnUrl ? `/login?returnUrl=${encodeURIComponent(returnUrl)}` : '/login'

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
            Create account
          </h1>
          <p className="text-slate-600">Sign up with email and password</p>
          {refCode && (
            <p className="mt-2 text-sm font-medium text-emerald-600">
              You&apos;ve been invited! Sign up to get started.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-8 shadow-[0_20px_50px_rgba(10,22,40,0.06)]">
          <SignupForm referralCode={refCode} />
        </div>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{' '}
          <Link href={loginHref} className="font-semibold text-[#0b2f6b] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}

export default function SignupPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mb-4 inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-[#0b2f6b] border-r-transparent"></div>
          <p className="text-slate-600">Loading...</p>
        </div>
      </div>
    }>
      <SignupContent />
    </Suspense>
  )
}
