import type { ReactNode } from 'react'
import { buildPageMetadata } from '@/lib/seo'

export const metadata = buildPageMetadata({
  title: 'Videos',
  description: 'Watch Transform Zimbabwe videos, briefings, and educational content.',
  path: '/videos',
})

export default function VideosLayout({ children }: { children: ReactNode }) {
  return children
}
