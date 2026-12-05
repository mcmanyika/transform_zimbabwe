import type { ReactNode } from 'react'
import { buildPageMetadata } from '@/lib/seo'

export const metadata = buildPageMetadata({
  title: 'Our Pillars',
  description:
    'The five pillars of Transform Zimbabwe: a new culture of politics, principled leadership, good governance, a competitive economy, and citizen empowerment.',
  path: '/our-pillars',
})

export default function OurPillarsLayout({ children }: { children: ReactNode }) {
  return children
}
