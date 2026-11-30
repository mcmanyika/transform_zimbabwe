import { NextRequest, NextResponse } from 'next/server'
import { requireNewsMonitorAuth } from '@/lib/news-monitor/auth'
import { classifyArticle } from '@/lib/news-monitor/classify'
import { caseToMatchCandidate, suggestCaseMatches, submissionToMatchCandidate } from '@/lib/news-monitor/match'
import { normalizeCanonicalUrl } from '@/lib/news-monitor/rss'
import { assertSafePublicHttpsUrl } from '@/lib/news-monitor/ssrf'
import {
  createArticleIfAbsent,
  createDraft,
  listOpenCases,
  listRaiseIssueSubmissions,
} from '@/lib/news-monitor/store'

export const runtime = 'nodejs'

/** Manual article entry for unsupported sources. */
export async function POST(request: NextRequest) {
  const authResult = await requireNewsMonitorAuth(request)
  if (!authResult.ok) {
    return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status })
  }
  if (authResult.via !== 'admin') {
    return NextResponse.json({ success: false, error: 'Admin session required' }, { status: 403 })
  }

  const body = await request.json().catch(() => ({}))
  const sourceId = String(body?.sourceId || 'manual').trim()
  const publisherName = String(body?.publisherName || 'Manual entry').trim()
  const title = String(body?.title || '').trim()
  const canonicalUrl = normalizeCanonicalUrl(String(body?.canonicalUrl || '').trim())
  const summary = String(body?.summary || '').trim()
  const contentText = String(body?.contentText || summary).trim()

  if (!title || !canonicalUrl || !summary) {
    return NextResponse.json(
      { success: false, error: 'title, canonicalUrl, and summary are required' },
      { status: 400 }
    )
  }

  try {
    await assertSafePublicHttpsUrl(canonicalUrl)
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message || 'Unsafe URL' }, { status: 400 })
  }

  const { article, created } = await createArticleIfAbsent({
    sourceId,
    publisherName,
    canonicalUrl,
    title,
    summary,
    publishedAt: body.publishedAt ? new Date(body.publishedAt) : null,
    originalPublisher: body.originalPublisher || undefined,
    originalArticleUrl: body.originalArticleUrl || undefined,
  })

  const classification = await classifyArticle({
    title,
    summary,
    contentText,
    publisherName,
    canonicalUrl,
    publishedAt: body.publishedAt ? new Date(body.publishedAt) : null,
  })

  if (!classification.isConcreteServiceIssue) {
    return NextResponse.json({
      success: true,
      articleId: article.id,
      articleCreated: created,
      draftCreated: false,
      message: 'Article saved but not classified as a concrete community service issue — no draft created.',
    })
  }

  const [cases, submissions] = await Promise.all([listOpenCases(), listRaiseIssueSubmissions()])
  const matchPool = [...cases.map(caseToMatchCandidate), ...submissions.map(submissionToMatchCandidate)]
  const suggestedCaseIds = suggestCaseMatches(classification, matchPool).filter(
    (id) => !id.startsWith('submission:')
  )

  const draftId = `draft_${article.id}`
  const draft = await createDraft({
    id: draftId,
    articleId: article.id,
    sourceId,
    publisherName,
    canonicalUrl,
    title,
    summary: classification.summary || summary,
    category: classification.category,
    locality: classification.locality,
    district: classification.district,
    province: classification.province,
    incidentDate: classification.incidentDate,
    incidentDateEnd: classification.incidentDateEnd,
    impactOnResidents: classification.impactOnResidents,
    urgency: classification.urgency,
    suggestedAuthority: classification.suggestedAuthority,
    suggestedAuthorityReason: classification.suggestedAuthorityReason,
    authorityUnverified: true,
    missingDetails: classification.missingDetails || [],
    suggestedCaseIds,
    reviewStatus: 'pending',
  })

  return NextResponse.json({
    success: true,
    articleId: article.id,
    articleCreated: created,
    draftId: draft.id,
    draftCreated: draft.created,
  })
}
