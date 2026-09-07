'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import DashboardNav from '@/app/components/DashboardNav'
import { useAuth } from '@/contexts/AuthContext'
import {
  getNewsletterSubscriptions,
  setNewsletterSubscriptionStatus,
} from '@/lib/firebase/firestore'
import type { NewsletterSubscription } from '@/types'

export default function AdminNewsletterSubscriptionsPage() {
  const { user, userProfile } = useAuth()
  const router = useRouter()
  const [subscriptions, setSubscriptions] = useState<NewsletterSubscription[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'subscribed' | 'unsubscribed'>('all')
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user || userProfile?.role !== 'admin') {
      router.push('/dashboard')
      return
    }
    void loadSubscriptions()
  }, [user, userProfile, router])

  const loadSubscriptions = async () => {
    try {
      setLoading(true)
      setError('')
      const data = await getNewsletterSubscriptions()
      setSubscriptions(data)
    } catch (err: any) {
      console.error('Error loading newsletter subscriptions:', err)
      setError(err?.message || 'Failed to load newsletter subscriptions')
    } finally {
      setLoading(false)
    }
  }

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return subscriptions.filter((sub) => {
      if (statusFilter === 'subscribed' && !sub.subscribed) return false
      if (statusFilter === 'unsubscribed' && sub.subscribed) return false
      if (!term) return true
      return sub.email.toLowerCase().includes(term)
    })
  }, [subscriptions, search, statusFilter])

  const activeCount = subscriptions.filter((s) => s.subscribed).length

  const formatDate = (date: Date | unknown) => {
    const d = date instanceof Date ? date : new Date(date as string)
    if (Number.isNaN(d.getTime())) return '—'
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const handleToggle = async (sub: NewsletterSubscription) => {
    try {
      setUpdatingId(sub.id)
      await setNewsletterSubscriptionStatus(sub.id, !sub.subscribed)
      setSubscriptions((prev) =>
        prev.map((item) =>
          item.id === sub.id
            ? { ...item, subscribed: !item.subscribed, updatedAt: new Date() }
            : item
        )
      )
    } catch (err: any) {
      console.error('Failed to update subscription:', err)
      setError(err?.message || 'Failed to update subscription')
    } finally {
      setUpdatingId(null)
    }
  }

  const handleExportCsv = () => {
    const rows = [
      ['email', 'subscribed', 'createdAt', 'updatedAt'],
      ...filtered.map((sub) => [
        sub.email,
        sub.subscribed ? 'yes' : 'no',
        sub.createdAt instanceof Date ? sub.createdAt.toISOString() : '',
        sub.updatedAt instanceof Date ? sub.updatedAt.toISOString() : '',
      ]),
    ]
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `newsletter-subscriptions-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <DashboardNav />
        <div className="flex items-center justify-center py-20">
          <div className="text-center">
            <div className="mb-3 inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-slate-900 border-r-transparent" />
            <p className="text-sm text-slate-500">Loading subscribers...</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="border-b bg-white">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Newsletter</h1>
              <p className="mt-1 text-sm text-slate-500">
                Email subscribers from the website and WhatsApp
              </p>
            </div>
            <button
              onClick={handleExportCsv}
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Export CSV
            </button>
          </div>
        </div>
      </div>

      <DashboardNav />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-2xl font-bold text-slate-900">{subscriptions.length}</p>
            <p className="text-xs text-slate-500">Total records</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-2xl font-bold text-emerald-700">{activeCount}</p>
            <p className="text-xs text-slate-500">Active subscribers</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-2xl font-bold text-slate-900">{subscriptions.length - activeCount}</p>
            <p className="text-xs text-slate-500">Unsubscribed</p>
          </div>
        </div>

        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by email..."
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 sm:max-w-sm"
          />
          <div className="flex gap-2">
            {(['all', 'subscribed', 'unsubscribed'] as const).map((filter) => (
              <button
                key={filter}
                onClick={() => setStatusFilter(filter)}
                className={`rounded-lg px-3 py-2 text-xs font-semibold capitalize transition-colors ${
                  statusFilter === filter
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {filter}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {filtered.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500">
              No newsletter subscribers found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Email</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Subscribed</th>
                    <th className="px-4 py-3 font-semibold">Updated</th>
                    <th className="px-4 py-3 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((sub) => (
                    <tr key={sub.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3 font-medium text-slate-900">{sub.email}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                            sub.subscribed
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {sub.subscribed ? 'Subscribed' : 'Unsubscribed'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{formatDate(sub.createdAt)}</td>
                      <td className="px-4 py-3 text-slate-600">{formatDate(sub.updatedAt)}</td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => handleToggle(sub)}
                          disabled={updatingId === sub.id}
                          className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          {updatingId === sub.id
                            ? 'Saving...'
                            : sub.subscribed
                              ? 'Unsubscribe'
                              : 'Resubscribe'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
