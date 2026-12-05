import type { ReactNode } from 'react'
import { buildPageMetadata } from '@/lib/seo'

export const metadata = buildPageMetadata({
  title: 'About',
  description:
    'Learn about Transform Zimbabwe — a values-driven political party founded in 2013, working for national renewal through honesty, trust, and integrity.',
  path: '/about',
})

export default function AboutLayout({ children }: { children: ReactNode }) {
  return children
}
