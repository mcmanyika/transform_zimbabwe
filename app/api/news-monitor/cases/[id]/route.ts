import { NextRequest, NextResponse } from 'next/server'
import { requireNewsMonitorAuth } from '@/lib/news-monitor/auth'
import {
  createCaseUpdate,
  getCase,
  listCaseUpdates,
  updateIssueCase,
} from '@/lib/news-monitor/store'

export const runtime = 'nodejs'

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> | { id: string } }
) {
  const authResult = await requireNewsMonitorAuth(request)
  if (!authResult.ok) {
    return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status })
  }

  const params = await Promise.resolve(context.params)
  const issueCase = await getCase(params.id)
  if (!issueCase) {
    return NextResponse.json({ success: false, error: 'Case not found' }, { status: 404 })
  }
  const updates = await listCaseUpdates(params.id)
  return NextResponse.json({ success: true, case: issueCase, updates })
}

export async function PATCH(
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
  const existing = await getCase(params.id)
  if (!existing) {
    return NextResponse.json({ success: false, error: 'Case not found' }, { status: 404 })
  }

  const body = await request.json().catch(() => ({}))

  if (body?.action === 'publish_update') {
    const text = String(body?.body || '').trim()
    if (!text) {
      return NextResponse.json({ success: false, error: 'Update body required' }, { status: 400 })
    }
    const updateId = await createCaseUpdate({
      caseId: params.id,
      body: text,
      isPublished: Boolean(body.isPublished),
      createdBy: authResult.uid,
    })
    return NextResponse.json({ success: true, updateId })
  }

  const allowed = [
    'status',
    'responsibleAuthority',
    'authorityContacted',
    'authorityContactDate',
    'authorityReference',
    'authorityResponse',
    'nextFollowUpAt',
    'title',
    'summary',
    'locality',
    'district',
    'province',
  ] as const

  const patch: Record<string, unknown> = {}
  for (const key of allowed) {
    if (body[key] !== undefined) patch[key] = body[key]
  }

  await updateIssueCase(params.id, patch as any)
  return NextResponse.json({ success: true })
}
