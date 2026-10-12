'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link';
import Header from './components/Header';
import HeroSection from './components/HeroSection';
import ContactForm from './components/ContactForm';
import DonationModal from './components/DonationModal';
import Chatbot from './components/Chatbot';
import TwitterEmbed from './components/TwitterEmbed';
import Footer from './components/Footer';
import { getGalleryImages, getOrganizations, getVideos, getNews, trackDownload, getDownloadCount, getLandingSectionSettings, defaultLandingSectionSettings } from '@/lib/firebase/firestore'
import type { GalleryImage, Organization, Video, News, LandingSectionKey } from '@/types'

const fallbackOrganizations = [
  'Transform Zimbabwe',
  'CCC Progressive',
  'National Democratic Working Group',
  'International Socialist Organisation',
  'Zimbabwe National Students Union',
  'ARTUZ',
  'SAPES Trust',
  'ZCTU',
  'Mine Workers Union of Zimbabwe'
]

const affiliateLinks: Record<string, string> = {
  'SAPES Trust': 'https://sapes.org.zw/',
}

function formatArticleDate(date: unknown): string {
  if (!date) return ''
  const d =
    date instanceof Date ? date : (date as { toDate?: () => Date })?.toDate?.() || new Date(date as string)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export default function Home() {
  const fallbackIntroVideoId = 'B5s-YFdSEHI'
  const [donationModalOpen, setDonationModalOpen] = useState(false)
  const [newsletterEmail, setNewsletterEmail] = useState('')
  const [newsletterLoading, setNewsletterLoading] = useState(false)
  const [newsletterSuccess, setNewsletterSuccess] = useState(false)
  const [newsletterSuccessMessage, setNewsletterSuccessMessage] = useState(
    "Thank you — you're subscribed. We'll keep you updated."
  )
  const [newsletterError, setNewsletterError] = useState('')
  const [galleryImages, setGalleryImages] = useState<GalleryImage[]>([])
  const [galleryLoading, setGalleryLoading] = useState(true)
  const [galleryLightbox, setGalleryLightbox] = useState<number | null>(null)
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [introVideo, setIntroVideo] = useState<Video | null>(null)
  const [billDownloadCount, setBillDownloadCount] = useState(0)
  const [contactOpen, setContactOpen] = useState(false)
  const [affiliateJoinModalOpen, setAffiliateJoinModalOpen] = useState(false)
  const [donationPrefillMessage, setDonationPrefillMessage] = useState('')
  const [recentArticles, setRecentArticles] = useState<News[]>([])
  const [articlesLoading, setArticlesLoading] = useState(true)
  const [sections, setSections] = useState<Record<LandingSectionKey, boolean>>(
    () => defaultLandingSectionSettings().sections
  )
  const [sectionsReady, setSectionsReady] = useState(false)

  // Declaration cards scroll-in animation
  const declarationCardsRef = useRef<HTMLDivElement>(null)
  const [cardsVisible, setCardsVisible] = useState(false)

  useEffect(() => {
    void (async () => {
      const data = await getLandingSectionSettings()
      setSections(data.sections)
      setSectionsReady(true)
    })()
  }, [])

  useEffect(() => {
    const el = declarationCardsRef.current
    if (!el || !sections.declaration) return
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setCardsVisible(true); observer.disconnect() } },
      { threshold: 0.15 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [sections.declaration])

  useEffect(() => {
    // Handle hash navigation to open modal
    const handleHashChange = () => {
      if (window.location.hash === '#donate') {
        setDonationModalOpen(true)
        // Remove hash from URL without scrolling
        window.history.replaceState(null, '', window.location.pathname)
      }
    }

    // Check on mount
    if (window.location.hash === '#donate') {
      setDonationModalOpen(true)
      window.history.replaceState(null, '', window.location.pathname)
    }

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  useEffect(() => {
    if (!sectionsReady) return
    if (!sections.gallery) {
      setGalleryLoading(false)
      setGalleryImages([])
      return
    }
    const loadGallery = async () => {
      try {
        setGalleryLoading(true)
        const images = await getGalleryImages(true) // published only
        const latestFirst = [...images].sort((a, b) => {
          const aTime = a.createdAt instanceof Date ? a.createdAt.getTime() : new Date(a.createdAt as any).getTime()
          const bTime = b.createdAt instanceof Date ? b.createdAt.getTime() : new Date(b.createdAt as any).getTime()
          return bTime - aTime
        })
        setGalleryImages(latestFirst.slice(0, 10)) // Show latest 10 uploads
      } catch (error) {
        console.error('Error loading gallery:', error)
      } finally {
        setGalleryLoading(false)
      }
    }
    void loadGallery()
  }, [sectionsReady, sections.gallery])

  useEffect(() => {
    if (!sectionsReady || !sections.affiliates) return
    const loadOrganizations = async () => {
      try {
        const orgs = await getOrganizations(true)
        setOrganizations(orgs)
      } catch (error) {
        console.error('Error loading organizations:', error)
      }
    }
    void loadOrganizations()
  }, [sectionsReady, sections.affiliates])

  useEffect(() => {
    if (!sectionsReady || !sections.introVideo) return
    const loadIntroVideo = async () => {
      try {
        const videos = await getVideos(true)
        if (!videos.length) return
        const featured = videos.find((video) => video.isFeatured) || videos[0]
        setIntroVideo(featured)
      } catch (error) {
        console.error('Error loading intro video:', error)
      }
    }
    void loadIntroVideo()
  }, [sectionsReady, sections.introVideo])

  useEffect(() => {
    if (!sectionsReady || !sections.billDownload) return
    void getDownloadCount('amendment-bill-no3').then(setBillDownloadCount)
  }, [sectionsReady, sections.billDownload])

  useEffect(() => {
    if (!sectionsReady) return
    if (!sections.articles) {
      setArticlesLoading(false)
      setRecentArticles([])
      return
    }
    const loadRecentArticles = async () => {
      try {
        setArticlesLoading(true)
        const all = await getNews(true)
        setRecentArticles(all.slice(0, 3))
      } catch (error) {
        console.error('Error loading recent articles:', error)
        setRecentArticles([])
      } finally {
        setArticlesLoading(false)
      }
    }
    void loadRecentArticles()
  }, [sectionsReady, sections.articles])

  const handleBillDownload = async () => {
    try {
      await trackDownload('amendment-bill-no3', 'Constitution of Zimbabwe Amendment (No. 3) Bill, 2026')
      setBillDownloadCount((prev) => prev + 1)
    } catch (err) {
      console.error('Error tracking download:', err)
    }
  }

  const openDonationModal = (prefillMessage = '') => {
    setDonationPrefillMessage(prefillMessage)
    setDonationModalOpen(true)
  }

  const closeDonationModal = () => {
    setDonationModalOpen(false)
    setDonationPrefillMessage('')
  }

  const handleNewsletterSubscribe = async (e: React.FormEvent) => {
    e.preventDefault()
    setNewsletterError('')
    setNewsletterSuccess(false)

    const email = newsletterEmail.trim().toLowerCase()
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setNewsletterError('Please enter a valid email address.')
      return
    }

    setNewsletterLoading(true)
    try {
      const response = await fetch('/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = await response.json()
      if (!response.ok) {
        throw new Error(data?.error || 'Failed to subscribe')
      }
      setNewsletterSuccessMessage(
        data?.alreadySubscribed
          ? 'This email is already subscribed. You\'re all set.'
          : 'Thank you — you\'re subscribed. We\'ll keep you updated.'
      )
      setNewsletterSuccess(true)
      setNewsletterEmail('')
    } catch (err: any) {
      setNewsletterError(err?.message || 'Failed to subscribe. Please try again.')
    } finally {
      setNewsletterLoading(false)
    }
  }

  const introVideoId = introVideo?.youtubeVideoId || fallbackIntroVideoId
  const introVideoTitle = introVideo?.title || 'DCP Launch Video'
  const show = (key: LandingSectionKey) => sectionsReady && sections[key]
  const whatsappDigits = (process.env.NEXT_PUBLIC_WHATSAPP_BUSINESS_PHONE || '').replace(/\D/g, '')
  const whatsappDisplay = !whatsappDigits
    ? ''
    : whatsappDigits.length === 11 && whatsappDigits.startsWith('1')
      ? `+1 ${whatsappDigits.slice(1, 4)} ${whatsappDigits.slice(4, 7)} ${whatsappDigits.slice(7)}`
      : whatsappDigits.length === 12 && whatsappDigits.startsWith('263')
        ? `+263 ${whatsappDigits.slice(3, 5)} ${whatsappDigits.slice(5, 8)} ${whatsappDigits.slice(8)}`
        : `+${whatsappDigits}`

  return (
    <main className="min-h-screen bg-white text-slate-900">
      <Header onDonateClick={() => openDonationModal()} onContactClick={() => setContactOpen(true)} startAtBottom />

      {!sectionsReady ? (
        <div className="relative z-10 flex min-h-[50vh] items-center justify-center bg-white pt-20">
          <div
            className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900"
            aria-label="Loading"
          />
        </div>
      ) : (
        <>
      {show('hero') && (
        <div className="hidden md:block">
          <HeroSection />
        </div>
      )}

      {/* All content below hero - sits above hero with z-index */}
      <div className={`relative z-10 pt-20 ${show('hero') ? 'md:pt-0' : ''}`}>

        {/* YouTube Intro Video */}
        {show('introVideo') && (
        <section className="bg-slate-50 py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-black shadow-lg">
              <div className="aspect-video w-full">
                <iframe
                  className="h-full w-full"
                  src={`https://www.youtube.com/embed/${introVideoId}?rel=0`}
                  title={introVideoTitle}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              </div>
            </div>
          </div>
        </section>
        )}

        {/* National Referendum Declaration */}
        {show('declaration') && (
        <section id="updates" className="bg-white py-16 sm:py-20 border-b border-slate-200">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
              <div className="grid gap-0 md:grid-cols-[1.15fr_0.85fr]">
                <div className="p-6 text-center sm:p-8 md:p-10 md:text-left">
                  <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.25em] text-slate-400 md:text-left">
                    National Referendum Declaration
                  </p>
                  <p className="mx-auto max-w-2xl text-sm leading-relaxed text-slate-700 sm:text-base md:mx-0">
                    Zimbabwe stands at a defining constitutional moment. A proposed constitutional amendment seeks to extend presidential and parliamentary tenure without direct approval by the citizens of Zimbabwe.
                  </p>
                  <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-700 sm:text-base md:mx-0">
                    This is not a minor procedural reform. It alters the sovereign right of the people to choose their leaders at regular constitutional intervals. The Constitution of Zimbabwe (2013) was adopted by referendum. Any change affecting the people&apos;s right to elect and replace leadership must therefore return to the people.
                  </p>

                  <div className="mt-7 flex flex-wrap justify-center gap-3 md:justify-start">
                    <Link
                      href="/petitions"
                      className="group inline-flex items-center gap-2.5 rounded-full bg-slate-900 px-8 py-3.5 text-sm font-semibold text-white transition-all duration-200 hover:bg-slate-800 hover:-translate-y-0.5 active:translate-y-0"
                    >
                      <span>Sign Petition</span>
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                      </svg>
                    </Link>
                    <a
                      href={`mailto:bills@parlzim.gov.zw?subject=${encodeURIComponent('Public Submission – Constitution Amendment Bill, 2026')}&body=${encodeURIComponent(`Dear Clerk of Parliament,

I write as a citizen to oppose amendments that extend tenure, remove direct presidential elections, weaken ZEC, alter the role of the Defence Forces, politicise traditional leaders, or dissolve independent commissions.
The 2013 Constitution was adopted by referendum. Any change affecting tenure or how leaders are elected must be approved by the people through a referendum.
I respectfully urge Parliament to reject the Bill in its current form and preserve Zimbabwe's democratic safeguards.

Name:
Province:
Contact:`)}`}
                      className="inline-flex items-center rounded-full border border-slate-300 bg-white px-8 py-3.5 text-sm font-semibold text-slate-800 transition-all duration-200 hover:bg-slate-50 hover:-translate-y-0.5 active:translate-y-0"
                    >
                      Email Parliament
                    </a>
                  </div>
                </div>

                <div className="border-t border-slate-200 bg-gradient-to-br from-slate-50 to-white p-5 md:border-l md:border-t-0 md:p-6">
                  <div className="mx-auto max-w-[270px]">
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                      <img
                        src="/downloads/courtCase.jpeg"
                        alt="Court case filing document"
                        className="h-auto w-full object-cover"
                      />
                    </div>
                    <a
                      href="/downloads/courtCase.jpeg"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex w-full items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                    >
                      View Full Filing
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
        )}

        {/* Civic Engagement Stripe */}
        {show('billDownload') && (
        <section className="bg-gradient-to-r from-blue-950 via-blue-900 to-blue-800 py-8 sm:py-10">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
            <div className="mb-3 flex justify-center">
              <svg className="h-10 w-10 text-yellow-300 sm:h-12 sm:w-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h2 className="mb-2 text-xl font-bold text-white sm:text-2xl">Download the Proposed Amendment Bill No. 3</h2>
            <p className="text-sm text-blue-100/85 sm:text-base">
              Read the full PDF version of the Constitution of Zimbabwe Amendment (No. 3) Bill, 2026.
            </p>
            <div className="mt-5 flex flex-col items-center justify-center gap-2 sm:flex-row sm:gap-3">
              <a
                href="https://firebasestorage.googleapis.com/v0/b/defend-constitution-plat-dba4c.firebasestorage.app/o/resources%2F1771394376305-H.B.%201%2C%202026%20Constitution%20of%20Zimbabwe%20Amendment%20(No.%203)%202026.pdf?alt=media&token=7ba8167f-39ae-4e06-b2d2-b957dca04042"
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleBillDownload}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-white px-5 py-2.5 text-xs font-semibold text-slate-900 hover:bg-slate-100 transition-colors sm:w-auto sm:px-6 sm:py-3 sm:text-sm"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                Download PDF
              </a>
              <Link
                href="/petitions"
                className="inline-flex w-full items-center justify-center rounded-md border-2 border-white px-5 py-2.5 text-xs font-semibold text-white hover:bg-white/10 transition-colors sm:w-auto sm:px-6 sm:py-3 sm:text-sm"
              >
                Sign a Petition
              </Link>
            </div>
            {billDownloadCount > 0 && (
              <p className="mt-4 text-xs text-blue-100/70">
                <span className="font-semibold text-yellow-300">{billDownloadCount.toLocaleString()}</span> {billDownloadCount === 1 ? 'download' : 'downloads'}
              </p>
            )}
          </div>
        </section>
        )}

        {/* Donate Appeal */}
        {show('donate') && (
        <section id="donate-section" className="bg-slate-50 py-10 sm:py-16">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="grid md:grid-cols-2">
                {/* Left – Message */}
                <div className="flex flex-col justify-center p-6 sm:p-10">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-blue-700">Support the Cause</p>
                  <h2 className="mb-3 text-2xl font-bold text-slate-900 sm:text-3xl">
                    Donations help efforts to pushback on Agenda 2030
                  </h2>
                  <p className="mb-4 text-sm leading-relaxed text-slate-600 sm:text-base">
                    No amount is too small — together we can protect Zimbabwe&apos;s democratic future.
                  </p>
                  <ul className="mb-6 space-y-2">
                    {[
                      'Fund civic education & awareness campaigns',
                      'Support legal challenges to unconstitutional actions',
                      'Enable grassroots community mobilisation',
                    ].map((item) => (
                      <li key={item} className="flex items-start gap-2 text-sm text-slate-700">
                        <svg className="mt-0.5 h-4 w-4 flex-shrink-0 text-yellow-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                        {item}
                      </li>
                    ))}
                  </ul>
                  <div className="flex flex-col gap-2 sm:flex-row sm:gap-3">
                    <button
                      onClick={() => openDonationModal()}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-yellow-500 px-6 py-3 text-sm font-semibold text-slate-900 shadow-sm transition-colors hover:bg-yellow-400 sm:w-auto"
                    >
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                      </svg>
                      Donate Now
                    </button>
                    <Link
                      href="/membership-application"
                      className="inline-flex w-full items-center justify-center rounded-lg border-2 border-slate-900 px-6 py-3 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-900 hover:text-white sm:w-auto"
                    >
                      Become a Member
                    </Link>
                  </div>
                </div>
                {/* Right – Visual */}
                <div className="relative hidden md:block">
                  <div className="absolute inset-0 bg-gradient-to-br from-slate-100 via-slate-200 to-slate-300" />
                  <div className="relative flex h-full flex-col items-center justify-center p-10 text-center text-slate-800">
                    <svg className="mb-4 h-16 w-16 text-blue-700 opacity-90" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                    </svg>
                    <p className="text-3xl font-extrabold sm:text-4xl">100%</p>
                    <p className="mt-1 text-sm font-medium text-slate-500">of donations go directly<br />to defending our Constitution</p>
                    <div className="mt-6 flex items-center gap-4 text-xs text-slate-400">
                      <div className="text-center">
                        <p className="text-lg font-bold text-slate-700">Secure</p>
                        <p>Stripe payments</p>
                      </div>
                      <div className="h-8 w-px bg-slate-300" />
                      <div className="text-center">
                        <p className="text-lg font-bold text-slate-700">Transparent</p>
                        <p>Track your impact</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
        )}

        {/* NCRMAI Report Violation — WhatsApp */}
        {show('reportViolation') && (
        <section id="report-violation-section" className="bg-slate-950">
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
            <div className="overflow-hidden rounded-2xl border border-white/10 shadow-2xl shadow-black/40">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/ncrmai-report-violation-banner.png"
                alt="NCRMAI Report Violation — report intimidation or brutality safely on WhatsApp"
                className="block h-auto w-full"
              />
              <div className="flex flex-col gap-4 bg-slate-900 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#25D366]">
                    NCRMAI
                  </p>
                  <p className="mt-1 text-sm text-slate-300 sm:text-base">
                    Report intimidation or brutality safely via WhatsApp.
                  </p>
                  {whatsappDisplay && (
                    <p className="mt-2 font-mono text-sm font-semibold tracking-wide text-white sm:text-base">
                      {whatsappDisplay}
                    </p>
                  )}
                </div>
                <a
                  href={`https://wa.me/${whatsappDigits}?text=${encodeURIComponent('Report Violation')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-[#25D366] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#20bd5a]"
                >
                  <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                  </svg>
                  Report on WhatsApp
                </a>
              </div>
            </div>
          </div>
        </section>
        )}

        {/* CTA Section */}
        {show('cta') && (
        <section id="cta-section" className="bg-gradient-to-r from-blue-950 via-blue-900 to-blue-800 py-8 text-white sm:py-12">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
            <h2 className="mb-3 text-2xl font-bold sm:text-3xl md:text-4xl">Ready to Make a Difference?</h2>
            <p className="mb-6 text-sm text-slate-300 sm:text-base">
              Join thousands of citizens working together to oppose the 2030 agenda, defend the Constitution, and protect our democratic values.
            </p>
            <div className="flex flex-col items-center justify-center gap-2 sm:flex-row sm:gap-3">
              <Link
                href="/signup"
                className="inline-flex w-full items-center justify-center rounded-md bg-white px-5 py-2.5 text-xs font-semibold text-slate-900 hover:bg-slate-100 transition-colors sm:w-auto sm:px-6 sm:py-3 sm:text-sm"
              >
                Join the Platform
              </Link>
              <button
                onClick={() => openDonationModal()}
                className="inline-flex w-full items-center justify-center rounded-md border-2 border-white px-5 py-2.5 text-xs font-semibold hover:bg-white/10 transition-colors sm:w-auto sm:px-6 sm:py-3 sm:text-sm"
              >
                Support Our Work
              </button>
            </div>
          </div>
        </section>
        )}

        {/* Email subscription */}
        {show('newsletter') && (
        <section id="newsletter-section" className="bg-white py-10 sm:py-14 border-t border-slate-200">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-8 sm:px-10 sm:py-10 text-center">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-blue-700">Stay Informed</p>
              <h2 className="mb-3 text-2xl font-bold text-slate-900 sm:text-3xl">
                Subscribe for updates
              </h2>
              <p className="mx-auto mb-6 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
                Get campaign news, petition alerts, and civic updates.
              </p>

              {newsletterSuccess ? (
                <div className="mx-auto max-w-md rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                  {newsletterSuccessMessage}
                </div>
              ) : (
                <form onSubmit={handleNewsletterSubscribe} className="mx-auto flex max-w-md flex-col gap-3 sm:flex-row">
                  <label htmlFor="newsletter-email" className="sr-only">
                    Email address
                  </label>
                  <input
                    id="newsletter-email"
                    type="email"
                    required
                    value={newsletterEmail}
                    onChange={(e) => {
                      setNewsletterEmail(e.target.value)
                      if (newsletterError) setNewsletterError('')
                    }}
                    placeholder="you@email.com"
                    className="w-full flex-1 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/20"
                  />
                  <button
                    type="submit"
                    disabled={newsletterLoading}
                    className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {newsletterLoading ? 'Subscribing...' : 'Subscribe'}
                  </button>
                </form>
              )}

              {newsletterError && (
                <p className="mx-auto mt-3 max-w-md text-sm text-red-600">{newsletterError}</p>
              )}

              <p className="mt-4 text-xs text-slate-500">
                No spam. Unsubscribe anytime.
              </p>
            </div>
          </div>
        </section>
        )}

        {/* Recent Articles */}
        {show('articles') && (
        <section className="border-t border-slate-200 bg-white py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-700">News &amp; Updates</p>
                <h2 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">Recent Articles</h2>
              </div>
              <Link
                href="/news"
                className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-blue-800 transition-colors hover:text-yellow-600"
              >
                View all articles
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            </div>

            {articlesLoading ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="animate-pulse rounded-xl border border-slate-200 bg-slate-50 p-5">
                    <div className="mb-3 h-3 w-24 rounded bg-slate-200" />
                    <div className="mb-2 h-5 w-full rounded bg-slate-200" />
                    <div className="mb-2 h-4 w-full rounded bg-slate-200" />
                    <div className="h-3 w-4/5 rounded bg-slate-200" />
                  </div>
                ))}
              </div>
            ) : recentArticles.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center text-sm text-slate-600">
                No articles published yet.{' '}
                <Link href="/news" className="font-semibold text-blue-800 underline-offset-2 hover:underline">
                  Visit the news page
                </Link>{' '}
                for updates.
              </p>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {recentArticles.map((article) => (
                  <Link
                    key={article.id}
                    href={`/news/${article.id}`}
                    className="group flex flex-col rounded-xl border border-slate-200 bg-white p-4 transition-all duration-300 hover:border-blue-300 hover:shadow-md sm:p-5"
                  >
                    <div className="flex flex-1 flex-col">
                      <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        {article.category && (
                          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-blue-800">{article.category}</span>
                        )}
                        <span>{formatArticleDate(article.publishedAt ?? article.createdAt)}</span>
                      </div>
                      <h3 className="mb-2 line-clamp-2 text-base font-bold text-slate-900 transition-colors group-hover:text-blue-900 sm:text-lg">
                        {article.title}
                      </h3>
                      <p className="line-clamp-3 flex-1 text-sm text-slate-600">{article.description}</p>
                      <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-blue-800 opacity-90 transition-opacity group-hover:opacity-100">
                        Read article
                        <svg className="h-4 w-4 transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>
        )}

        {/* Affiliated Organizations Section */}
        {show('affiliates') && (
        <section id="affiliates-section" className="bg-white py-10 sm:py-14 border-t border-slate-200">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-8 text-center sm:mb-10">
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">
                Partnerships
              </p>
              <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                Organisations Affiliated to Us
              </h2>
              <div className="mt-4 flex flex-col items-center justify-center gap-2">
                <span className="text-xs font-medium text-slate-500 sm:text-sm">
                  Join as an affiliate
                </span>
                <button
                  onClick={() => setAffiliateJoinModalOpen(true)}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-blue-700 text-blue-700 transition-colors hover:bg-yellow-500 hover:text-slate-900"
                  aria-label="Request to join as an affiliate"
                  title="Request to join"
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(organizations.length > 0
                ? organizations.map((org) => org.name === 'Amalgamation of Rural Teachers Union of Zimbabwe' ? 'ARTUZ' : org.name)
                : fallbackOrganizations
              ).map((org) => {
                const link = affiliateLinks[org]
                const cardClassName = "rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-center text-sm font-medium text-slate-800 transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:bg-white hover:shadow-sm"

                if (link) {
                  return (
                    <a
                      key={org}
                      href={link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${cardClassName} block hover:text-blue-700`}
                    >
                      {org}
                    </a>
                  )
                }

                return (
                  <div
                    key={org}
                    className={cardClassName}
                  >
                    {org}
                  </div>
                )
              })}
            </div>
          </div>
        </section>
        )}

        {/* Gallery Section */}
        {show('gallery') && !galleryLoading && galleryImages.length > 0 && (
          <section id="gallery-section" className="bg-slate-900 pt-px">

            {/* Full-width image grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {galleryImages.map((image, index) => (
                <div
                  key={image.id}
                  className={`relative aspect-square overflow-hidden cursor-pointer group ${index >= 4 ? 'hidden sm:block' : ''}`}
                  onClick={() => setGalleryLightbox(index)}
                >
                  <img
                    src={image.imageUrl}
                    alt={image.title || 'Gallery image'}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors duration-300 flex flex-col justify-between p-2">
                    {/* Share icons - top right */}
                    <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-300" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={(e) => { e.stopPropagation(); window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent((image.title || 'Gallery image') + ' – Defend the Constitution Platform')}&url=${encodeURIComponent('https://dcpzim.com/gallery')}`, '_blank') }}
                        className="rounded-full bg-black/60 p-1.5 text-white hover:bg-black/80 transition-colors"
                        title="Share on X"
                      >
                        <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent('https://dcpzim.com/gallery')}`, '_blank') }}
                        className="rounded-full bg-black/60 p-1.5 text-white hover:bg-black/80 transition-colors"
                        title="Share on Facebook"
                      >
                        <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" /></svg>
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent((image.title || 'Gallery image') + ' – Defend the Constitution Platform')}%20${encodeURIComponent('https://dcpzim.com/gallery')}`, '_blank') }}
                        className="rounded-full bg-black/60 p-1.5 text-white hover:bg-black/80 transition-colors"
                        title="Share on WhatsApp"
                      >
                        <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24"><path d="M12.04 2c-5.45 0-9.91 4.46-9.91 9.91 0 1.75.46 3.45 1.35 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.45 0 9.91-4.46 9.91-9.91S17.49 2 12.04 2zm0 18.15c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31c-.82-1.31-1.26-2.83-1.26-4.38 0-4.54 3.7-8.24 8.24-8.24 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 012.41 5.83c.01 4.54-3.68 8.23-8.22 8.23z" /></svg>
                      </button>
                    </div>
                    {/* Title - bottom */}
                    {image.title && (
                      <p className="text-white text-xs font-medium opacity-0 group-hover:opacity-100 transition-opacity duration-300 truncate">
                        {image.title}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>


            {/* Gallery Lightbox */}
            {galleryLightbox !== null && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm p-4"
                onClick={() => setGalleryLightbox(null)}
              >
                {/* Close */}
                <button
                  onClick={() => setGalleryLightbox(null)}
                  className="absolute top-4 right-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 transition-colors z-10"
                >
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>

                {/* Previous */}
                {galleryLightbox > 0 && (
                  <button
                    onClick={(e) => { e.stopPropagation(); setGalleryLightbox(galleryLightbox - 1) }}
                    className="absolute left-4 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 transition-colors z-10"
                  >
                    <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>
                )}

                {/* Next */}
                {galleryLightbox < galleryImages.length - 1 && (
                  <button
                    onClick={(e) => { e.stopPropagation(); setGalleryLightbox(galleryLightbox + 1) }}
                    className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 transition-colors z-10"
                  >
                    <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                )}

                {/* Image */}
                <div
                  className="relative max-w-4xl w-full max-h-[85vh] animate-[fadeInScale_0.2s_ease-out]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <img
                    src={galleryImages[galleryLightbox].imageUrl}
                    alt={galleryImages[galleryLightbox].title || 'Gallery image'}
                    className="w-full h-auto max-h-[85vh] object-contain rounded-lg"
                  />
                  {galleryImages[galleryLightbox].title && (
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent rounded-b-lg px-4 py-3">
                      <p className="text-white text-sm font-medium">{galleryImages[galleryLightbox].title}</p>
                      {galleryImages[galleryLightbox].categoryName && (
                        <p className="text-white/60 text-xs">{galleryImages[galleryLightbox].categoryName}</p>
                      )}
                    </div>
                  )}
                </div>

                {/* Counter */}
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-white/60 text-xs">
                  {galleryLightbox + 1} / {galleryImages.length}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Affiliate Join Modal */}
        {affiliateJoinModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-[fadeIn_0.2s_ease-out]"
            onClick={() => setAffiliateJoinModalOpen(false)}
          >
            <div
              className="relative w-full max-w-md rounded-xl bg-white p-6 shadow-2xl animate-[fadeInScale_0.2s_ease-out]"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setAffiliateJoinModalOpen(false)}
                className="absolute right-3 top-3 rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                aria-label="Close affiliate join modal"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>

              <div className="mb-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">Affiliate Requests</p>
                <h3 className="mt-2 text-xl font-bold text-slate-900">Interested in Joining Our Affiliates?</h3>
              </div>

              <p className="text-sm leading-relaxed text-slate-600">
                If your organisation wants to affiliate with us, please contact us and share your request to join.
              </p>

              <div className="mt-6 flex gap-3">
                <button
                  onClick={() => setAffiliateJoinModalOpen(false)}
                  className="inline-flex flex-1 items-center justify-center rounded-md border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    setAffiliateJoinModalOpen(false)
                    setContactOpen(true)
                  }}
                  className="inline-flex flex-1 items-center justify-center rounded-md bg-yellow-500 px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-yellow-400 transition-colors"
                >
                  Contact Us
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Contact Modal */}
        {contactOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-[fadeIn_0.2s_ease-out]"
            onClick={() => setContactOpen(false)}
            onKeyDown={(e) => { if (e.key === 'Escape') setContactOpen(false) }}
            tabIndex={-1}
            ref={(el) => el?.focus()}
          >
            <div
              className="relative w-full max-w-lg bg-white rounded-xl shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto animate-[fadeInScale_0.2s_ease-out]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Close Button */}
              <button
                onClick={() => setContactOpen(false)}
                className="absolute top-4 right-4 z-10 rounded-full bg-white/20 p-2 hover:bg-white/30 transition-colors backdrop-blur-sm"
              >
                <svg className="h-5 w-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>

              {/* Header */}
              <div className="bg-blue-950 px-6 py-5">
                <h2 className="text-xl font-bold text-white">Contact Us</h2>
                <p className="mt-1 text-sm text-blue-100/75">We'd love to hear from you</p>
              </div>

              {/* Body */}
              <div className="p-6">
                <p className="mb-5 text-sm text-slate-600">
                  Have questions or want to get involved? Reach out to us through the form below.
                </p>
                <ContactForm />
              </div>

              {/* Footer */}
              <div className="border-t bg-slate-50 px-6 py-4">
                <div className="flex items-center justify-between">
                  <a href="mailto:contact@dcpzim.com" className="flex items-center gap-2 text-xs text-slate-600 hover:text-slate-900 transition-colors">
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                    contact@dcpzim.com
                  </a>
                  <div className="flex items-center gap-3">
                    <a href="https://x.com/DCPlatform25" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-slate-900 transition-colors">
                      <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                      </svg>
                    </a>
                    <a href="https://www.facebook.com/share/1C4G3L4eka/" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-[#1877F2] transition-colors">
                      <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                      </svg>
                    </a>
                    <a href="https://whatsapp.com/channel/0029VbCeX3FATRSwXmceVg3z" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-[#25D366] transition-colors">
                      <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                      </svg>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Shared Footer */}
        <Footer />
      </div>{/* End content wrapper */}

      {/* Chatbot */}
      {show('chatbot') && <Chatbot hideWhatsApp />}

      {/* Floating Twitter/X Live Feed */}
      {show('twitterEmbed') && (
        <TwitterEmbed hideAtSelectors={['#gallery-section', '#donate-section', '#cta-section', '#newsletter-section', '#report-violation-section']} />
      )}
        </>
      )}

      {/* Donation Modal */}
      <DonationModal
        isOpen={donationModalOpen}
        onClose={closeDonationModal}
        initialMessage={donationPrefillMessage}
      />
    </main>
  );
}

function StatCard({ value, label }: { value: string; label: string }) {
  return (
    <div className="animate-fade-in-scale text-center transition-all duration-300 hover:scale-105">
      <p className="mb-2 text-3xl font-bold text-slate-900 transition-colors duration-300 hover:text-slate-700 sm:text-4xl">{value}</p>
      <p className="text-xs text-slate-600 transition-colors duration-300 hover:text-slate-800 sm:text-sm">{label}</p>
    </div>
  );
}

function FocusCard({ title, description }: { title: string; description: string }) {
  return (
    <div className="group animate-fade-in-scale rounded-xl border border-slate-200 bg-white p-5 transition-all duration-300 hover:scale-105 hover:border-slate-900 hover:shadow-lg sm:p-6">
      <h3 className="mb-2 text-base font-bold transition-colors duration-300 group-hover:text-slate-900 sm:text-lg">{title}</h3>
      <p className="text-xs text-slate-600 transition-colors duration-300 group-hover:text-slate-700 sm:text-sm">{description}</p>
    </div>
  );
}
