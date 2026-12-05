import type { ReactNode } from 'react'
import { buildPageMetadata } from '@/lib/seo'

export const metadata = buildPageMetadata({
  title: 'Shop',
  description: 'Support Transform Zimbabwe with official merchandise and campaign materials.',
  path: '/shop',
})

export default function ShopLayout({ children }: { children: ReactNode }) {
  return children
}
