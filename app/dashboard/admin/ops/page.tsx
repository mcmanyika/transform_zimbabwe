'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import ProtectedRoute from '@/app/components/ProtectedRoute'
import AdminRoute from '@/app/components/AdminRoute'
import DashboardNav from '@/app/components/DashboardNav'
import { getAdminAuthHeaders } from '@/lib/news-monitor/client-auth'
import type { OpsDeskId, OpsDeskSummary, OpsQueueItem } from '@/types'

const DESK_TABS: Array<{ id: OpsDeskId | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'civic', label: 'Civic' },
  { id: 'membership', label: 'Membership' },
  { id: 'volunteer', label: 'Volunteer' },
  { id: 'comms', label: 'Comms' },
  { id: 'campaign', label: 'Campaign' },
  { id: 'party', label: 'Party' },
  { id: 'content', label: 'Content' },
]

export default function AdminOpsPage() {
  return (
    <ProtectedRoute>
      <AdminRoute>
        <div className="min-h-screen bg-slate-50">
          <div className="border-b bg-white">
            <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h1 className="text-3xl font-bold">Ops Desk</h1>
                  <p className="mt-1 text-sm text-slate-600">
                    Admin triage, AI drafts, and reminders across party queues
                  </p>
                </div>
                <Link
                  href="/dashboard"
                  className="text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
                >
                  ← Back to Dashboard
                </Link>
              </div>
            </div>
          </div>

          <DashboardNav />

          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
            <OpsHub />
          </div>
        </div>
      </AdminRoute>
    </ProtectedRoute>
  )
}

function OpsHub() {
  const [desk, setDesk] = useState<OpsDeskId | 'all'>('all')
  const [kind, setKind] = useState<'all' | 'triage' | 'reminder'>('all')
  const [summaries, setSummaries] = useState<OpsDeskSummary[]>([])
  const [items, setItems] = useState<OpsQueueItem[]>([])
  const [loading, setLoading] = useState(true)
  const [running, setRunning] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [draftPreview, setDraftPreview] = useState<{
    subject: string
    bodyHtml: string
    message?: string
  } | null>(null)

  const loadQueues = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const headers = await getAdminAuthHeaders()
      const params = new URLSearchParams({ kind, limit: '120' })
      if (desk !== 'all') params.set('desk', desk)
      const res = await fetch(`/api/admin/ops/queues?${params.toString()}`, { headers })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to load ops queues')
      }
      setSummaries(data.summaries || [])
      setItems(data.items || [])
    } catch (err: any) {
      setError(err.message || 'Failed to load ops queues')
    } finally {
      setLoading(false)
    }
  }, [desk, kind])

  useEffect(() => {
    void loadQueues()
  }, [loadQueues])

  const totalTriage = useMemo(
    () => summaries.reduce((sum, s) => sum + s.triageCount, 0),
    [summaries]
  )
  const totalReminders = useMemo(
    () => summaries.reduce((sum, s) => sum + s.reminderCount, 0),
    [summaries]
  )

  const handleGenerateDraft = async (item: OpsQueueItem) => {
    setBusyId(item.id)
    setError('')
    setMessage('')
    setDraftPreview(null)
    try {
      const headers = await getAdminAuthHeaders()
      const res = await fetch('/api/admin/ops/draft', {
        method: 'POST',
        headers,
        body: JSON.stringify({ desk: item.desk, refId: item.id }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to generate draft')
      }
      setDraftPreview({
        subject: data.draft.subject,
        bodyHtml: data.draft.bodyHtml,
        message: data.draft.message,
      })
      setMessage(data.draft.message || 'Draft generated and saved for review.')
    } catch (err: any) {
      setError(err.message || 'Failed to generate draft')
    } finally {
      setBusyId(null)
    }
  }

  const handleSnooze = async (item: OpsQueueItem) => {
    setBusyId(item.id)
    setError('')
    setMessage('')
    try {
      const headers = await getAdminAuthHeaders()
      const res = await fetch('/api/admin/ops/snooze', {
        method: 'POST',
        headers,
        body: JSON.stringify({ desk: item.desk, refId: item.id, days: 3 }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to snooze')
      }
      setMessage(`Snoozed until ${new Date(data.snooze.until).toLocaleString()}`)
      await loadQueues()
    } catch (err: any) {
      setError(err.message || 'Failed to snooze')
    } finally {
      setBusyId(null)
    }
  }

  const handleRunReminders = async () => {
    setRunning(true)
    setError('')
    setMessage('')
    try {
      const headers = await getAdminAuthHeaders()
      const res = await fetch('/api/admin/ops/run', { method: 'POST', headers })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to run reminders')
      }
      setMessage(`Reminders: ${data.notified} notified, ${data.skipped} skipped`)
      await loadQueues()
    } catch (err: any) {
      setError(err.message || 'Failed to run reminders')
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-slate-600">
          <span className="font-semibold text-slate-900">{totalTriage}</span> triage ·{' '}
          <span className="font-semibold text-slate-900">{totalReminders}</span> reminders
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadQueues()}
            disabled={loading}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-white transition-colors disabled:opacity-50"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={() => void handleRunReminders()}
            disabled={running}
            className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            {running ? 'Running…' : 'Run reminders'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {DESK_TABS.map((tab) => {
          const summary = summaries.find((s) => s.desk === tab.id)
          const count =
            tab.id === 'all'
              ? totalTriage + totalReminders
              : summary
                ? summary.triageCount + summary.reminderCount
                : 0
          const active = desk === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setDesk(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {tab.label}
              <span className={`ml-1.5 ${active ? 'text-slate-300' : 'text-slate-400'}`}>{count}</span>
            </button>
          )
        })}
      </div>

      <div className="flex gap-2">
        {(['all', 'triage', 'reminder'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            className={`rounded-md px-2.5 py-1 text-xs font-semibold uppercase tracking-wide ${
              kind === k ? 'bg-slate-200 text-slate-900' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {k}
          </button>
        ))}
      </div>

      {draftPreview && (
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Draft preview</h3>
              <p className="mt-1 text-sm text-slate-700">{draftPreview.subject}</p>
            </div>
            <button
              type="button"
              onClick={() => setDraftPreview(null)}
              className="text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              Close
            </button>
          </div>
          {draftPreview.message && (
            <p className="mt-2 text-xs text-slate-500">{draftPreview.message}</p>
          )}
          <div
            className="prose prose-sm mt-3 max-w-none text-slate-700"
            dangerouslySetInnerHTML={{ __html: draftPreview.bodyHtml }}
          />
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {loading ? (
          <div className="px-4 py-12 text-center text-sm text-slate-600">Loading queues…</div>
        ) : items.length === 0 ? (
          <div className="px-4 py-12 text-center text-sm text-slate-600">
            No items in this queue. Nice work.
          </div>
        ) : (
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Item
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Desk
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Age
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => {
                const busy = busyId === item.id
                return (
                  <tr key={`${item.desk}:${item.id}`} className="align-top">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                            item.kind === 'reminder'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-sky-100 text-sky-800'
                          }`}
                        >
                          {item.kind}
                        </span>
                        {item.status && (
                          <span className="text-[10px] font-medium uppercase text-slate-400">
                            {item.status}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-sm font-semibold text-slate-900">{item.title}</div>
                      <div className="mt-0.5 text-xs text-slate-600">{item.summary}</div>
                      <div className="mt-1 text-xs text-slate-500">{item.suggestedAction}</div>
                    </td>
                    <td className="px-4 py-3 text-sm capitalize text-slate-700">{item.desk}</td>
                    <td className="px-4 py-3 text-sm text-slate-700">{item.ageDays}d</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-2">
                        <Link
                          href={item.href}
                          className="rounded border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Open
                        </Link>
                        {item.canDraft && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleGenerateDraft(item)}
                            className="rounded bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                          >
                            {busy ? '…' : 'Generate draft'}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleSnooze(item)}
                          className="rounded border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          Snooze 3d
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
