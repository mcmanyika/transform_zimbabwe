'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import Header from './components/Header'
import HeroSection from './components/HeroSection'
import DonationModal from './components/DonationModal'
import Footer from './components/Footer'
import RevealOnScroll from './components/RevealOnScroll'
import { openRaiseAnIssueModal } from './components/RaiseAnIssueForm'
import { getNews, getLandingSectionSettings } from '@/lib/firebase/firestore'
import type { LandingSectionKey, LandingSectionSettings, News } from '@/types'

const quickLinks = [
  { label: 'Our Priorities', href: '/our-work' },
  { label: 'Raise an Issue', href: '/raise-an-issue', modal: 'raise-issue' as const },
  { label: 'Events', href: '/public-hearings' },
  { label: 'Get Involved', href: '/membership-application' },
  { label: 'News', href: '/news' },
]

export default function Home() {
  const [donationModalOpen, setDonationModalOpen] = useState(false)
  const [featuredStatement, setFeaturedStatement] = useState<News | null>(null)
  const [sectionSettings, setSectionSettings] = useState<LandingSectionSettings['sections'] | null>(
    null
  )
  const [newsletterEmail, setNewsletterEmail] = useState('')
  const [newsletterLoading, setNewsletterLoading] = useState(false)
  const [newsletterSuccess, setNewsletterSuccess] = useState(false)
  const [newsletterMessage, setNewsletterMessage] = useState(
    "Thank you — you're subscribed. We'll keep you updated."
  )
  const [newsletterError, setNewsletterError] = useState('')

  const showSection = (key: LandingSectionKey) => sectionSettings?.[key] !== false

  useEffect(() => {
    if (window.location.hash === '#donate') {
      setDonationModalOpen(true)
      window.history.replaceState(null, '', window.location.pathname)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const data = await getLandingSectionSettings()
        if (!cancelled) setSectionSettings(data.sections)
      } catch (error) {
        console.error('Error loading landing section settings:', error)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  async function handleNewsletterSubmit(e: React.FormEvent) {
    e.preventDefault()
    setNewsletterError('')
    setNewsletterSuccess(false)
    setNewsletterLoading(true)
    try {
      const res = await fetch('/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newsletterEmail }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to subscribe. Please try again.')
      }
      setNewsletterMessage(
        data?.alreadySubscribed
          ? 'This email is already subscribed.'
          : "Thank you — you're subscribed. We'll keep you updated."
      )
      setNewsletterSuccess(true)
      setNewsletterEmail('')
    } catch (err: any) {
      setNewsletterError(err?.message || 'Failed to subscribe. Please try again.')
    } finally {
      setNewsletterLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const articles = await getNews(true)
        const pressFirst =
          articles.find((a) => a.category === 'press' || a.category === 'announcement') ||
          articles[0] ||
          null
        if (!cancelled) setFeaturedStatement(pressFirst)
      } catch (error) {
        console.error('Error loading statements:', error)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <main className="min-h-screen bg-white text-[#102a43]">
      <Header onDonateClick={() => setDonationModalOpen(true)} />

      {showSection('hero') && <HeroSection />}

      {showSection('updates') && (
        <section id="updates" className="bg-white py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <RevealOnScroll className="mb-10 sm:mb-12">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400">
                From the movement
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0a1628] sm:text-4xl">
                Latest Updates
              </h2>
              <div className="mt-3 h-1 w-12 rounded-full bg-[#2f6fed]" />
            </RevealOnScroll>

            <div className="grid gap-12 md:grid-cols-[1.35fr_0.9fr] md:gap-14 md:items-start">
              <RevealOnScroll delayMs={80}>
                <article className="group">
                  <Link href="/news" className="block">
                    <div className="overflow-hidden rounded-2xl bg-slate-100 shadow-[0_20px_50px_rgba(10,22,40,0.08)] ring-1 ring-slate-200/80">
                      <img
                        src={featuredStatement?.image || '/images/parliament.png'}
                        alt="Official Statements"
                        className="aspect-[16/10] w-full object-cover transition duration-700 ease-out group-hover:scale-[1.03]"
                      />
                    </div>
                    <h3 className="mt-6 font-display text-2xl font-bold tracking-tight text-[#0a1628] sm:text-[1.7rem]">
                      Official Statements
                    </h3>
                    <p className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-[#2f6fed] transition group-hover:gap-3">
                      View all statements
                      <span aria-hidden>→</span>
                    </p>
                  </Link>
                </article>
              </RevealOnScroll>

              <RevealOnScroll delayMs={180} className="md:border-l md:border-slate-200 md:pl-10">
                <ul className="divide-y divide-slate-200">
                  {quickLinks.map((item) => (
                    <li key={item.href}>
                      {item.modal === 'raise-issue' ? (
                        <button
                          type="button"
                          onClick={openRaiseAnIssueModal}
                          className="group flex w-full items-center justify-between gap-4 py-6 text-left font-display text-2xl font-bold tracking-tight text-[#0a1628] transition hover:text-[#1456c4] sm:text-3xl"
                        >
                          <span>{item.label}</span>
                          <span
                            aria-hidden
                            className="translate-x-0 text-2xl text-[#1456c4] transition duration-200 group-hover:translate-x-1 sm:text-3xl"
                          >
                            →
                          </span>
                        </button>
                      ) : (
                        <Link
                          href={item.href}
                          className="group flex items-center justify-between gap-4 py-6 font-display text-2xl font-bold tracking-tight text-[#0a1628] transition hover:text-[#1456c4] sm:text-3xl"
                        >
                          <span>{item.label}</span>
                          <span
                            aria-hidden
                            className="translate-x-0 text-2xl text-[#1456c4] transition duration-200 group-hover:translate-x-1 sm:text-3xl"
                          >
                            →
                          </span>
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </RevealOnScroll>
            </div>
          </div>
        </section>
      )}

      {showSection('newsletter') && (
        <section
          id="newsletter"
          className="relative overflow-hidden bg-[#0b2f6b] py-16 sm:py-20"
        >
          <RevealOnScroll className="relative mx-auto max-w-4xl px-4 text-center sm:px-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/55">
              Newsletter
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Stay informed
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-white/70 sm:whitespace-nowrap sm:text-base">
              Subscribe for priorities, statements, and event updates from Transform Zimbabwe.
            </p>

            <form
              onSubmit={handleNewsletterSubmit}
              className="mx-auto mt-9 flex max-w-lg flex-col gap-3 sm:flex-row sm:rounded-full sm:border sm:border-white/15 sm:bg-black/20 sm:p-1.5 sm:backdrop-blur-sm"
            >
              <label htmlFor="newsletter-email" className="sr-only">
                Email address
              </label>
              <input
                id="newsletter-email"
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="Enter your email"
                className="w-full flex-1 rounded-full border border-white/15 bg-black/20 px-5 py-3.5 text-sm text-white placeholder:text-white/45 outline-none transition focus:border-white/35 sm:border-0 sm:bg-transparent sm:focus:border-0 sm:focus:ring-0"
              />
              <button
                type="submit"
                disabled={newsletterLoading}
                className="inline-flex items-center justify-center rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-[#071a3a] transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {newsletterLoading ? 'Subscribing…' : 'Subscribe'}
              </button>
            </form>

            {newsletterSuccess && (
              <p className="mt-4 text-sm text-emerald-300">{newsletterMessage}</p>
            )}
            {newsletterError && (
              <p className="mt-4 text-sm text-red-300">{newsletterError}</p>
            )}
          </RevealOnScroll>
        </section>
      )}

      <Footer />

      <DonationModal
        isOpen={donationModalOpen}
        onClose={() => setDonationModalOpen(false)}
      />
    </main>
  )
}
