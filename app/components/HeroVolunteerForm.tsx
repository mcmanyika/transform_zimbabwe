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
  'mt-1 w-full rounded-lg border border-white/20 bg-[#0a1628]/55 px-2.5 py-2 text-[13px] text-white placeholder:text-white/40 outline-none transition focus:border-[#c9a227]/70 focus:ring-1 focus:ring-[#c9a227]/40 md:py-1.5 md:text-xs lg:py-2.5 lg:text-sm'

const labelClass = 'block text-[11px] font-medium text-white/90 md:text-[11px] lg:text-sm'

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
      <div className="rounded-2xl border border-white/15 bg-[#0b2f6b]/75 p-4 text-center shadow-2xl backdrop-blur-md md:p-5 lg:p-8">
        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#c9a227]">Get Involved</p>
        <h3 className="mt-1.5 font-display text-xl font-bold uppercase tracking-wide text-white lg:text-2xl">
          Thank you
        </h3>
        <p className="mt-2 text-xs leading-relaxed text-white/80 lg:text-sm">
          Your volunteer interest was received. We&apos;ll be in touch soon.
        </p>
      </div>
    )
  }

  return (
    <form
      onSubmit={submit}
      className="rounded-2xl border border-white/15 bg-[#0b2f6b]/75 p-3.5 shadow-2xl backdrop-blur-md md:p-4 lg:p-7"
      onMouseEnter={(e) => e.stopPropagation()}
    >
      <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#c9a227] lg:text-[11px]">
        Get Involved
      </p>
      <h2 className="mt-1 font-display text-lg font-bold uppercase tracking-wide text-white md:text-xl lg:text-[1.65rem]">
        Volunteer With Us
      </h2>

      {error && <p className="mt-2 text-xs text-red-300 lg:text-sm">{error}</p>}

      <div className="mt-3 grid grid-cols-2 gap-2 md:gap-2.5 lg:mt-5 lg:gap-3">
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

      <label className={`${labelClass} mt-2 block lg:mt-3`}>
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

      <label className={`${labelClass} mt-2 block lg:mt-3`}>
        Message <span className="font-normal text-white/50">(optional)</span>
        <textarea
          rows={2}
          value={form.message}
          onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
          placeholder="Tell us how you would like to help…"
          className={`${fieldClass} resize-none lg:min-h-[4.5rem]`}
        />
      </label>

      <button
        type="submit"
        disabled={submitting}
        className="mt-3 w-full rounded-xl bg-[#c9a227] px-4 py-2.5 text-xs font-bold text-[#0a1628] transition hover:bg-[#d4af37] disabled:opacity-60 md:py-2.5 lg:mt-5 lg:py-3.5 lg:text-sm"
      >
        {submitting ? 'Submitting…' : 'Register as Volunteer'}
      </button>
    </form>
  )
}
