import type { Metadata } from 'next'
import { BRAND } from '@/lib/brand'

export function getSiteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_BASE_URL ||
    BRAND.siteOrigin ||
    'https://tz.co.zw'
  return raw.replace(/\/$/, '')
}

export const SEO_DEFAULTS = {
  title: `${BRAND.name} | ${BRAND.tagline}`,
  description: BRAND.description,
  locale: 'en_ZW',
  ogImagePath: '/images/banner_2.png',
} as const

export function absoluteUrl(path = '/'): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path
  const base = getSiteUrl()
  if (!path || path === '/') return base
  return `${base}${path.startsWith('/') ? path : `/${path}`}`
}

export function buildPageMetadata({
  title,
  description,
  path = '/',
  image,
  noIndex = false,
  type = 'website',
}: {
  title: string
  description: string
  path?: string
  image?: string | null
  noIndex?: boolean
  type?: 'website' | 'article'
}): Metadata {
  const url = absoluteUrl(path)
  const ogImage = absoluteUrl(image || SEO_DEFAULTS.ogImagePath)

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: BRAND.name,
      locale: SEO_DEFAULTS.locale,
      type,
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
    robots: noIndex
      ? { index: false, follow: false, googleBot: { index: false, follow: false } }
      : { index: true, follow: true },
  }
}

/** Static public routes included in the sitemap. */
export const PUBLIC_SITEMAP_ROUTES: Array<{
  path: string
  changeFrequency: 'daily' | 'weekly' | 'monthly' | 'yearly'
  priority: number
}> = [
  { path: '/', changeFrequency: 'daily', priority: 1 },
  { path: '/about', changeFrequency: 'monthly', priority: 0.9 },
  { path: '/our-pillars', changeFrequency: 'monthly', priority: 0.9 },
  { path: '/our-work', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/news', changeFrequency: 'daily', priority: 0.9 },
  { path: '/leadership', changeFrequency: 'monthly', priority: 0.7 },
  { path: '/volunteer', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/membership-application', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/petitions', changeFrequency: 'weekly', priority: 0.7 },
  { path: '/public-hearings', changeFrequency: 'weekly', priority: 0.7 },
  { path: '/bill-proposals', changeFrequency: 'weekly', priority: 0.65 },
  { path: '/gallery', changeFrequency: 'weekly', priority: 0.55 },
  { path: '/videos', changeFrequency: 'weekly', priority: 0.55 },
  { path: '/shop', changeFrequency: 'weekly', priority: 0.5 },
  { path: '/raise-an-issue', changeFrequency: 'monthly', priority: 0.7 },
  { path: '/privacy', changeFrequency: 'yearly', priority: 0.3 },
  { path: '/terms', changeFrequency: 'yearly', priority: 0.3 },
]
