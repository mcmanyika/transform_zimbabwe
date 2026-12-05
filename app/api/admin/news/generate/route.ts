import { NextRequest, NextResponse } from 'next/server'
import { generateArticleDraft, type ArticleLength, type ArticleTone } from '@/lib/article-ai'
import { requireNewsMonitorAuth } from '@/lib/news-monitor/auth'
import type { NewsCategory } from '@/types'

export const runtime = 'nodejs'
export const maxDuration = 60

const CATEGORIES: NewsCategory[] = ['announcement', 'event', 'update', 'general', 'press']
const TONES: ArticleTone[] = ['statement', 'update', 'op-ed', 'event']
const LENGTHS: ArticleLength[] = ['short', 'medium', 'long']

export async function POST(request: NextRequest) {
  const auth = await requireNewsMonitorAuth(request)
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  }
  if (auth.via !== 'admin') {
    return NextResponse.json({ success: false, error: 'Admin session required' }, { status: 403 })
  }

  try {
    const body = await request.json().catch(() => ({}))
    const topic = String(body?.topic || '').trim()
    const category = String(body?.category || 'general') as NewsCategory
    const tone = String(body?.tone || 'update') as ArticleTone
    const length = String(body?.length || 'medium') as ArticleLength

    if (!CATEGORIES.includes(category)) {
      return NextResponse.json({ success: false, error: 'Invalid category' }, { status: 400 })
    }
    if (!TONES.includes(tone)) {
      return NextResponse.json({ success: false, error: 'Invalid tone' }, { status: 400 })
    }
    if (!LENGTHS.includes(length)) {
      return NextResponse.json({ success: false, error: 'Invalid length' }, { status: 400 })
    }

    const result = await generateArticleDraft({
      topic,
      category,
      tone,
      length,
      keyFacts: String(body?.keyFacts || '').trim() || undefined,
      notes: String(body?.notes || '').trim() || undefined,
    })

    if (!result.success) {
      const status = result.error.includes('at least 10') ? 400 : 500
      return NextResponse.json({ success: false, error: result.error }, { status })
    }

    return NextResponse.json({
      success: true,
      draft: result.draft,
      meta: { generatedBy: auth.uid, unpublished: true },
    })
  } catch (error: any) {
    console.error('Article generate API failed:', error)
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to generate draft' },
      { status: 500 }
    )
  }
}
