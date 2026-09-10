'use client'

import { useEffect, useMemo, useState, Fragment } from 'react'
import Link from 'next/link'
import ProtectedRoute from '@/app/components/ProtectedRoute'
import AdminRoute from '@/app/components/AdminRoute'
import DashboardNav from '@/app/components/DashboardNav'
import {
  deleteIncidentReport,
  getIncidentReports,
  updateIncidentReport,
} from '@/lib/firebase/firestore'
import type { IncidentReport, IncidentReportStatus } from '@/types'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const STATUS_OPTIONS: IncidentReportStatus[] = [
  'new',
  'reviewing',
  'verified',
  'archived',
  'failed',
]

const STATUS_LABEL: Record<IncidentReportStatus, string> = {
  new: 'New',
  reviewing: 'Reviewing',
  verified: 'Verified',
  archived: 'Archived',
  failed: 'Failed',
}

const STATUS_COLORS: Record<IncidentReportStatus, string> = {
  new: '#f59e0b',
  reviewing: '#3b82f6',
  verified: '#10b981',
  archived: '#64748b',
  failed: '#ef4444',
}

function toDate(date: Date | unknown): Date | null {
  if (!date) return null
  if (date instanceof Date) return Number.isNaN(date.getTime()) ? null : date
  const d = new Date(date as string)
  return Number.isNaN(d.getTime()) ? null : d
}

function formatDate(date: Date | unknown): string {
  const d = toDate(date)
  if (!d) return '—'
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function statusBadgeClass(status: IncidentReportStatus): string {
  switch (status) {
    case 'new':
      return 'bg-amber-100 text-amber-900'
    case 'reviewing':
      return 'bg-blue-100 text-blue-800'
    case 'verified':
      return 'bg-green-100 text-green-800'
    case 'failed':
      return 'bg-red-100 text-red-800'
    default:
      return 'bg-slate-100 text-slate-600'
  }
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: Array<{ name?: string; value?: number; color?: string }>
  label?: string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-md">
      {label && <p className="mb-1 font-semibold text-slate-800">{label}</p>}
      {payload.map((entry, i) => (
        <p key={i} className="text-slate-600">
          <span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: entry.color }} />
          {entry.name}: <span className="font-semibold text-slate-900">{entry.value}</span>
        </p>
      ))}
    </div>
  )
}

export default function AdminIncidentReportsPage() {
  return (
    <ProtectedRoute>
      <AdminRoute>
        <div className="min-h-screen bg-slate-50">
          <div className="border-b bg-white">
            <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Incident Reports</h1>
                  <p className="mt-1 text-sm text-slate-500">
                    Violation reports submitted via WhatsApp
                  </p>
                </div>
                <Link
                  href="/dashboard"
                  className="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
                >
                  ← Back to Dashboard
                </Link>
              </div>
            </div>
          </div>
          <DashboardNav breadcrumbLabel="Incident Reports" />
          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
            <IncidentReportsPanel />
          </div>
        </div>
      </AdminRoute>
    </ProtectedRoute>
  )
}

function IncidentReportsCharts({ reports }: { reports: IncidentReport[] }) {
  const statusData = useMemo(() => {
    const counts: Record<IncidentReportStatus, number> = {
      new: 0,
      reviewing: 0,
      verified: 0,
      archived: 0,
      failed: 0,
    }
    for (const r of reports) {
      if (counts[r.status] !== undefined) counts[r.status] += 1
    }
    return STATUS_OPTIONS.filter((s) => counts[s] > 0).map((s) => ({
      name: STATUS_LABEL[s],
      value: counts[s],
      status: s,
      color: STATUS_COLORS[s],
    }))
  }, [reports])

  const timelineData = useMemo(() => {
    const days = 14
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const buckets: Array<{ key: string; label: string; count: number; withMedia: number }> = []
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today)
      d.setDate(today.getDate() - i)
      const key = d.toISOString().slice(0, 10)
      buckets.push({
        key,
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        count: 0,
        withMedia: 0,
      })
    }
    const index = new Map(buckets.map((b, i) => [b.key, i]))
    for (const r of reports) {
      const created = toDate(r.createdAt)
      if (!created) continue
      const key = created.toISOString().slice(0, 10)
      const idx = index.get(key)
      if (idx === undefined) continue
      buckets[idx].count += 1
      if (r.mediaUrl) buckets[idx].withMedia += 1
    }
    return buckets
  }, [reports])

  const mediaData = useMemo(() => {
    let withMedia = 0
    let textOnly = 0
    for (const r of reports) {
      if (r.mediaUrl) withMedia += 1
      else textOnly += 1
    }
    return [
      { name: 'With photo', value: withMedia, color: '#0f172a' },
      { name: 'Text only', value: textOnly, color: '#94a3b8' },
    ].filter((d) => d.value > 0)
  }, [reports])

  const locationData = useMemo(() => {
    const map = new Map<string, number>()
    for (const r of reports) {
      const loc = (r.location || '').trim()
      if (!loc) continue
      const key = loc.length > 28 ? `${loc.slice(0, 28)}…` : loc
      map.set(key, (map.get(key) || 0) + 1)
    }
    return [...map.entries()]
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6)
  }, [reports])

  const last7 = useMemo(() => {
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000
    return reports.filter((r) => {
      const d = toDate(r.createdAt)
      return d ? d.getTime() >= cutoff : false
    }).length
  }, [reports])

  const newCount = reports.filter((r) => r.status === 'new').length
  const withMediaCount = reports.filter((r) => !!r.mediaUrl).length

  if (reports.length === 0) return null

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Total reports', value: reports.length },
          { label: 'New', value: newCount },
          { label: 'Last 7 days', value: last7 },
          { label: 'With photo', value: withMediaCount },
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{stat.label}</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-sm font-bold text-slate-900">Reports over time (14 days)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timelineData} margin={{ top: 5, right: 12, left: 0, bottom: 5 }}>
                <defs>
                  <linearGradient id="incidentGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0f172a" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#0f172a" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip content={<ChartTooltip />} />
                <Area
                  type="monotone"
                  dataKey="count"
                  name="Reports"
                  stroke="#0f172a"
                  strokeWidth={2}
                  fill="url(#incidentGradient)"
                />
                <Bar dataKey="withMedia" name="With photo" fill="#25D366" radius={[2, 2, 0, 0]} barSize={14} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-sm font-bold text-slate-900">By status</h3>
          <div className="h-64">
            {statusData.length === 0 ? (
              <p className="flex h-full items-center justify-center text-sm text-slate-500">No data</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={80}
                    paddingAngle={2}
                  >
                    {statusData.map((entry) => (
                      <Cell key={entry.status} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="mt-2 flex flex-wrap justify-center gap-3">
            {statusData.map((d) => (
              <span key={d.status} className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                <span className="h-2 w-2 rounded-full" style={{ background: d.color }} />
                {d.name} ({d.value})
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-sm font-bold text-slate-900">Evidence type</h3>
          <div className="h-52">
            {mediaData.length === 0 ? (
              <p className="flex h-full items-center justify-center text-sm text-slate-500">No data</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={mediaData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={40}
                    outerRadius={70}
                    paddingAngle={2}
                  >
                    {mediaData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="mt-1 flex flex-wrap justify-center gap-3">
            {mediaData.map((d) => (
              <span key={d.name} className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                <span className="h-2 w-2 rounded-full" style={{ background: d.color }} />
                {d.name} ({d.value})
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-sm font-bold text-slate-900">Top locations</h3>
          <div className="h-52">
            {locationData.length === 0 ? (
              <p className="flex h-full items-center justify-center text-sm text-slate-500">
                No location data yet
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={locationData}
                  layout="vertical"
                  margin={{ top: 5, right: 16, left: 8, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={110}
                    tick={{ fontSize: 10, fill: '#64748b' }}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="value" name="Reports" fill="#0f172a" radius={[0, 4, 4, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function IncidentReportsPanel() {
  const [reports, setReports] = useState<IncidentReport[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState<IncidentReportStatus | 'all'>('all')
  const [search, setSearch] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [reportToDelete, setReportToDelete] = useState<IncidentReport | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = async () => {
    try {
      setLoading(true)
      setError('')
      const data = await getIncidentReports()
      setReports(data)
    } catch (err: any) {
      console.error('Error loading incident reports:', err)
      setError(err?.message || 'Failed to load incident reports')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return reports.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false
      if (!term) return true
      const haystack = [
        r.id,
        r.reporterPhone,
        r.location,
        r.incidentDate,
        r.incidentTime,
        r.description,
        r.caption,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(term)
    })
  }, [reports, search, statusFilter])

  const counts = useMemo(() => {
    const base: Record<string, number> = { all: reports.length }
    for (const s of STATUS_OPTIONS) base[s] = 0
    for (const r of reports) base[r.status] = (base[r.status] || 0) + 1
    return base
  }, [reports])

  const handleStatusChange = async (id: string, status: IncidentReportStatus) => {
    setBusyId(id)
    try {
      await updateIncidentReport(id, { status })
      setReports((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status, updatedAt: new Date() } : r))
      )
    } catch (err: any) {
      console.error('Failed to update status:', err)
      setError(err?.message || 'Failed to update status')
    } finally {
      setBusyId(null)
    }
  }

  const handleDeleteConfirm = async () => {
    if (!reportToDelete) return
    setDeleting(true)
    setBusyId(reportToDelete.id)
    try {
      await deleteIncidentReport(reportToDelete.id)
      setReports((prev) => prev.filter((r) => r.id !== reportToDelete.id))
      if (expandedId === reportToDelete.id) setExpandedId(null)
      setReportToDelete(null)
    } catch (err: any) {
      console.error('Failed to delete report:', err)
      setError(err?.message || 'Failed to delete report')
    } finally {
      setBusyId(null)
      setDeleting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="text-center">
          <div className="mb-3 inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-slate-900 border-r-transparent" />
          <p className="text-sm text-slate-500">Loading reports...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <IncidentReportsCharts reports={reports} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="all">All ({counts.all})</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]} ({counts[s] || 0})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search phone, location, description…"
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900 sm:max-w-xs"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-600">
          No incident reports in this filter.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    When
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Reporter
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Location
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Incident
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Media
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((report) => {
                  const expanded = expandedId === report.id
                  return (
                    <Fragment key={report.id}>
                      <tr className="hover:bg-slate-50">
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(report.status)}`}
                          >
                            {STATUS_LABEL[report.status]}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600">
                          {formatDate(report.createdAt)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-sm text-slate-800">
                          {report.reporterPhone || '—'}
                        </td>
                        <td className="max-w-[12rem] truncate px-4 py-3 text-sm text-slate-700">
                          {report.location || '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600">
                          {[report.incidentDate, report.incidentTime].filter(Boolean).join(' · ') ||
                            '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm">
                          {report.mediaUrl ? (
                            <a
                              href={report.mediaUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-medium text-blue-700 hover:underline"
                            >
                              View
                            </a>
                          ) : (
                            <span className="text-slate-400">None</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedId(expanded ? null : report.id)
                              }
                              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              {expanded ? 'Hide' : 'Details'}
                            </button>
                            <select
                              value={report.status}
                              disabled={busyId === report.id}
                              onChange={(e) =>
                                void handleStatusChange(
                                  report.id,
                                  e.target.value as IncidentReportStatus
                                )
                              }
                              className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
                            >
                              {STATUS_OPTIONS.map((s) => (
                                <option key={s} value={s}>
                                  {STATUS_LABEL[s]}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={busyId === report.id}
                              onClick={() => setReportToDelete(report)}
                              className="rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                      {expanded && (
                        <tr className="bg-slate-50">
                          <td colSpan={7} className="px-4 py-4">
                            <div className="grid gap-4 sm:grid-cols-2">
                              <div className="space-y-2 text-sm">
                                <p>
                                  <span className="font-semibold text-slate-700">Ref:</span>{' '}
                                  <span className="font-mono text-slate-600">{report.id}</span>
                                </p>
                                <p>
                                  <span className="font-semibold text-slate-700">Source:</span>{' '}
                                  {report.source}
                                </p>
                                <p>
                                  <span className="font-semibold text-slate-700">Location:</span>{' '}
                                  {report.location || '—'}
                                </p>
                                <p>
                                  <span className="font-semibold text-slate-700">Date / time:</span>{' '}
                                  {[report.incidentDate, report.incidentTime]
                                    .filter(Boolean)
                                    .join(' · ') || '—'}
                                </p>
                                {report.errorMessage && (
                                  <p className="text-red-700">
                                    <span className="font-semibold">Error:</span>{' '}
                                    {report.errorMessage}
                                  </p>
                                )}
                              </div>
                              <div className="space-y-2 text-sm">
                                <p className="font-semibold text-slate-700">Description</p>
                                <pre className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3 text-slate-700">
                                  {report.description || report.caption || '—'}
                                </pre>
                                {report.mediaUrl && (
                                  <a
                                    href={report.mediaUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-block overflow-hidden rounded-lg border border-slate-200"
                                  >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={report.mediaUrl}
                                      alt="Incident evidence"
                                      className="max-h-48 max-w-full object-contain"
                                    />
                                  </a>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {reportToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => {
            if (!deleting) setReportToDelete(null)
          }}
        >
          <div
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-slate-900">Delete incident report</h3>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to permanently delete this report?
            </p>
            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
              <p className="font-mono text-xs text-slate-500">{reportToDelete.id}</p>
              <p className="mt-1 text-slate-800">
                {reportToDelete.location || 'No location'} ·{' '}
                {reportToDelete.reporterPhone || 'Unknown phone'}
              </p>
              {(reportToDelete.description || reportToDelete.caption) && (
                <p className="mt-1 line-clamp-2 text-slate-600">
                  {reportToDelete.description || reportToDelete.caption}
                </p>
              )}
            </div>
            <p className="mt-3 text-xs text-red-600">This action cannot be undone.</p>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => void handleDeleteConfirm()}
                disabled={deleting}
                className="flex-1 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setReportToDelete(null)}
                className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
