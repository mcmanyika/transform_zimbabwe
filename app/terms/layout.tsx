import type { ReactNode } from 'react'
import { buildPageMetadata } from '@/lib/seo'

export const metadata = buildPageMetadata({
  title: 'Terms of Use',
  description: 'Terms governing use of the Transform Zimbabwe website and related services.',
  path: '/terms',
})

export default function TermsLayout({ children }: { children: ReactNode }) {
  return children
}
