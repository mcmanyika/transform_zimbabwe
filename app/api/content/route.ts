import { NextRequest, NextResponse } from 'next/server'
import { getAdminDb } from '@/lib/firebase/admin'
import { BRAND } from '@/lib/brand'

const SITE_ORIGIN = (process.env.NEXT_PUBLIC_SITE_URL || BRAND.siteOrigin).replace(/\/$/, '')
const DEFAULT_LIMIT = 50
const MAX_LIMIT = 100

type ContentKind = 'articles' | 'press' | 'all'

type ContentItem = {
  id: string
  kind: 'article' | 'press'
  title: string
  summary: string
  body: string
  category: string
  author: string
  publishedAt: string | null
  url: string
}

function isPressCategory(category: unknown): boolean {
  return category === 'press' || category === 'announcement'
}

function toIso(value: unknown): string | null {
  if (!value) return null
  if (typeof (value as { toDate?: () => Date }).toDate === 'function') {
    const date = (value as { toDate: () => Date }).toDate()
    return Number.isNaN(date.getTime()) ? null : date.toISOString()
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString()
  }
  if (typeof value === 'object' && value && typeof (value as { _seconds?: number })._seconds === 'number') {
    return new Date((value as { _seconds: number })._seconds * 1000).toISOString()
  }
  const date = new Date(value as string)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function plainText(html: unknown): string {
  if (typeof html !== 'string' || !html.trim()) return ''
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders() })
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const kind = (params.get('kind') || 'all') as ContentKind
  const query = (params.get('q') || '').trim().toLowerCase()
  const limitRaw = Number(params.get('limit') || DEFAULT_LIMIT)
  const limit = Math.min(Math.max(Number.isFinite(limitRaw) ? Math.floor(limitRaw) : DEFAULT_LIMIT, 1), MAX_LIMIT)

  if (kind !== 'articles' && kind !== 'press' && kind !== 'all') {
    return NextResponse.json(
      { error: 'kind must be articles, press, or all' },
      { status: 400, headers: corsHeaders() }
    )
  }

  try {
    const db = getAdminDb()
    const snapshot = await db.collection('news').where('isPublished', '==', true).get()

    let items: ContentItem[] = snapshot.docs.map((docSnap: { id: string; data: () => Record<string, unknown> }) => {
      const data = docSnap.data()
      const press = isPressCategory(data.category)
      const publishedAt = toIso(data.publishedAt) || toIso(data.createdAt)
      return {
        id: docSnap.id,
        kind: press ? 'press' : 'article',
        title: typeof data.title === 'string' ? data.title : '',
        summary: typeof data.description === 'string' ? data.description : '',
        body: plainText(data.content) || (typeof data.description === 'string' ? data.description : ''),
        category: typeof data.category === 'string' ? data.category : 'general',
        author: typeof data.author === 'string' ? data.author : '',
        publishedAt,
        url: `${SITE_ORIGIN}/news/${docSnap.id}`,
      }
    })

    if (kind === 'press') {
      items = items.filter((item) => item.kind === 'press')
    }

    if (query) {
      items = items.filter((item) => {
        const haystack = `${item.title} ${item.summary} ${item.body}`.toLowerCase()
        return haystack.includes(query)
      })
    }

    items.sort((a, b) => {
      const aTime = a.publishedAt ? new Date(a.publishedAt).getTime() : 0
      const bTime = b.publishedAt ? new Date(b.publishedAt).getTime() : 0
      return bTime - aTime
    })

    return NextResponse.json(
      { items: items.slice(0, limit) },
      { status: 200, headers: corsHeaders() }
    )
  } catch (error: any) {
    console.error('Failed to list content:', error)
    return NextResponse.json(
      { error: 'Failed to load content' },
      { status: 500, headers: corsHeaders() }
    )
  }
}
