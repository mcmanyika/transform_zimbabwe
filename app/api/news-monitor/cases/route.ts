import { NextRequest, NextResponse } from 'next/server'
import { requireNewsMonitorAuth } from '@/lib/news-monitor/auth'
import { createIssueCase, listOpenCases } from '@/lib/news-monitor/store'

export const runtime = 'nodejs'

export async function GET(request: NextRequest) {
  const authResult = await requireNewsMonitorAuth(request)
  if (!authResult.ok) {
    return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status })
  }

  const cases = await listOpenCases()
  return NextResponse.json({ success: true, cases })
}

export async function POST(request: NextRequest) {
  const authResult = await requireNewsMonitorAuth(request)
  if (!authResult.ok) {
    return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status })
  }
  if (authResult.via !== 'admin') {
    return NextResponse.json({ success: false, error: 'Admin session required' }, { status: 403 })
  }

  const body = await request.json().catch(() => ({}))
  const title = String(body?.title || '').trim()
  const summary = String(body?.summary || '').trim()
  const category = String(body?.category || 'other')
  if (!title || !summary) {
    return NextResponse.json({ success: false, error: 'title and summary required' }, { status: 400 })
  }

  const caseId = await createIssueCase({
    title,
    summary,
    category: category as any,
    locality: body.locality || null,
    district: body.district || null,
    province: body.province || null,
    incidentDate: body.incidentDate || null,
    responsibleAuthority: body.responsibleAuthority || null,
    origin: 'staff',
    createdBy: authResult.uid,
  })

  return NextResponse.json({ success: true, caseId })
}
