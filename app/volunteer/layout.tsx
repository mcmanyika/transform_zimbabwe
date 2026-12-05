import type { ReactNode } from 'react'
import { buildPageMetadata } from '@/lib/seo'

export const metadata = buildPageMetadata({
  title: 'Volunteer',
  description:
    'Volunteer with Transform Zimbabwe. Join community outreach, events, communications, youth engagement, and more.',
  path: '/volunteer',
})

export default function VolunteerLayout({ children }: { children: ReactNode }) {
  return children
}
