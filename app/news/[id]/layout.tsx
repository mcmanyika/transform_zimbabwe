import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { BRAND } from '@/lib/brand'
import { absoluteUrl, buildPageMetadata, SEO_DEFAULTS } from '@/lib/seo'

type Props = {
  params: { id: string }
  children: ReactNode
}

async function getPublishedNewsMeta(id: string): Promise<{
  title: string
  description: string
  image?: string | null
} | null> {
  try {
    const { getAdminDb } = await import('@/lib/firebase/admin')
    const snap = await getAdminDb().collection('news').doc(id).get()
    if (!snap.exists) return null
    const data = snap.data() || {}
    if (!data.isPublished) return null
    return {
      title: String(data.title || 'News'),
      description: String(data.description || SEO_DEFAULTS.description).slice(0, 160),
      image: typeof data.image === 'string' && data.image ? data.image : null,
    }
  } catch {
    return null
  }
}

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const article = await getPublishedNewsMeta(params.id)
  if (!article) {
    return buildPageMetadata({
      title: 'Article',
      description: SEO_DEFAULTS.description,
      path: `/news/${params.id}`,
      noIndex: true,
    })
  }

  return buildPageMetadata({
    title: article.title,
    description: article.description,
    path: `/news/${params.id}`,
    image: article.image,
    type: 'article',
  })
}

export default async function NewsArticleLayout({ params, children }: Props) {
  const article = await getPublishedNewsMeta(params.id)

  const jsonLd = article
    ? {
        '@context': 'https://schema.org',
        '@type': 'NewsArticle',
        headline: article.title,
        description: article.description,
        image: article.image ? [absoluteUrl(article.image)] : [absoluteUrl(SEO_DEFAULTS.ogImagePath)],
        mainEntityOfPage: absoluteUrl(`/news/${params.id}`),
        author: {
          '@type': 'Organization',
          name: BRAND.name,
        },
        publisher: {
          '@type': 'Organization',
          name: BRAND.name,
          logo: {
            '@type': 'ImageObject',
            url: absoluteUrl('/images/logo.png'),
          },
        },
      }
    : null

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      {children}
    </>
  )
}
