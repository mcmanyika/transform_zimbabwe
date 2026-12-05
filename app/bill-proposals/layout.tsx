import type { ReactNode } from 'react'
import { buildPageMetadata } from '@/lib/seo'

export const metadata = buildPageMetadata({
  title: 'Bill Proposals',
  description:
    'Browse and submit bill proposals for consultation — practical ideas for reform rooted in constitutional democracy.',
  path: '/bill-proposals',
})

export default function BillProposalsLayout({ children }: { children: ReactNode }) {
  return children
}
