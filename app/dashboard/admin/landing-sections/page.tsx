'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import ProtectedRoute from '@/app/components/ProtectedRoute'
import AdminRoute from '@/app/components/AdminRoute'
import DashboardNav from '@/app/components/DashboardNav'
import { useAuth } from '@/contexts/AuthContext'
import {
  getLandingSectionSettings,
  updateLandingSectionSettings,
} from '@/lib/firebase/firestore'
import {
  LANDING_SECTION_KEYS,
  LANDING_SECTION_LABELS,
  type LandingSectionKey,
  type LandingSectionSettings,
} from '@/types'

export default function AdminLandingSectionsPage() {
  return (
    <ProtectedRoute>
      <AdminRoute>
        <div className="min-h-screen bg-slate-50">
          <div className="border-b bg-white">
            <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Landing Sections</h1>
                  <p className="mt-1 text-sm text-slate-500">
                    Show or hide homepage sections. Header and footer stay visible.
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
          <DashboardNav breadcrumbLabel="Landing Sections" />
          <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
            <LandingSectionsPanel />
          </div>
        </div>
      </AdminRoute>
    </ProtectedRoute>
  )
}

function LandingSectionsPanel() {
  const { user } = useAuth()
  const [settings, setSettings] = useState<LandingSectionSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [busyKey, setBusyKey] = useState<LandingSectionKey | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    void (async () => {
      try {
        setLoading(true)
        setError('')
        const data = await getLandingSectionSettings()
        setSettings(data)
      } catch (err: any) {
        console.error(err)
        setError(err?.message || 'Failed to load landing section settings')
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  const handleToggle = async (key: LandingSectionKey) => {
    if (!settings) return
    const nextValue = !settings.sections[key]
    setBusyKey(key)
    setError('')
    // Optimistic update
    setSettings((prev) =>
      prev
        ? {
            ...prev,
            sections: { ...prev.sections, [key]: nextValue },
          }
        : prev
    )
    try {
      const updated = await updateLandingSectionSettings(
        { [key]: nextValue },
        user?.uid
      )
      setSettings(updated)
    } catch (err: any) {
      console.error(err)
      setError(err?.message || 'Failed to update section')
      // Revert
      setSettings((prev) =>
        prev
          ? {
              ...prev,
              sections: { ...prev.sections, [key]: !nextValue },
            }
          : prev
      )
    } finally {
      setBusyKey(null)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="text-center">
          <div className="mb-3 inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-slate-900 border-r-transparent" />
          <p className="text-sm text-slate-500">Loading sections...</p>
        </div>
      </div>
    )
  }

  if (!settings) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
        {error || 'Could not load settings'}
      </div>
    )
  }

  const enabledCount = LANDING_SECTION_KEYS.filter((k) => settings.sections[k]).length

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <p className="text-sm text-slate-600">
        {enabledCount} of {LANDING_SECTION_KEYS.length} sections active
      </p>

      <ul className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm divide-y divide-slate-100">
        {LANDING_SECTION_KEYS.map((key) => {
          const enabled = settings.sections[key]
          const busy = busyKey === key
          return (
            <li key={key} className="flex items-center justify-between gap-4 px-4 py-4 sm:px-5">
              <div>
                <p className="text-sm font-medium text-slate-900">{LANDING_SECTION_LABELS[key]}</p>
                <p className="mt-0.5 font-mono text-xs text-slate-400">{key}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                disabled={busy}
                onClick={() => void handleToggle(key)}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-slate-900/20 disabled:opacity-60 ${
                  enabled ? 'bg-emerald-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    enabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
                <span className="sr-only">{enabled ? 'Deactivate' : 'Activate'}</span>
              </button>
            </li>
          )
        })}
      </ul>

      <p className="text-xs text-slate-500">
        Changes apply on the public homepage immediately after refresh or next visit.
      </p>
    </div>
  )
}
