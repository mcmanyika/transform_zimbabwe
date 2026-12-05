import type { ReactNode } from 'react'
import { buildPageMetadata } from '@/lib/seo'

export const metadata = buildPageMetadata({
  title: 'Party',
  description:
    'Transform Zimbabwe party launch — proposals, nominations, events, and ways to get involved in values-driven politics.',
  path: '/party',
})

export default function PartyLayout({ children }: { children: ReactNode }) {
  return children
}
