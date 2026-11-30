'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import ProtectedRoute from '@/app/components/ProtectedRoute'
import AdminRoute from '@/app/components/AdminRoute'
import DashboardNav from '@/app/components/DashboardNav'
import { getAdminAuthHeaders } from '@/lib/news-monitor/client-auth'
import type { NewsMonitorSource } from '@/types'

export default function NewsMonitorSourcesPage() {
  return (
    <ProtectedRoute>
      <AdminRoute>
        <div className="min-h-screen bg-slate-50">
          <div className="border-b bg-white">
            <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-6 sm:px-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Raise an Issue</p>
                <h1 className="text-3xl font-bold">News Sources</h1>
              </div>
              <Link href="/dashboard/admin/raise-issue/news-monitor" className="text-sm font-medium text-slate-600 hover:text-slate-900">
                ← News Monitor
              </Link>
            </div>
          </div>
          <DashboardNav />
          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
            <SourcesManager />
          </div>
        </div>
      </AdminRoute>
    </ProtectedRoute>
  )
}

function SourcesManager() {
  const [sources, setSources] = useState<NewsMonitorSource[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [message, setMessage] = useState('')

  const load = useCallback(async () => {
    try {
      setLoading(true)
      const headers = await getAdminAuthHeaders()
      const res = await fetch('/api/news-monitor/sources', { headers })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load sources')
      setSources(data.sources || [])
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

  const seed = async () => {
    try {
      setMessage('')
      const headers = await getAdminAuthHeaders()
      const res = await fetch('/api/news-monitor/sources', {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'seed' }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Seed failed')
      setMessage(`Seeded ${data.created} sources (${data.skipped} already present). All remain disabled.`)
      await load()
    } catch (err: any) {
      setError(err.message || 'Seed failed')
    }
  }

  const toggleEnabled = async (source: NewsMonitorSource) => {
    try {
      setBusyId(source.id)
      const headers = await getAdminAuthHeaders()
      const res = await fetch('/api/news-monitor/sources', {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          id: source.id,
          enabled: !source.enabled,
          publisherName: source.publisherName,
          homepageUrl: source.homepageUrl,
          feedOrSectionUrl: source.feedOrSectionUrl,
          ingestionMethod: source.ingestionMethod,
          notes: source.notes,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Update failed')
      await load()
    } catch (err: any) {
      setError(err.message || 'Update failed')
    } finally {
      setBusyId(null)
    }
  }

  const saveFeed = async (source: NewsMonitorSource, feedOrSectionUrl: string, ingestionMethod: string) => {
    try {
      setBusyId(source.id)
      const headers = await getAdminAuthHeaders()
      const res = await fetch('/api/news-monitor/sources', {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          id: source.id,
          enabled: source.enabled,
          publisherName: source.publisherName,
          homepageUrl: source.homepageUrl,
          feedOrSectionUrl,
          ingestionMethod,
          notes: source.notes,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Update failed')
      await load()
    } catch (err: any) {
      setError(err.message || 'Update failed')
    } finally {
      setBusyId(null)
    }
  }

  if (loading) {
    return <p className="text-slate-600">Loading sources…</p>
  }

  return (
    <div>
      {error && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {message && <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{message}</div>}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          {sources.length} sources · {sources.filter((s) => s.enabled).length} enabled. Prefer RSS. Keep disabled until a feed is confirmed.
        </p>
        <button
          type="button"
          onClick={seed}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Seed candidate sources
        </button>
      </div>

      {sources.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-10 text-center">
          <p className="mb-4 text-slate-600">No sources yet. Seed the Zimbabwe news candidates to get started.</p>
          <button
            type="button"
            onClick={seed}
            className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Seed candidate sources
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {sources.map((source) => (
            <SourceRow
              key={source.id}
              source={source}
              busy={busyId === source.id}
              onToggle={() => toggleEnabled(source)}
              onSaveFeed={(feed, method) => saveFeed(source, feed, method)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function SourceRow({
  source,
  busy,
  onToggle,
  onSaveFeed,
}: {
  source: NewsMonitorSource
  busy: boolean
  onToggle: () => void
  onSaveFeed: (feed: string, method: string) => void
}) {
  const [feed, setFeed] = useState(source.feedOrSectionUrl)
  const [method, setMethod] = useState(source.ingestionMethod)

  useEffect(() => {
    setFeed(source.feedOrSectionUrl)
    setMethod(source.ingestionMethod)
  }, [source.feedOrSectionUrl, source.ingestionMethod])

  return (
    <div className={`rounded-lg border bg-white p-4 ${source.enabled ? 'border-slate-200' : 'border-slate-200 opacity-80'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-900">{source.publisherName}</h3>
          <a href={source.homepageUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-[#1456c4] hover:underline">
            {source.homepageUrl}
          </a>
          {source.notes && <p className="mt-1 text-xs text-slate-500">{source.notes}</p>}
          <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500">
            <span className={`rounded-full px-2 py-0.5 font-semibold ${source.enabled ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
              {source.enabled ? 'Enabled' : 'Disabled'}
            </span>
            <span>Method: {source.ingestionMethod}</span>
            {source.lastSuccessfulCheckAt && (
              <span>Last OK: {new Date(source.lastSuccessfulCheckAt as any).toLocaleString()}</span>
            )}
            {source.lastError && <span className="text-red-600">Error: {source.lastError}</span>}
          </div>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={onToggle}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
            source.enabled ? 'bg-yellow-50 text-yellow-800 hover:bg-yellow-100' : 'bg-green-50 text-green-700 hover:bg-green-100'
          }`}
        >
          {source.enabled ? 'Disable' : 'Enable'}
        </button>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_140px_auto]">
        <input
          value={feed}
          onChange={(e) => setFeed(e.target.value)}
          placeholder="Feed or section URL"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          value={method}
          onChange={(e) => setMethod(e.target.value as any)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="rss">rss</option>
          <option value="manual">manual</option>
          <option value="html">html</option>
        </select>
        <button
          type="button"
          disabled={busy}
          onClick={() => onSaveFeed(feed, method)}
          className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          Save
        </button>
      </div>
    </div>
  )
}
