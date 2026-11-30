'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import ProtectedRoute from '@/app/components/ProtectedRoute'
import AdminRoute from '@/app/components/AdminRoute'
import DashboardNav from '@/app/components/DashboardNav'
import { getAdminAuthHeaders } from '@/lib/news-monitor/client-auth'
import { ISSUE_CATEGORIES, categoryLabel } from '@/lib/news-monitor/constants'
import type { NewsMonitorDraft, NewsMonitorRun, NewsMonitorSource } from '@/types'

export default function NewsMonitorPage() {
  return (
    <ProtectedRoute>
      <AdminRoute>
        <div className="min-h-screen bg-slate-50">
          <div className="border-b bg-white">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-6 sm:px-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Raise an Issue</p>
                <h1 className="text-3xl font-bold">News Monitor</h1>
              </div>
              <div className="flex flex-wrap gap-3 text-sm font-medium">
                <Link href="/dashboard/admin/raise-issue/sources" className="text-slate-600 hover:text-slate-900">
                  Sources
                </Link>
                <Link href="/dashboard/admin/raise-issue/cases" className="text-slate-600 hover:text-slate-900">
                  Cases
                </Link>
              </div>
            </div>
          </div>
          <DashboardNav />
          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
            <NewsMonitorQueue />
          </div>
        </div>
      </AdminRoute>
    </ProtectedRoute>
  )
}

function NewsMonitorQueue() {
  const [drafts, setDrafts] = useState<NewsMonitorDraft[]>([])
  const [runs, setRuns] = useState<NewsMonitorRun[]>([])
  const [sources, setSources] = useState<NewsMonitorSource[]>([])
  const [loading, setLoading] = useState(true)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')
  const [runMessage, setRunMessage] = useState('')
  const [status, setStatus] = useState('pending')
  const [sourceId, setSourceId] = useState('')
  const [category, setCategory] = useState('')
  const [location, setLocation] = useState('')
  const [manualOpen, setManualOpen] = useState(false)

  const load = useCallback(async () => {
    try {
      setLoading(true)
      const headers = await getAdminAuthHeaders()
      const params = new URLSearchParams({ includeRuns: '1' })
      if (status) params.set('status', status)
      if (sourceId) params.set('sourceId', sourceId)
      if (category) params.set('category', category)
      if (location) params.set('location', location)

      const [draftsRes, sourcesRes] = await Promise.all([
        fetch(`/api/news-monitor/drafts?${params}`, { headers }),
        fetch('/api/news-monitor/sources', { headers }),
      ])
      const draftsData = await draftsRes.json()
      const sourcesData = await sourcesRes.json()
      if (!draftsRes.ok || !draftsData.success) throw new Error(draftsData.error || 'Failed to load drafts')
      setDrafts(draftsData.drafts || [])
      setRuns(draftsData.runs || [])
      setSources(sourcesData.sources || [])
      setError('')
    } catch (err: any) {
      setError(err.message || 'Failed to load')
    } finally {
      setLoading(false)
    }
  }, [status, sourceId, category, location])

  useEffect(() => {
    void load()
  }, [load])

  const runNow = async () => {
    try {
      setRunning(true)
      setRunMessage('')
      const headers = await getAdminAuthHeaders()
      const res = await fetch('/api/news-monitor/run', {
        method: 'POST',
        headers,
        body: JSON.stringify({}),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Run failed')
      const summary = (data.sourceResults || [])
        .map(
          (r: any) =>
            `${r.publisherName}: ${r.ok ? 'ok' : 'fail'} (new ${r.articlesNew}, drafts ${r.draftsCreated})${r.error ? ` — ${r.error}` : ''}`
        )
        .join('\n')
      setRunMessage(`Run ${data.runId} completed.\n${summary || 'No enabled sources.'}`)
      await load()
    } catch (err: any) {
      setError(err.message || 'Run failed')
    } finally {
      setRunning(false)
    }
  }

  return (
    <div>
      {error && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {runMessage && (
        <pre className="mb-4 whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700">
          {runMessage}
        </pre>
      )}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Private review drafts from news ingestion. Ingestion never contacts authorities or publishes updates.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setManualOpen(true)}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Manual article
          </button>
          <button
            type="button"
            disabled={running}
            onClick={runNow}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {running ? 'Running…' : 'Run Now'}
          </button>
        </div>
      </div>

      <div className="mb-6 grid gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-4">
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
          <option value="">All statuses</option>
          <option value="pending">pending</option>
          <option value="cased">cased</option>
          <option value="linked">linked</option>
          <option value="dismissed">dismissed</option>
        </select>
        <select value={sourceId} onChange={(e) => setSourceId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
          <option value="">All sources</option>
          {sources.map((s) => (
            <option key={s.id} value={s.id}>
              {s.publisherName}
            </option>
          ))}
        </select>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
          <option value="">All categories</option>
          {ISSUE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {categoryLabel(c)}
            </option>
          ))}
        </select>
        <input
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Filter location"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      {runs[0] && (
        <div className="mb-6 rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
          <p className="font-semibold text-slate-900">Latest run</p>
          <p>
            {runs[0].status} · {new Date(runs[0].startedAt as any).toLocaleString()} · triggered by {runs[0].triggeredBy}
          </p>
        </div>
      )}

      {loading ? (
        <p className="text-slate-600">Loading drafts…</p>
      ) : drafts.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-slate-600">
          No drafts match these filters. Enable an RSS source and Run Now, or add a manual article.
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Issue</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Authority</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {drafts.map((draft) => (
                <tr key={draft.id} className="border-b last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Link href={`/dashboard/admin/raise-issue/news-monitor/${draft.id}`} className="font-medium text-slate-900 hover:underline">
                      {draft.title}
                    </Link>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500">{draft.summary}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {[draft.locality, draft.district, draft.province].filter(Boolean).join(', ') || '—'}
                  </td>
                  <td className="px-4 py-3">{categoryLabel(draft.category)}</td>
                  <td className="px-4 py-3">{draft.publisherName}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {draft.incidentDate || (draft.publishedAt ? new Date(draft.publishedAt as any).toLocaleDateString() : '—')}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {draft.suggestedAuthority || '—'}
                    {draft.authorityUnverified && draft.suggestedAuthority ? (
                      <span className="ml-1 text-[10px] uppercase text-amber-600">unverified</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                      {draft.reviewStatus}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {manualOpen && (
        <ManualArticleModal
          sources={sources}
          onClose={() => setManualOpen(false)}
          onCreated={async () => {
            setManualOpen(false)
            await load()
          }}
        />
      )}
    </div>
  )
}

function ManualArticleModal({
  sources,
  onClose,
  onCreated,
}: {
  sources: NewsMonitorSource[]
  onClose: () => void
  onCreated: () => void
}) {
  const [form, setForm] = useState({
    sourceId: sources[0]?.id || 'manual',
    publisherName: sources[0]?.publisherName || '',
    title: '',
    canonicalUrl: '',
    summary: '',
    contentText: '',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setSaving(true)
      setError('')
      const headers = await getAdminAuthHeaders()
      const res = await fetch('/api/news-monitor/manual-article', {
        method: 'POST',
        headers,
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed')
      onCreated()
    } catch (err: any) {
      setError(err.message || 'Failed')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form onSubmit={submit} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
        <h2 className="mb-4 text-lg font-bold">Manual article entry</h2>
        {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
        <div className="space-y-3">
          <select
            value={form.sourceId}
            onChange={(e) => {
              const source = sources.find((s) => s.id === e.target.value)
              setForm((f) => ({
                ...f,
                sourceId: e.target.value,
                publisherName: source?.publisherName || f.publisherName,
              }))
            }}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            {sources.map((s) => (
              <option key={s.id} value={s.id}>
                {s.publisherName}
              </option>
            ))}
            <option value="manual">Manual / other</option>
          </select>
          <input
            required
            placeholder="Article title"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="https://… article URL"
            value={form.canonicalUrl}
            onChange={(e) => setForm((f) => ({ ...f, canonicalUrl: e.target.value }))}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea
            required
            placeholder="Short summary"
            rows={3}
            value={form.summary}
            onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea
            placeholder="Optional longer text for classification (not stored permanently)"
            rows={4}
            value={form.contentText}
            onChange={(e) => setForm((f) => ({ ...f, contentText: e.target.value }))}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="mt-5 flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="flex-1 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Classify & save'}
          </button>
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}
