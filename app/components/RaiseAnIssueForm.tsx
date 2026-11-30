'use client'

import { useState } from 'react'
import { ISSUE_CATEGORIES, categoryLabel } from '@/lib/news-monitor/constants'
import type { IssueServiceCategory } from '@/types'

type RaiseAnIssueFormProps = {
  onSuccess?: () => void
  compact?: boolean
}

const emptyForm = {
  category: 'water' as IssueServiceCategory,
  summary: '',
  locality: '',
  district: '',
  province: '',
  incidentDate: '',
  contactName: '',
  contactPhone: '',
  contactEmail: '',
}

export default function RaiseAnIssueForm({ onSuccess, compact = false }: RaiseAnIssueFormProps) {
  const [form, setForm] = useState(emptyForm)
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setSubmitting(true)
      setError('')
      const res = await fetch('/api/raise-issue/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Submission failed')
      setDone(true)
      onSuccess?.()
    } catch (err: any) {
      setError(err.message || 'Submission failed')
    } finally {
      setSubmitting(false)
    }
  }

  if (done) {
    return (
      <div className={`rounded-xl border border-emerald-200 bg-emerald-50 text-center ${compact ? 'p-6' : 'p-8'}`}>
        <h3 className="text-lg font-bold text-emerald-900">Thank you</h3>
        <p className="mt-2 text-sm text-emerald-800">
          Your report was received. A reviewer may follow up if contact details were provided.
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <p className="text-sm text-red-600">{error}</p>}

      <label className="block text-sm font-semibold text-slate-700">
        Category
        <select
          value={form.category}
          onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as IssueServiceCategory }))}
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
        >
          {ISSUE_CATEGORIES.filter((c) => c !== 'other').map((c) => (
            <option key={c} value={c}>
              {categoryLabel(c)}
            </option>
          ))}
          <option value="other">Other</option>
        </select>
      </label>

      <label className="block text-sm font-semibold text-slate-700">
        What is the problem?
        <textarea
          required
          minLength={20}
          rows={compact ? 4 : 5}
          value={form.summary}
          onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
          placeholder="Describe the concrete service issue and how it affects residents…"
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
        />
      </label>

      <div className="grid gap-3 sm:grid-cols-3">
        <input
          placeholder="Locality / suburb"
          value={form.locality}
          onChange={(e) => setForm((f) => ({ ...f, locality: e.target.value }))}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <input
          placeholder="District"
          value={form.district}
          onChange={(e) => setForm((f) => ({ ...f, district: e.target.value }))}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <input
          placeholder="Province"
          value={form.province}
          onChange={(e) => setForm((f) => ({ ...f, province: e.target.value }))}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
      </div>

      <label className="block text-sm font-semibold text-slate-700">
        When did it start? (optional)
        <input
          type="date"
          value={form.incidentDate}
          onChange={(e) => setForm((f) => ({ ...f, incidentDate: e.target.value }))}
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
        />
      </label>

      <div className="border-t border-slate-200 pt-4">
        <p className="mb-3 text-xs text-slate-500">Optional contact details — kept private and never sent to AI tools.</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            placeholder="Your name"
            value={form.contactName}
            onChange={(e) => setForm((f) => ({ ...f, contactName: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <input
            placeholder="Phone"
            value={form.contactPhone}
            onChange={(e) => setForm((f) => ({ ...f, contactPhone: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <input
            type="email"
            placeholder="Email"
            value={form.contactEmail}
            onChange={(e) => setForm((f) => ({ ...f, contactEmail: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-full bg-[#0b2f6b] px-6 py-3 text-sm font-semibold text-white hover:bg-[#0a285c] disabled:opacity-50"
      >
        {submitting ? 'Submitting…' : 'Submit issue'}
      </button>
    </form>
  )
}

export function openRaiseAnIssueModal() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('tz:open-raise-issue'))
  }
}
