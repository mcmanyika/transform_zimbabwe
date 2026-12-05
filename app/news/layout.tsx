import type { ReactNode } from 'react'
import { buildPageMetadata } from '@/lib/seo'

export const metadata = buildPageMetadata({
  title: 'News & Statements',
  description:
    'Official statements, updates, and news from Transform Zimbabwe on priorities, events, and national issues.',
  path: '/news',
})

export default function NewsLayout({ children }: { children: ReactNode }) {
  return children
}
