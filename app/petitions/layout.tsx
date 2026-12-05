import type { ReactNode } from 'react'
import { buildPageMetadata } from '@/lib/seo'

export const metadata = buildPageMetadata({
  title: 'Petitions',
  description: 'View and sign Transform Zimbabwe petitions supporting constitutional democracy and citizen action.',
  path: '/petitions',
})

export default function PetitionsLayout({ children }: { children: ReactNode }) {
  return children
}
