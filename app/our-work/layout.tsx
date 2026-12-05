import type { ReactNode } from 'react'
import { buildPageMetadata } from '@/lib/seo'

export const metadata = buildPageMetadata({
  title: 'Our Priorities',
  description:
    'Explore Transform Zimbabwe priorities and programmes for organising, education, advocacy, and community engagement across the country.',
  path: '/our-work',
})

export default function OurWorkLayout({ children }: { children: ReactNode }) {
  return children
}
