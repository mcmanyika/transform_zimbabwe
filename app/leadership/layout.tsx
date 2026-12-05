import type { ReactNode } from 'react'
import { buildPageMetadata } from '@/lib/seo'

export const metadata = buildPageMetadata({
  title: 'Leadership',
  description: 'Meet the leadership of Transform Zimbabwe working for values-driven politics and national renewal.',
  path: '/leadership',
})

export default function LeadershipLayout({ children }: { children: ReactNode }) {
  return children
}
