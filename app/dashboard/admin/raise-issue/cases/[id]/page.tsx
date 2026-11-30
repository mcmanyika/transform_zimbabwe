'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import ProtectedRoute from '@/app/components/ProtectedRoute'
import AdminRoute from '@/app/components/AdminRoute'
import DashboardNav from '@/app/components/DashboardNav'
import { getAdminAuthHeaders } from '@/lib/news-monitor/client-auth'
import { categoryLabel } from '@/lib/news-monitor/constants'
import type { IssueCase, IssueCaseUpdate } from '@/types'

export default function IssueCaseDetailPage() {
  return (
    <ProtectedRoute>
      <AdminRoute>
        <div className="min-h-screen bg-slate-50">
          <div className="border-b bg-white">
            <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-6 sm:px-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Raise an Issue</p>
                <h1 className="text-3xl font-bold">Case detail</h1>
              </div>
              <Link href="/dashboard/admin/raise-issue/cases" className="text-sm font-medium text-slate-600 hover:text-slate-900">
                ← Cases
              </Link>
            </div>
          </div>
          <DashboardNav />
          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
            <CaseDetail />
          </div>
        </div>
      </AdminRoute>
    </ProtectedRoute>
  )
}

function CaseDetail() {
  const params = useParams()
  const id = String(params?.id || '')
  const [issueCase, setIssueCase] = useState<IssueCase | null>(null)
  const [updates, setUpdates] = useState<IssueCaseUpdate[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [form, setForm] = useState({
    status: 'open',
    authorityContacted: '',
    authorityContactDate: '',
    authorityReference: '',
    authorityResponse: '',
    nextFollowUpAt: '',
    responsibleAuthority: '',
  })
  const [updateBody, setUpdateBody] = useState('')
  const [publishUpdate, setPublishUpdate] = useState(false)

  const load = useCallback(async () => {
    try {
      setLoading(true)
      const headers = await getAdminAuthHeaders()
      const res = await fetch(`/api/news-monitor/cases/${id}`, { headers })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load')
      setIssueCase(data.case)
      setUpdates(data.updates || [])
      setForm({
        status: data.case.status || 'open',
        authorityContacted: data.case.authorityContacted || '',
        authorityContactDate: data.case.authorityContactDate || '',
        authorityReference: data.case.authorityReference || '',
        authorityResponse: data.case.authorityResponse || '',
        nextFollowUpAt: data.case.nextFollowUpAt || '',
        responsibleAuthority: data.case.responsibleAuthority || '',
      })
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

  const saveContact = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setSaving(true)
      setMessage('')
      const headers = await getAdminAuthHeaders()
      const res = await fetch(`/api/news-monitor/cases/${id}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Save failed')
      setMessage('Case updated')
      await load()
    } catch (err: any) {
      setError(err.message || 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  const saveUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setSaving(true)
      setMessage('')
      const headers = await getAdminAuthHeaders()
      const res = await fetch(`/api/news-monitor/cases/${id}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          action: 'publish_update',
          body: updateBody,
          isPublished: publishUpdate,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Update failed')
      setUpdateBody('')
      setPublishUpdate(false)
      setMessage(publishUpdate ? 'Public update published' : 'Internal update saved (not published)')
      await load()
    } catch (err: any) {
      setError(err.message || 'Update failed')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <p className="text-slate-600">Loading…</p>
  if (!issueCase) return <p className="text-red-600">{error || 'Case not found'}</p>

  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
      <div className="space-y-4">
        {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        {message && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{message}</div>}

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="mb-2 flex flex-wrap gap-2 text-xs font-semibold">
            <span className="rounded-full bg-slate-100 px-2 py-0.5">{issueCase.status}</span>
            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-blue-700">{categoryLabel(issueCase.category)}</span>
            <span className="rounded-full bg-slate-50 px-2 py-0.5 text-slate-600">{issueCase.origin}</span>
          </div>
          <h2 className="text-xl font-bold">{issueCase.title}</h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-700">{issueCase.summary}</p>
          <p className="mt-3 text-xs text-slate-500">
            {[issueCase.locality, issueCase.district, issueCase.province].filter(Boolean).join(', ') || 'Location unknown'}
            {issueCase.incidentDate ? ` · Incident ${issueCase.incidentDate}` : ''}
          </p>
          <p className="mt-2 text-xs text-slate-500">{issueCase.sourceArticleIds?.length || 0} linked source article(s)</p>
        </div>

        <form onSubmit={saveContact} className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
          <h3 className="font-semibold text-slate-900">Authority contact & follow-up</h3>
          <p className="text-xs text-slate-500">Staff only — never sent automatically by ingestion or AI.</p>
          <select
            value={form.status}
            onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            {['open', 'contacting', 'awaiting_response', 'resolved', 'closed'].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <input
            placeholder="Responsible authority"
            value={form.responsibleAuthority}
            onChange={(e) => setForm((f) => ({ ...f, responsibleAuthority: e.target.value }))}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            placeholder="Authority contacted"
            value={form.authorityContacted}
            onChange={(e) => setForm((f) => ({ ...f, authorityContacted: e.target.value }))}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="date"
            value={form.authorityContactDate}
            onChange={(e) => setForm((f) => ({ ...f, authorityContactDate: e.target.value }))}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            placeholder="Reference number"
            value={form.authorityReference}
            onChange={(e) => setForm((f) => ({ ...f, authorityReference: e.target.value }))}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea
            placeholder="Authority response"
            rows={3}
            value={form.authorityResponse}
            onChange={(e) => setForm((f) => ({ ...f, authorityResponse: e.target.value }))}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <label className="block text-xs font-semibold text-slate-500">Next follow-up date</label>
          <input
            type="date"
            value={form.nextFollowUpAt}
            onChange={(e) => setForm((f) => ({ ...f, nextFollowUpAt: e.target.value }))}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save contact record'}
          </button>
        </form>
      </div>

      <div className="space-y-4">
        <form onSubmit={saveUpdate} className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
          <h3 className="font-semibold text-slate-900">Case update</h3>
          <textarea
            required
            rows={4}
            value={updateBody}
            onChange={(e) => setUpdateBody(e.target.value)}
            placeholder="Verified progress note…"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={publishUpdate} onChange={(e) => setPublishUpdate(e.target.checked)} />
            Publish publicly (explicit only)
          </label>
          <button
            type="submit"
            disabled={saving || !updateBody.trim()}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
          >
            Save update
          </button>
        </form>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h3 className="mb-3 font-semibold text-slate-900">Updates</h3>
          {updates.length === 0 ? (
            <p className="text-sm text-slate-500">No updates yet.</p>
          ) : (
            <ul className="space-y-3">
              {updates.map((u) => (
                <li key={u.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm">
                  <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                    <span>{new Date(u.createdAt as any).toLocaleString()}</span>
                    <span className={u.isPublished ? 'font-semibold text-emerald-700' : ''}>
                      {u.isPublished ? 'Published' : 'Internal'}
                    </span>
                  </div>
                  <p className="text-slate-800">{u.body}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
