import { NextRequest, NextResponse } from 'next/server'
import { requireNewsMonitorAuth } from '@/lib/news-monitor/auth'
import {
  attachArticleToCase,
  createIssueCase,
  getCase,
  getDraft,
  updateDraft,
} from '@/lib/news-monitor/store'

export const runtime = 'nodejs'

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> | { id: string } }
) {
  const authResult = await requireNewsMonitorAuth(request)
  if (!authResult.ok) {
    return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status })
  }
  if (authResult.via !== 'admin') {
    return NextResponse.json({ success: false, error: 'Admin session required' }, { status: 403 })
  }

  const params = await Promise.resolve(context.params)
  const draft = await getDraft(params.id)
  if (!draft) {
    return NextResponse.json({ success: false, error: 'Draft not found' }, { status: 404 })
  }

  const body = await request.json().catch(() => ({}))
  const action = String(body?.action || '')

  if (action === 'dismiss') {
    const reason = String(body?.reason || '').trim()
    if (!reason) {
      return NextResponse.json({ success: false, error: 'Dismiss reason required' }, { status: 400 })
    }
    await updateDraft(draft.id, {
      reviewStatus: 'dismissed',
      dismissReason: reason,
      reviewedBy: authResult.uid,
      reviewedAt: new Date(),
    })
    return NextResponse.json({ success: true })
  }

  if (action === 'create_case') {
    // Idempotent: if already cased, return existing case
    if (draft.reviewStatus === 'cased' && draft.linkedCaseId) {
      return NextResponse.json({ success: true, caseId: draft.linkedCaseId, reused: true })
    }

    const caseId = await createIssueCase({
      title: draft.title,
      summary: draft.summary,
      category: draft.category,
      locality: draft.locality,
      district: draft.district,
      province: draft.province,
      incidentDate: draft.incidentDate,
      responsibleAuthority: draft.suggestedAuthority,
      origin: 'news_monitor',
      sourceArticleIds: [draft.articleId],
      draftIds: [draft.id],
      createdBy: authResult.uid,
    })

    await attachArticleToCase({
      caseId,
      articleId: draft.articleId,
      draftId: draft.id,
      canonicalUrl: draft.canonicalUrl,
      publisherName: draft.publisherName,
      attachedBy: authResult.uid,
    })

    await updateDraft(draft.id, {
      reviewStatus: 'cased',
      linkedCaseId: caseId,
      reviewedBy: authResult.uid,
      reviewedAt: new Date(),
    })

    return NextResponse.json({ success: true, caseId, reused: false })
  }

  if (action === 'link_case') {
    const caseId = String(body?.caseId || '').trim()
    if (!caseId) {
      return NextResponse.json({ success: false, error: 'caseId required' }, { status: 400 })
    }
    const existing = await getCase(caseId)
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Case not found' }, { status: 404 })
    }

    const link = await attachArticleToCase({
      caseId,
      articleId: draft.articleId,
      draftId: draft.id,
      canonicalUrl: draft.canonicalUrl,
      publisherName: draft.publisherName,
      attachedBy: authResult.uid,
    })

    await updateDraft(draft.id, {
      reviewStatus: 'linked',
      linkedCaseId: caseId,
      reviewedBy: authResult.uid,
      reviewedAt: new Date(),
    })

    return NextResponse.json({ success: true, caseId, linkId: link.linkId, created: link.created })
  }

  return NextResponse.json({ success: false, error: 'Unknown action' }, { status: 400 })
}
