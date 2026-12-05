import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { Manrope, Sora } from 'next/font/google'
import { AuthProvider } from '@/contexts/AuthContext'
import { CartProvider } from '@/contexts/CartContext'
import { BRAND } from '@/lib/brand'
import { absoluteUrl, getSiteUrl, SEO_DEFAULTS } from '@/lib/seo'
import './globals.css'

const manrope = Manrope({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
})

const sora = Sora({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
})

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#071a3a',
}

const siteUrl = getSiteUrl()
const ogImage = absoluteUrl(SEO_DEFAULTS.ogImagePath)

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: SEO_DEFAULTS.title,
    template: `%s | ${BRAND.name}`,
  },
  description: SEO_DEFAULTS.description,
  applicationName: BRAND.name,
  authors: [{ name: BRAND.name, url: siteUrl }],
  creator: BRAND.name,
  publisher: BRAND.name,
  keywords: [
    'Transform Zimbabwe',
    'Zimbabwe politics',
    'Jacob Ngarivhume',
    'values-driven politics',
    'national renewal',
    'volunteer Zimbabwe',
    'membership Zimbabwe',
    BRAND.tagline,
  ],
  category: 'politics',
  alternates: {
    canonical: siteUrl,
  },
  openGraph: {
    type: 'website',
    locale: SEO_DEFAULTS.locale,
    url: siteUrl,
    siteName: BRAND.name,
    title: SEO_DEFAULTS.title,
    description: SEO_DEFAULTS.description,
    images: [
      {
        url: ogImage,
        width: 1200,
        height: 630,
        alt: `${BRAND.name} — ${BRAND.tagline}`,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: SEO_DEFAULTS.title,
    description: SEO_DEFAULTS.description,
    images: [ogImage],
    creator: '@TransformZim',
    site: '@TransformZim',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  icons: {
    icon: [{ url: '/images/logo.png', type: 'image/png' }],
    apple: [{ url: '/images/logo.png' }],
    shortcut: ['/images/logo.png'],
  },
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
}

function OrganizationJsonLd() {
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${siteUrl}/#organization`,
        name: BRAND.name,
        alternateName: BRAND.shortName,
        url: siteUrl,
        logo: absoluteUrl('/images/logo.png'),
        email: BRAND.contactEmail,
        description: BRAND.description,
        sameAs: [
          BRAND.social.x,
          BRAND.social.facebook,
          BRAND.social.youtube || undefined,
          BRAND.social.website,
        ].filter(Boolean),
        areaServed: {
          '@type': 'Country',
          name: 'Zimbabwe',
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${siteUrl}/#website`,
        url: siteUrl,
        name: BRAND.name,
        description: BRAND.description,
        publisher: { '@id': `${siteUrl}/#organization` },
        inLanguage: 'en-ZW',
      },
    ],
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  )
}

export default function RootLayout({
  children,
}: {
  children: ReactNode
}) {
  return (
    <html lang="en-ZW" className={`${manrope.variable} ${sora.variable}`}>
      <body className="font-sans antialiased">
        <OrganizationJsonLd />
        <AuthProvider>
          <CartProvider>
            {children}
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  )
}
