import type { ReactNode } from 'react'
import { buildPageMetadata } from '@/lib/seo'

export const metadata = buildPageMetadata({
  title: 'Gallery',
  description: 'Photos and moments from Transform Zimbabwe events, organising, and community engagement.',
  path: '/gallery',
})

export default function GalleryLayout({ children }: { children: ReactNode }) {
  return children
}
