import type { ReactNode } from 'react'
import { buildPageMetadata } from '@/lib/seo'

export const metadata = buildPageMetadata({
  title: 'Dashboard',
  description: 'Transform Zimbabwe member and admin dashboard.',
  path: '/dashboard',
  noIndex: true,
})

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return children
}
