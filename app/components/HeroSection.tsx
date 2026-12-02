'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { BRAND } from '@/lib/brand'
import { getBanners } from '@/lib/firebase/firestore'
import HeroVolunteerForm from './HeroVolunteerForm'

type HeroSlide = {
  id: string
  src: string
  alt: string
}

const FALLBACK_BANNERS: HeroSlide[] = [
  { id: 'banner_3', src: '/images/banner_3.png', alt: 'Transform Zimbabwe banner 3' },
  { id: 'banner_2', src: '/images/banner_2.png', alt: 'Transform Zimbabwe banner 2' },
]

const AUTO_MS = 6500

const socials = [
  {
    id: 'x',
    label: 'X (Twitter)',
    href: BRAND.social.x,
    hover: 'hover:text-white hover:bg-white/15',
    icon: (
      <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
  },
  {
    id: 'facebook',
    label: 'Facebook',
    href: BRAND.social.facebook,
    hover: 'hover:text-[#1877F2] hover:bg-white/15',
    icon: (
      <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
      </svg>
    ),
  },
  {
    id: 'youtube',
    label: 'YouTube',
    href: BRAND.social.youtube || 'https://youtube.com/@transformzimbabwe',
    hover: 'hover:text-[#FF0000] hover:bg-white/15',
    icon: (
      <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
    ),
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    href: 'https://www.tiktok.com/@transform.zimbabwe',
    hover: 'hover:text-white hover:bg-white/15',
    icon: (
      <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
        <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
      </svg>
    ),
  },
  {
    id: 'instagram',
    label: 'Instagram',
    href: 'https://www.instagram.com/transformzimbabwe',
    hover: 'hover:text-[#E4405F] hover:bg-white/15',
    icon: (
      <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
      </svg>
    ),
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp Channel',
    href: 'https://whatsapp.com/channel/0029VbCeX3FATRSwXmceVg3z',
    hover: 'hover:text-[#25D366] hover:bg-white/15',
    icon: (
      <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
      </svg>
    ),
  },
]

export default function HeroSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const layerRef = useRef<HTMLDivElement>(null)
  const [slides, setSlides] = useState<HeroSlide[]>(FALLBACK_BANNERS)
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const active = await getBanners(true)
        if (cancelled) return
        const filtered = active
          .filter((banner) => !banner.imageUrl.includes('banner_1'))
          .sort((a, b) => {
            const aFirst = a.imageUrl.includes('banner_3') ? 0 : 1
            const bFirst = b.imageUrl.includes('banner_3') ? 0 : 1
            if (aFirst !== bFirst) return aFirst - bFirst
            return a.order - b.order
          })
        if (filtered.length === 0) return
        setSlides(
          filtered.map((banner, i) => ({
            id: banner.id,
            src: banner.imageUrl,
            alt: banner.title || `Transform Zimbabwe banner ${i + 1}`,
          }))
        )
        setIndex(0)
      } catch (error) {
        console.error('Error loading hero banners:', error)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const goTo = useCallback(
    (next: number) => {
      const len = slides.length || 1
      setIndex(((next % len) + len) % len)
    },
    [slides.length]
  )

  useEffect(() => {
    if (paused || slides.length <= 1) return
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion) return

    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % slides.length)
    }, AUTO_MS)

    return () => window.clearInterval(timer)
  }, [paused, slides.length])

  useEffect(() => {
    const section = sectionRef.current
    const layer = layerRef.current
    if (!section || !layer) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion) return

    let frame = 0

    const update = () => {
      frame = 0
      const rect = section.getBoundingClientRect()
      const viewH = window.innerHeight || 1
      const progress = Math.min(1, Math.max(0, -rect.top / (rect.height + viewH * 0.35)))
      const shift = progress * 18
      layer.style.transform = `translate3d(0, ${shift}%, 0) scale(1.12)`
    }

    const onScroll = () => {
      if (frame) return
      frame = window.requestAnimationFrame(update)
    }

    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)

    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  return (
    <section
      ref={sectionRef}
      id="intro"
      className="relative flex min-h-[100svh] w-full items-center justify-start overflow-hidden bg-[#0a1628] md:h-[100svh]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="absolute inset-0 overflow-hidden">
        <div
          ref={layerRef}
          className="absolute inset-0 h-[112%] w-full will-change-transform"
          style={{ transform: 'translate3d(0, 0, 0) scale(1.12)' }}
        >
          {slides.map((banner, i) => (
            <img
              key={banner.id}
              src={banner.src}
              alt={banner.alt}
              className={`absolute inset-0 h-full w-full object-cover object-right transition-opacity duration-1000 ease-out ${
                i === index ? 'opacity-100' : 'opacity-0'
              }`}
              draggable={false}
            />
          ))}
        </div>
      </div>

      {/* Layered overlays for depth and readable type */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#0a1628]/70 via-[#0a1628]/25 to-[#0a1628]/80" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,rgba(10,22,40,0.45)_100%)]" />

      {/* Social icons — left rail on large screens to leave room for the form */}
      <div className="absolute left-3 top-1/2 z-20 hidden -translate-y-1/2 animate-hero-fade lg:block [animation-delay:700ms]">
        <div className="flex flex-col gap-1.5 rounded-full border border-white/10 bg-black/40 p-1.5 shadow-xl backdrop-blur-md sm:gap-2 sm:p-2">
          {socials.map((social) => (
            <a
              key={social.id}
              href={social.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={social.label}
              className={`flex h-9 w-9 items-center justify-center rounded-full text-white/75 transition-all duration-200 ${social.hover}`}
            >
              {social.icon}
            </a>
          ))}
        </div>
      </div>

      <div className="relative z-10 mx-auto flex h-full w-full max-w-6xl flex-col justify-center gap-5 px-5 pb-16 pt-20 sm:px-8 md:flex-row md:items-center md:gap-6 md:pb-10 md:pt-20 lg:gap-10 lg:px-10 lg:pb-16 lg:pt-28">
        <div className="animate-hero-rise min-w-0 flex-1 text-left [animation-delay:180ms]">
          <h1 className="max-w-xl font-display text-3xl font-bold leading-[1.05] tracking-tight text-white sm:text-4xl md:text-[2.35rem] lg:text-6xl">
            Zimbabwe
            <span className="block text-white/95">Moving Forward</span>
          </h1>

          <p className="mt-3 max-w-md text-sm leading-relaxed text-white/80 md:mt-4 md:text-[0.95rem] lg:mt-5 lg:text-lg">
            Building inclusive politics rooted in honesty, trust, and integrity.
          </p>

          <div className="mt-5 flex flex-col items-start gap-3 sm:flex-row md:mt-5 lg:mt-7">
            <Link
              href="/our-work"
              className="inline-flex items-center justify-center rounded-full bg-[#2f6fed] px-6 py-2.5 text-sm font-semibold text-white shadow-[0_10px_30px_rgba(47,111,237,0.35)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#2563eb] lg:px-7 lg:py-3"
            >
              Our Priorities
            </Link>
            <Link
              href="/membership-application"
              className="inline-flex items-center justify-center rounded-full border border-white/35 bg-white/5 px-6 py-2.5 text-sm font-semibold text-white backdrop-blur-sm transition duration-200 hover:-translate-y-0.5 hover:border-white/60 hover:bg-white/10 lg:px-7 lg:py-3"
            >
              Get Involved
            </Link>
          </div>
        </div>

        <div className="animate-hero-rise w-full max-w-md shrink-0 self-center md:max-w-[22rem] md:self-auto lg:max-w-[26rem] [animation-delay:320ms]">
          <div className="md:max-h-[calc(100svh-7.5rem)] md:overflow-y-auto md:overscroll-contain lg:max-h-none lg:overflow-visible">
            <HeroVolunteerForm />
          </div>
        </div>
      </div>

      {/* Carousel dots */}
      {slides.length > 1 && (
        <div className="absolute bottom-6 right-5 z-20 flex items-center gap-2 sm:right-8">
          {slides.map((banner, i) => (
            <button
              key={banner.id}
              type="button"
              aria-label={`Show banner ${i + 1}`}
              aria-current={i === index}
              onClick={() => goTo(i)}
              className={`h-2.5 w-2.5 rounded-full transition-all ${
                i === index ? 'bg-white' : 'bg-white/40 hover:bg-white/70'
              }`}
            />
          ))}
        </div>
      )}

      {/* Scroll cue */}
      <a
        href="#updates"
        className="absolute bottom-6 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-2 text-white/55 transition hover:text-white/85"
        aria-label="Scroll to latest updates"
      >
        <span className="text-[10px] font-medium uppercase tracking-[0.22em]">Scroll</span>
        <span className="animate-scroll-cue block h-8 w-px bg-gradient-to-b from-white/80 to-transparent" />
      </a>
    </section>
  )
}
