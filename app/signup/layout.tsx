import type { ReactNode } from 'react'
import { buildPageMetadata } from '@/lib/seo'

export const metadata = buildPageMetadata({
  title: 'Create Account',
  description: 'Create a Transform Zimbabwe account to join, volunteer, and stay engaged.',
  path: '/signup',
  noIndex: true,
})

export default function SignupLayout({ children }: { children: ReactNode }) {
  return children
}
