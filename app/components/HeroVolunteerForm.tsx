'use client'

import { useState } from 'react'

const PROVINCES = [
  'Bulawayo',
  'Harare',
  'Manicaland',
  'Mashonaland Central',
  'Mashonaland East',
  'Mashonaland West',
  'Masvingo',
  'Matabeleland North',
  'Matabeleland South',
  'Midlands',
  'Diaspora',
]

const INTERESTS = [
  'Community Outreach',
  'Events & Mobilisation',
  'Communications & Media',
  'Digital / Social Media',
  'Youth Engagement',
  'Fundraising',
  'Administration',
  'Research & Policy',
  'Other',
]

const fieldClass =
  'mt-1.5 w-full rounded-lg border border-white/20 bg-[#0a1628]/55 px-3 py-2.5 text-sm text-white placeholder:text-white/40 outline-none transition focus:border-[#c9a227]/70 focus:ring-1 focus:ring-[#c9a227]/40'

const labelClass = 'block text-xs font-medium text-white/90 sm:text-sm'

export default function HeroVolunteerForm() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    province: '',
    interest: '',
    message: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setSubmitting(true)
      setError('')
      const res = await fetch('/api/volunteer/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Submission failed')
      setDone(true)
    } catch (err: any) {
      setError(err.message || 'Submission failed')
    } finally {
      setSubmitting(false)
    }
  }

  if (done) {
    return (
      <div className="rounded-2xl border border-white/15 bg-[#0b2f6b]/75 p-6 text-center shadow-2xl backdrop-blur-md sm:p-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#c9a227]">Get Involved</p>
        <h3 className="mt-2 font-display text-2xl font-bold uppercase tracking-wide text-white">Thank you</h3>
        <p className="mt-3 text-sm leading-relaxed text-white/80">
          Your volunteer interest was received. We&apos;ll be in touch soon.
        </p>
      </div>
    )
  }

  return (
    <form
      onSubmit={submit}
      className="rounded-2xl border border-white/15 bg-[#0b2f6b]/75 p-5 shadow-2xl backdrop-blur-md sm:p-7"
      onMouseEnter={(e) => e.stopPropagation()}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#c9a227]">Get Involved</p>
      <h2 className="mt-1.5 font-display text-2xl font-bold uppercase tracking-wide text-white sm:text-[1.65rem]">
        Volunteer With Us
      </h2>

      {error && <p className="mt-3 text-sm text-red-300">{error}</p>}

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <label className={labelClass}>
          Full name
          <input
            required
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Your full name"
            className={fieldClass}
          />
        </label>
        <label className={labelClass}>
          Email
          <input
            required
            type="email"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            placeholder="you@example.com"
            className={fieldClass}
          />
        </label>
        <label className={labelClass}>
          Phone
          <input
            value={form.phone}
            onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            placeholder="+263…"
            className={fieldClass}
          />
        </label>
        <label className={labelClass}>
          Province
          <select
            required
            value={form.province}
            onChange={(e) => setForm((f) => ({ ...f, province: e.target.value }))}
            className={`${fieldClass} appearance-none`}
          >
            <option value="" disabled className="bg-[#0b2f6b] text-white">
              Select province
            </option>
            {PROVINCES.map((p) => (
              <option key={p} value={p} className="bg-[#0b2f6b] text-white">
                {p}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className={`${labelClass} mt-3 block`}>
        Area of interest
        <select
          required
          value={form.interest}
          onChange={(e) => setForm((f) => ({ ...f, interest: e.target.value }))}
          className={`${fieldClass} appearance-none`}
        >
          <option value="" disabled className="bg-[#0b2f6b] text-white">
            Select interest
          </option>
          {INTERESTS.map((item) => (
            <option key={item} value={item} className="bg-[#0b2f6b] text-white">
              {item}
            </option>
          ))}
        </select>
      </label>

      <label className={`${labelClass} mt-3 block`}>
        Message <span className="font-normal text-white/50">(optional)</span>
        <textarea
          rows={3}
          value={form.message}
          onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
          placeholder="Tell us how you would like to help…"
          className={`${fieldClass} resize-none`}
        />
      </label>

      <button
        type="submit"
        disabled={submitting}
        className="mt-5 w-full rounded-xl bg-[#c9a227] px-4 py-3.5 text-sm font-bold text-[#0a1628] transition hover:bg-[#d4af37] disabled:opacity-60"
      >
        {submitting ? 'Submitting…' : 'Register as Volunteer'}
      </button>
    </form>
  )
}
