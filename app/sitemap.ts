import type { MetadataRoute } from 'next'
import { getSiteUrl, PUBLIC_SITEMAP_ROUTES } from '@/lib/seo'

async function getPublishedNewsPaths(): Promise<MetadataRoute.Sitemap> {
  try {
    const { getAdminDb } = await import('@/lib/firebase/admin')
    const db = getAdminDb()
    const snap = await db.collection('news').where('isPublished', '==', true).limit(200).get()
    const site = getSiteUrl()

    return snap.docs.map((doc: { id: string; data: () => Record<string, unknown> }) => {
      const data = doc.data()
      const updated =
        (data.updatedAt as { toDate?: () => Date })?.toDate?.() ||
        (data.publishedAt as { toDate?: () => Date })?.toDate?.() ||
        new Date()

      return {
        url: `${site}/news/${doc.id}`,
        lastModified: updated,
        changeFrequency: 'weekly' as const,
        priority: 0.75,
      }
    })
  } catch (error) {
    console.warn('Sitemap: could not load published news', error)
    return []
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = getSiteUrl()
  const now = new Date()

  const staticEntries: MetadataRoute.Sitemap = PUBLIC_SITEMAP_ROUTES.map((route) => ({
    url: `${site}${route.path === '/' ? '' : route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }))

  const newsEntries = await getPublishedNewsPaths()
  return [...staticEntries, ...newsEntries]
}
