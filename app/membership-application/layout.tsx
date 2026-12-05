import type { ReactNode } from 'react'
import { buildPageMetadata } from '@/lib/seo'

export const metadata = buildPageMetadata({
  title: 'Membership Application',
  description:
    'Apply for Transform Zimbabwe membership and help build inclusive, values-driven politics across Zimbabwe.',
  path: '/membership-application',
})

export default function MembershipApplicationLayout({ children }: { children: ReactNode }) {
  return children
}
