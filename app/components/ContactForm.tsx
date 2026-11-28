'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { createContactSubmission, createNotification } from '@/lib/firebase/firestore'

export default function ContactForm() {
  const { user } = useAuth()
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    message: '',
  })
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (user) {
      setFormData((prev) => ({
        ...prev,
        name: user.displayName || prev.name,
        email: user.email || prev.email,
      }))
    }
  }, [user])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setSuccess(false)

    if (!formData.name.trim()) {
      setError('Please enter your name')
      setLoading(false)
      return
    }
    if (!formData.email.trim()) {
      setError('Please enter your email')
      setLoading(false)
      return
    }
    if (!formData.email.includes('@')) {
      setError('Please enter a valid email address')
      setLoading(false)
      return
    }
    if (!formData.message.trim()) {
      setError('Please enter a message')
      setLoading(false)
      return
    }

    try {
      await createContactSubmission({
        name: formData.name.trim(),
        email: formData.email.trim(),
        message: formData.message.trim(),
        userId: user?.uid,
      })

      try {
        await createNotification({
          type: 'new_contact',
          title: 'New Contact Message',
          message: `${formData.name.trim()} (${formData.email.trim()}) sent a message.`,
          link: '/dashboard/admin/contacts',
        })
      } catch {
        /* non-critical */
      }

      setSuccess(true)
      setFormData({
        name: user?.displayName || '',
        email: user?.email || '',
        message: '',
      })
      setTimeout(() => setSuccess(false), 5000)
    } catch (err: any) {
      console.error('Error submitting contact form:', err)
      setError(err.message || 'Failed to send message. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const fieldClass =
    'w-full rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-sm text-[#0a1628] outline-none transition placeholder:text-slate-400 focus:border-[#1456c4] focus:bg-white focus:ring-2 focus:ring-[#1456c4]/20'

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Thank you! Your message has been sent successfully.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
            Name
          </label>
          <input
            id="contact-name"
            type="text"
            placeholder="Your name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className={fieldClass}
            required
          />
        </div>
        <div>
          <label htmlFor="contact-email" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
            Email
          </label>
          <input
            id="contact-email"
            type="email"
            placeholder="you@email.com"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            className={fieldClass}
            required
          />
        </div>
      </div>

      <div>
        <label htmlFor="contact-message" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
          Message
        </label>
        <textarea
          id="contact-message"
          rows={5}
          placeholder="How can we help?"
          value={formData.message}
          onChange={(e) => setFormData({ ...formData, message: e.target.value })}
          className={`${fieldClass} resize-y min-h-[120px]`}
          required
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="inline-flex w-full items-center justify-center rounded-full bg-gradient-to-r from-[#071a3a] via-[#0b2f6b] to-[#123f8a] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_10px_28px_rgba(11,47,107,0.28)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:min-w-[180px]"
      >
        {loading ? 'Sending…' : 'Send Message'}
      </button>
    </form>
  )
}
