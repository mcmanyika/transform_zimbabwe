'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

/** Deep link → homepage with Raise an Issue modal open. */
export default function RaiseAnIssuePage() {
  const router = useRouter()

  useEffect(() => {
    router.replace('/?raise-issue=1')
  }, [router])

  return (
    <main className="flex min-h-screen items-center justify-center bg-white text-sm text-slate-500">
      Opening Raise an Issue…
    </main>
  )
}
