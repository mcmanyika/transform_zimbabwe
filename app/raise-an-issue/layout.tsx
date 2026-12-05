import type { ReactNode } from 'react'
import { buildPageMetadata } from '@/lib/seo'

export const metadata = buildPageMetadata({
  title: 'Raise an Issue',
  description:
    'Report a concrete local service problem — water, sewage, waste, roads, electricity, clinics, or schools — for Transform Zimbabwe review.',
  path: '/raise-an-issue',
})

export default function RaiseAnIssueLayout({ children }: { children: ReactNode }) {
  return children
}
