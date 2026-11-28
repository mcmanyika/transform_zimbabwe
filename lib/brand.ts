/**
 * Central brand config for Transform Zimbabwe.
 * Prefer importing from here instead of hardcoding names/URLs.
 */
export const BRAND = {
  name: 'Transform Zimbabwe',
  shortName: 'TZ',
  tagline: 'Move Forward',
  description:
    'A values-driven political party building a new culture of inclusive politics based on goodwill, trust, and integrity.',
  url: process.env.NEXT_PUBLIC_BASE_URL || 'https://tz.co.zw',
  siteOrigin: (process.env.NEXT_PUBLIC_SITE_URL || 'https://tz.co.zw').replace(/\/$/, ''),
  contactEmail: 'info@transformzimbabwe.org',
  membershipPrefix: 'TZ',
  referralPrefix: 'TZ',
  social: {
    x: 'https://x.com/TransformZim',
    facebook: 'https://www.facebook.com/transformzim',
    youtube: 'https://youtube.com/',
    website: 'https://tz.co.zw',
  },
  colors: {
    blue: '#1456c4',
    blueDeep: '#0b3d91',
    blueBright: '#1e6ae8',
    navy: '#0a1628',
  },
} as const

export const APP_NAME = BRAND.name
export const APP_SHORT_NAME = BRAND.shortName
