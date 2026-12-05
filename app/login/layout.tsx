import type { ReactNode } from 'react'
import { buildPageMetadata } from '@/lib/seo'

export const metadata = buildPageMetadata({
  title: 'Sign In',
  description: 'Sign in to your Transform Zimbabwe account.',
  path: '/login',
  noIndex: true,
})

export default function LoginLayout({ children }: { children: ReactNode }) {
  return children
}
