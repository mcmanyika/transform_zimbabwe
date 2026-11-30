'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import ProtectedRoute from '@/app/components/ProtectedRoute'
import AdminRoute from '@/app/components/AdminRoute'
import DashboardNav from '@/app/components/DashboardNav'
import { getAdminAuthHeaders } from '@/lib/news-monitor/client-auth'
import { categoryLabel } from '@/lib/news-monitor/constants'
import type { IssueCase, NewsMonitorDraft } from '@/types'

export default function NewsMonitorDraftDetailPage() {
  return (
    <ProtectedRoute>
      <AdminRoute>
        <div className="min-h-screen bg-slate-50">
          <div className="border-b bg-white">
            <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-6 sm:px-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Raise an Issue</p>
                <h1 className="text-3xl font-bold">Review draft</h1>
              </div>
              <Link href="/dashboard/admin/raise-issue/news-monitor" className="text-sm font-medium text-slate-600 hover:text-slate-900">
                ← Queue
              </Link>
            </div>
          </div>
          <DashboardNav />
          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
            <DraftDetail />
          </div>
        </div>
      </AdminRoute>
    </ProtectedRoute>
  )
}

function DraftDetail() {
  const params = useParams()
  const router = useRouter()
  const id = String(params?.id || '')
  const [draft, setDraft] = useState<NewsMonitorDraft | null>(null)
  const [suggestedCases, setSuggestedCases] = useState<IssueCase[]>([])
  const [allCases, setAllCases] = useState<IssueCase[]>([])
  const [linkCaseId, setLinkCaseId] = useState('')
  const [dismissReason, setDismissReason] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const load = useCallback(async () => {
    try {
      setLoading(true)
      const headers = await getAdminAuthHeaders()
      const res = await fetch(`/api/news-monitor/drafts/${id}`, { headers })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load')
      setDraft(data.draft)
      setSuggestedCases(data.suggestedCases || [])
      setAllCases(data.allCases || [])
      setLinkCaseId(data.suggestedCases?.[0]?.id || data.allCases?.[0]?.id || '')
      setError('')
    } catch (err: any) {
      setError(err.message || 'Failed to load')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    if (id) void load()
  }, [id, load])

  const act = async (action: string, extra: Record<string, unknown> = {}) => {
    try {
      setBusy(true)
      setMessage('')
      const headers = await getAdminAuthHeaders()
      const res = await fetch(`/api/news-monitor/drafts/${id}/actions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ action, ...extra }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Action failed')
      if (action === 'create_case' || action === 'link_case') {
        setMessage(`Saved to case ${data.caseId}${data.reused ? ' (already linked)' : ''}`)
        router.push(`/dashboard/admin/raise-issue/cases/${data.caseId}`)
        return
      }
      setMessage('Draft dismissed')
      await load()
    } catch (err: any) {
      setError(err.message || 'Action failed')
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <p className="text-slate-600">Loading…</p>
  if (!draft) return <p className="text-red-600">{error || 'Draft not found'}</p>

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_0.9fr]">
      <div className="space-y-4">
        {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        {message && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{message}</div>}

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold">{draft.reviewStatus}</span>
            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">
              {categoryLabel(draft.category)}
            </span>
          </div>
          <h2 className="text-xl font-bold text-slate-900">{draft.title}</h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-700">{draft.summary}</p>
          <a
            href={draft.canonicalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-block text-sm font-semibold text-[#1456c4] hover:underline"
          >
            Open original article →
          </a>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h3 className="mb-3 font-semibold text-slate-900">Extracted facts</h3>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <Fact label="Location" value={[draft.locality, draft.district, draft.province].filter(Boolean).join(', ')} />
            <Fact label="Incident date" value={[draft.incidentDate, draft.incidentDateEnd].filter(Boolean).join(' → ')} />
            <Fact label="Urgency" value={draft.urgency || ''} />
            <Fact label="Impact" value={draft.impactOnResidents || ''} />
            <Fact
              label="Suggested authority"
              value={
                draft.suggestedAuthority
                  ? `${draft.suggestedAuthority}${draft.authorityUnverified ? ' (unverified)' : ''}`
                  : ''
              }
            />
            <Fact label="Why suggested" value={draft.suggestedAuthorityReason || ''} />
            <Fact label="Source" value={draft.publisherName} />
          </dl>
          {draft.missingDetails?.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Missing / verify</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                {draft.missingDetails.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h3 className="mb-3 font-semibold text-slate-900">Possible case matches</h3>
          {suggestedCases.length === 0 ? (
            <p className="text-sm text-slate-500">No strong matches. You can still link to any open case.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {suggestedCases.map((c) => (
                <li key={c.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                  <p className="font-medium">{c.title}</p>
                  <p className="text-xs text-slate-500">
                    {categoryLabel(c.category)} · {[c.locality, c.district, c.province].filter(Boolean).join(', ') || '—'}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
          <h3 className="font-semibold text-slate-900">Actions</h3>
          <button
            type="button"
            disabled={busy || draft.reviewStatus === 'cased'}
            onClick={() => act('create_case')}
            className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            Create Case
          </button>

          <div className="space-y-2">
            <select
              value={linkCaseId}
              onChange={(e) => setLinkCaseId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Select case to link…</option>
              {allCases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={busy || !linkCaseId}
              onClick={() => act('link_case', { caseId: linkCaseId })}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
            >
              Link to Existing Case
            </button>
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-3">
            <textarea
              value={dismissReason}
              onChange={(e) => setDismissReason(e.target.value)}
              placeholder="Dismiss reason"
              rows={2}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="button"
              disabled={busy || !dismissReason.trim()}
              onClick={() => act('dismiss', { reason: dismissReason })}
              className="w-full rounded-lg bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
            >
              Dismiss
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-1 text-slate-800">{value || '—'}</dd>
    </div>
  )
}
