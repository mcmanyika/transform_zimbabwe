import type { ReactNode } from 'react'
import { buildPageMetadata } from '@/lib/seo'

export const metadata = buildPageMetadata({
  title: 'Public Hearings',
  description: 'Upcoming and past public hearings related to Transform Zimbabwe civic engagement and reform.',
  path: '/public-hearings',
})

export default function PublicHearingsLayout({ children }: { children: ReactNode }) {
  return children
}
