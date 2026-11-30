'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import ProtectedRoute from '@/app/components/ProtectedRoute'
import AdminRoute from '@/app/components/AdminRoute'
import DashboardNav from '@/app/components/DashboardNav'
import { getAdminAuthHeaders } from '@/lib/news-monitor/client-auth'
import { categoryLabel } from '@/lib/news-monitor/constants'
import type { IssueCase } from '@/types'

export default function IssueCasesPage() {
  return (
    <ProtectedRoute>
      <AdminRoute>
        <div className="min-h-screen bg-slate-50">
          <div className="border-b bg-white">
            <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-6 sm:px-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Raise an Issue</p>
                <h1 className="text-3xl font-bold">Cases</h1>
              </div>
              <Link href="/dashboard/admin/raise-issue/news-monitor" className="text-sm font-medium text-slate-600 hover:text-slate-900">
                ← News Monitor
              </Link>
            </div>
          </div>
          <DashboardNav />
          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
            <CasesList />
          </div>
        </div>
      </AdminRoute>
    </ProtectedRoute>
  )
}

function CasesList() {
  const [cases, setCases] = useState<IssueCase[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      setLoading(true)
      const headers = await getAdminAuthHeaders()
      const res = await fetch('/api/news-monitor/cases', { headers })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load')
      setCases(data.cases || [])
      setError('')
    } catch (err: any) {
      setError(err.message || 'Failed to load')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  if (loading) return <p className="text-slate-600">Loading cases…</p>
  if (error) return <p className="text-red-600">{error}</p>

  if (!cases.length) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-slate-600">
        No cases yet. Create one from a News Monitor draft.
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <table className="min-w-full text-left text-sm">
        <thead className="border-b bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3">Case</th>
            <th className="px-4 py-3">Category</th>
            <th className="px-4 py-3">Location</th>
            <th className="px-4 py-3">Authority</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Follow-up</th>
          </tr>
        </thead>
        <tbody>
          {cases.map((c) => (
            <tr key={c.id} className="border-b last:border-0 hover:bg-slate-50">
              <td className="px-4 py-3">
                <Link href={`/dashboard/admin/raise-issue/cases/${c.id}`} className="font-medium text-slate-900 hover:underline">
                  {c.title}
                </Link>
                <p className="mt-1 text-xs text-slate-500">{c.origin} · {c.sourceArticleIds?.length || 0} source(s)</p>
              </td>
              <td className="px-4 py-3">{categoryLabel(c.category)}</td>
              <td className="px-4 py-3 text-slate-600">
                {[c.locality, c.district, c.province].filter(Boolean).join(', ') || '—'}
              </td>
              <td className="px-4 py-3 text-slate-600">{c.authorityContacted || c.responsibleAuthority || '—'}</td>
              <td className="px-4 py-3">
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold">{c.status}</span>
              </td>
              <td className="px-4 py-3 text-slate-600">{c.nextFollowUpAt || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
