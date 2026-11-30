'use client'

import Link from 'next/link'
import { openRaiseAnIssueModal } from './RaiseAnIssueForm'

const now = new Date()

const exploreLinks = [
  { id: 'about', label: 'About', url: '/about' },
  { id: 'pillars', label: 'Our Pillars', url: '/our-pillars' },
  { id: 'priorities', label: 'Our Priorities', url: '/our-work' },
  { id: 'news', label: 'News', url: '/news' },
]

const involveLinks = [
  { id: 'events', label: 'Events', url: '/public-hearings' },
  { id: 'raise-issue', label: 'Raise an Issue', url: '/raise-an-issue' },
  { id: 'join', label: 'Get Involved', url: '/membership-application' },
  { id: 'email', label: 'Email Us', url: 'mailto:info@transformzimbabwe.org' },
]

const quickLinks = [
  { id: 'dcp', label: 'DCP', url: 'https://www.dcpzim.com' },
  { id: 'sungano', label: 'Sungano Ubumbano', url: 'https://sungano-ubumbano.org/' },
]

const socialLinks = [
  { id: 'x', label: 'X', url: 'https://x.com/TransformZim' },
  { id: 'facebook', label: 'Facebook', url: 'https://www.facebook.com/transformzim' },
  { id: 'youtube', label: 'YouTube', url: 'https://youtube.com/@transformzimbabwe' },
]

export default function Footer() {
  return (
    <footer className="border-t border-white/10 bg-[#0b2f6b] text-white">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
          <div className="sm:col-span-2 lg:col-span-1">
            <Link href="/" className="inline-flex hover:opacity-90 transition-opacity">
              <img
                src="/images/logo.png"
                alt="Transform Zimbabwe"
                className="h-12 w-12 rounded-full bg-white object-cover shadow-sm"
              />
            </Link>
          </div>

          <div>
            <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-white/55">
              Explore
            </h3>
            <ul className="space-y-3">
              {exploreLinks.map((link) => (
                <li key={link.id}>
                  <Link href={link.url} className="text-sm text-white/80 transition hover:text-white">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-white/55">
              Get Involved
            </h3>
            <ul className="space-y-3">
              {involveLinks.map((link) => (
                <li key={link.id}>
                  {link.id === 'raise-issue' ? (
                    <button
                      type="button"
                      onClick={openRaiseAnIssueModal}
                      className="text-sm text-white/80 transition hover:text-white"
                    >
                      {link.label}
                    </button>
                  ) : link.url.startsWith('mailto:') ? (
                    <a href={link.url} className="text-sm text-white/80 transition hover:text-white">
                      {link.label}
                    </a>
                  ) : (
                    <Link href={link.url} className="text-sm text-white/80 transition hover:text-white">
                      {link.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-white/55">
              Quick Links
            </h3>
            <ul className="space-y-3">
              {quickLinks.map((link) => (
                <li key={link.id}>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-white/80 transition hover:text-white"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-white/55">
              Follow
            </h3>
            <ul className="space-y-3">
              {socialLinks.map((link) => (
                <li key={link.id}>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-white/80 transition hover:text-white"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/15 pt-6 text-xs text-white/55 sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {now.getFullYear()} Transform Zimbabwe</p>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="transition hover:text-white">
              Privacy Policy
            </Link>
            <Link href="/terms" className="transition hover:text-white">
              Terms of Service
            </Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
