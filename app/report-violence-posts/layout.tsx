import type { ReactNode } from 'react'
import { buildPageMetadata } from '@/lib/seo'

export const metadata = buildPageMetadata({
  title: 'Report violence on X',
  description: 'Submit links to posts about instigators of violence for Transform Zimbabwe review.',
  path: '/report-violence-posts',
})

export default function ReportViolencePostsLayout({ children }: { children: ReactNode }) {
  return children
}
